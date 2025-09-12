import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.53.1';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface SendNDARequest {
  ndaId: string;
}

// Simple in-memory rate limiter
const rateLimitStore: { [key: string]: { count: number; resetTime: number } } = {};

function rateLimit(identifier: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = rateLimitStore[identifier];
  
  if (!entry || entry.resetTime < now) {
    rateLimitStore[identifier] = { count: 1, resetTime: now + windowMs };
    return true;
  }
  
  if (entry.count >= maxRequests) {
    return false;
  }
  
  entry.count++;
  return true;
}

function getClientIdentifier(req: Request): string {
  const ip = req.headers.get('x-forwarded-for') || 
            req.headers.get('x-real-ip') || 
            'unknown';
  return ip.split(',')[0].trim();
}

function validateUUID(uuid: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
  return uuidRegex.test(uuid);
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    // Rate limiting
    const clientId = getClientIdentifier(req);
    if (!rateLimit(clientId, 10, 60000)) { // 10 requests per minute
      return new Response(
        JSON.stringify({ error: 'Rate limit exceeded' }),
        { 
          status: 429, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      );
    }

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization') ?? '' },
        },
      }
    );

    const { ndaId }: SendNDARequest = await req.json();

    if (!ndaId || !validateUUID(ndaId)) {
      return new Response(
        JSON.stringify({ error: 'Valid NDA ID is required' }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      );
    }

    // Fetch NDA details
    const { data: nda, error: ndaError } = await supabase
      .from('ndas')
      .select(`
        *,
        profiles!ndas_customer_id_fkey(full_name, company_name)
      `)
      .eq('id', ndaId)
      .single();

    if (ndaError || !nda) {
      console.error('Error fetching NDA:', ndaError);
      return new Response(
        JSON.stringify({ error: 'NDA not found' }),
        { 
          status: 404, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      );
    }

    // Generate access token
    const { data: tokenData, error: tokenError } = await supabase
      .rpc('generate_nda_access_token', { nda_id_param: ndaId });

    if (tokenError || !tokenData) {
      console.error('Error generating token:', tokenError);
      return new Response(
        JSON.stringify({ error: 'Failed to generate access token' }),
        { 
          status: 500, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        }
      );
    }

    // Create secure download URL
    const baseUrl = Deno.env.get('SUPABASE_URL');
    const signingUrl = `${baseUrl}/functions/v1/secure-customer-nda-portal?token=${tokenData}`;

    // Update NDA status
    await supabase
      .from('ndas')
      .update({
        esign_url: signingUrl,
        esign_status: 'sent',
        status: 'sent'
      })
      .eq('id', ndaId);

    // Log the event
    await supabase
      .from('security_audit_log')
      .insert({
        event_type: 'nda_sent',
        details: { nda_id: ndaId, customer_name: nda.profiles?.full_name },
        ip_address: clientId
      });

    return new Response(
      JSON.stringify({
        success: true,
        signing_url: signingUrl,
        request_id: tokenData,
        customer_portal_token: tokenData
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 200,
      }
    );

  } catch (error) {
    console.error('Edge function error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        status: 500,
      }
    );
  }
});