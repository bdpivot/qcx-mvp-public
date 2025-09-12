import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.53.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const rateLimitStore = new Map<string, { count: number; resetTime: number }>();

function rateLimit(identifier: string, maxRequests = 10, windowMs = 60000): boolean {
  const now = Date.now();
  const record = rateLimitStore.get(identifier);
  
  if (!record || now > record.resetTime) {
    rateLimitStore.set(identifier, { count: 1, resetTime: now + windowMs });
    return true;
  }
  
  if (record.count >= maxRequests) return false;
  record.count++;
  return true;
}

function getClientIdentifier(req: Request): string {
  const xForwardedFor = req.headers.get('x-forwarded-for');
  return xForwardedFor ? xForwardedFor.split(',')[0].trim() : 'unknown';
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const clientId = getClientIdentifier(req);
    
    if (!rateLimit(clientId)) {
      return new Response(JSON.stringify({ error: 'Too many requests' }), {
        status: 429,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    
    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(JSON.stringify({ error: 'Server configuration missing' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      });
    }

    const supabase = createClient(supabaseUrl, serviceRoleKey, {
      auth: { persistSession: false, autoRefreshToken: false }
    });

    const { ndaId } = await req.json();
    
    if (!ndaId) {
      return new Response(JSON.stringify({ error: 'NDA ID required' }), {
        status: 400,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      });
    }

    const { data: nda, error: ndaError } = await supabase
      .from('ndas')
      .select(`id, client_company, content, status, profiles:profiles!rep_id(full_name, company_name)`)
      .eq('id', ndaId)
      .single();

    if (ndaError || !nda) {
      return new Response(JSON.stringify({ error: 'NDA not found' }), {
        status: 404,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      });
    }

    const { data: tokenData, error: tokenError } = await supabase
      .rpc('generate_nda_access_token', { nda_id: ndaId });

    if (tokenError || !tokenData) {
      return new Response(JSON.stringify({ error: 'Failed to generate access token' }), {
        status: 500,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      });
    }

    const baseUrl = Deno.env.get('SITE_URL') || supabaseUrl.replace('/supabase', '');
    const signingUrl = `${baseUrl}/secure-customer-nda-portal/${tokenData}`;

    await supabase
      .from('ndas')
      .update({
        esign_url: signingUrl,
        esign_status: 'sent',
        status: 'sent'
      })
      .eq('id', ndaId);

    return new Response(JSON.stringify({
      success: true,
      signingUrl,
      token: tokenData
    }), {
      status: 200,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });

  } catch (error) {
    return new Response(JSON.stringify({ error: 'Internal server error' }), {
      status: 500,
      headers: { 'Content-Type': 'application/json', ...corsHeaders }
    });
  }
});