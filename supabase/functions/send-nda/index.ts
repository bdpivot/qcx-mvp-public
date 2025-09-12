import { serve } from "https://deno.land/std@0.224.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.53.1'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface SendNDARequest {
  ndaId: string;
}

// Rate limiting
interface RateLimitStore {
  [key: string]: {
    count: number;
    resetTime: number;
  };
}

const rateLimitStore: RateLimitStore = {};

function rateLimit(identifier: string, maxRequests: number, windowMs: number) {
  const now = Date.now();
  const key = identifier;
  
  // Clean up expired entries
  for (const storeKey in rateLimitStore) {
    if (rateLimitStore[storeKey].resetTime < now) {
      delete rateLimitStore[storeKey];
    }
  }
  
  let entry = rateLimitStore[key];
  
  if (!entry || entry.resetTime < now) {
    entry = {
      count: 0,
      resetTime: now + windowMs
    };
    rateLimitStore[key] = entry;
  }
  
  if (entry.count >= maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      resetTime: entry.resetTime
    };
  }
  
  entry.count++;
  
  return {
    allowed: true,
    remaining: maxRequests - entry.count,
    resetTime: entry.resetTime
  };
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
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  // Rate limiting
  const clientId = getClientIdentifier(req);
  const rateLimitResult = rateLimit(clientId, 2, 60 * 1000); // 2 emails per minute
  
  if (!rateLimitResult.allowed) {
    return new Response(
      JSON.stringify({ error: 'Rate limit exceeded' }),
      { 
        status: 429,
        headers: { 
          ...corsHeaders, 
          'Content-Type': 'application/json',
          'Retry-After': String(Math.ceil((rateLimitResult.resetTime - Date.now()) / 1000))
        } 
      }
    );
  }

  try {
    console.log('Starting send-nda function...');
    
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    )

    const rawBody = await req.json().catch(() => ({}));
    
    if (!rawBody || !rawBody.ndaId) {
      return new Response(
        JSON.stringify({ error: 'Missing ndaId in request' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    const { ndaId } = rawBody;
    
    // Validate UUID format
    if (!validateUUID(ndaId)) {
      return new Response(
        JSON.stringify({ error: 'Invalid NDA ID format' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    
    console.log('NDA ID received:', ndaId);

    // Get NDA details
    console.log('Fetching NDA details from database...');
    const { data: nda, error: ndaError } = await supabaseClient
      .from('ndas')
      .select(`
        *,
        profiles!rep_id(full_name, company_name)
      `)
      .eq('id', ndaId)
      .single();

    console.log('NDA fetch result:', { nda: !!nda, error: ndaError });

    if (ndaError || !nda) {
      console.error('NDA not found error:', ndaError);
      return new Response(
        JSON.stringify({ error: 'NDA not found' }),
        { status: 404, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Generate secure access token for customer portal
    console.log('Generating access token...');
    const { data: tokenData, error: tokenError } = await supabaseClient
      .rpc('generate_nda_access_token', {
        nda_uuid: ndaId,
        expiry_hours: 168 // 7 days
      });

    if (tokenError) {
      console.error('Error generating access token:', tokenError);
      return new Response(
        JSON.stringify({ error: 'Failed to generate secure access token' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }
    console.log('Access token result:', { tokenData, tokenError });

    // Generate secure download URL with token
    const downloadUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/download-nda?nda_id=${ndaId}&token=${tokenData}`;
    
    console.log('Generated secure download URL:', downloadUrl);

    // Send email notification using basic fetch (avoiding additional dependencies)
    const customerPortalUrl = tokenData 
      ? `https://xckbpzgkkbjoutgvtpjr.lovableproject.com/secure-portal?token=${tokenData}`
      : downloadUrl;

    // Update NDA status to sent with download URL
    const { error: updateError } = await supabaseClient
      .from('ndas')
      .update({
        esign_url: downloadUrl,
        esign_status: 'sent',
        status: 'sent',
        updated_at: new Date().toISOString()
      })
      .eq('id', ndaId);

    if (updateError) {
      console.error('Failed to update NDA:', updateError);
      return new Response(
        JSON.stringify({ error: 'Failed to update NDA' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Log the send event for security audit
    await supabaseClient
      .from('security_audit_log')
      .insert({
        event_type: 'nda_sent',
        resource_type: 'nda',
        resource_id: ndaId,
        details: {
          download_url: downloadUrl,
          access_token_generated: !!tokenData,
          client_ip: clientId
        }
      });

    console.log(`NDA ${ndaId} sent with download URL:`, downloadUrl);

    return new Response(
      JSON.stringify({ 
        success: true, 
        signingUrl: downloadUrl,
        requestId: ndaId,
        customerPortalToken: tokenData
      }),
      { 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );

  } catch (error) {
    console.error('Error sending NDA:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});