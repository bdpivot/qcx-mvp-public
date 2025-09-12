import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.53.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-signwell-signature',
};

interface SignwellWebhookPayload {
  signature_request: {
    id: string;
    status: string;
    signed_at?: string;
  };
}

// IP utility functions
function extractSingleIP(request: Request): string | null {
  const xForwardedFor = request.headers.get('x-forwarded-for');
  const xRealIp = request.headers.get('x-real-ip');
  
  if (xForwardedFor) {
    const firstIP = xForwardedFor.split(',')[0].trim();
    if (isValidIP(firstIP)) {
      return firstIP;
    }
  }
  
  if (xRealIp && isValidIP(xRealIp)) {
    return xRealIp;
  }
  
  return null;
}

function isValidIP(ip: string): boolean {
  if (!ip || typeof ip !== 'string') return false;
  
  const ipv4Regex = /^(?:(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.){3}(?:25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
  const ipv6Regex = /^(?:[0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}$|^::1$|^::$/;
  
  return ipv4Regex.test(ip) || ipv6Regex.test(ip);
}

function getClientIP(request: Request): string | null {
  const ip = extractSingleIP(request);
  
  if (!ip || ip === 'unknown' || ip === '') {
    return null;
  }
  
  return ip;
}

// HMAC verification function
async function verifySignwellSignature(
  payload: string,
  signature: string,
  secret: string
): Promise<boolean> {
  try {
    const encoder = new TextEncoder();
    const keyData = encoder.encode(secret);
    const data = encoder.encode(payload);
    
    const cryptoKey = await crypto.subtle.importKey(
      'raw',
      keyData,
      { name: 'HMAC', hash: 'SHA-256' },
      false,
      ['sign']
    );
    
    const signatureBuffer = await crypto.subtle.sign('HMAC', cryptoKey, data);
    const expectedSignature = Array.from(new Uint8Array(signatureBuffer))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
    
    // Remove 'sha256=' prefix if present
    const cleanSignature = signature.startsWith('sha256=') ? signature.substring(7) : signature;
    
    return expectedSignature === cleanSignature;
  } catch (error) {
    console.error('Error verifying signature:', error);
    return false;
  }
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    console.log('Webhook received:', req.method, req.url);

    // Initialize Supabase client
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const signwellWebhookSecret = Deno.env.get('SIGNWELL_WEBHOOK_SECRET');
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Get request body as text for signature verification
    const rawBody = await req.text();
    const signatureHeader = req.headers.get('x-signwell-signature');

    // Verify webhook signature if secret is configured
    if (signwellWebhookSecret && signatureHeader) {
      const isValidSignature = await verifySignwellSignature(
        rawBody,
        signatureHeader,
        signwellWebhookSecret
      );

      if (!isValidSignature) {
        console.error('Invalid webhook signature');
        return new Response(
          JSON.stringify({ error: 'Invalid signature' }),
          { 
            status: 401, 
            headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
          }
        );
      }
    } else if (signwellWebhookSecret) {
      console.warn('Webhook secret configured but no signature header found');
    }

    // Parse the webhook payload
    let webhookData: SignwellWebhookPayload;
    try {
      webhookData = JSON.parse(rawBody);
    } catch (error) {
      console.error('Error parsing JSON:', error);
      return new Response(
        JSON.stringify({ error: 'Invalid JSON payload' }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    console.log('Webhook payload:', JSON.stringify(webhookData, null, 2));

    // Validate required fields
    if (!webhookData.signature_request?.id || !webhookData.signature_request?.status) {
      console.error('Missing required fields in webhook payload');
      return new Response(
        JSON.stringify({ error: 'Missing required fields' }),
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    const { signature_request } = webhookData;

    // Find NDA by esign_url containing the signature request ID
    const { data: ndas, error: findError } = await supabase
      .from('ndas')
      .select('*')
      .ilike('esign_url', `%${signature_request.id}%`);

    if (findError) {
      console.error('Error finding NDA:', findError);
      return new Response(
        JSON.stringify({ error: 'Database error' }),
        { 
          status: 500, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    if (!ndas || ndas.length === 0) {
      console.log('No NDA found for signature request:', signature_request.id);
      return new Response(
        JSON.stringify({ message: 'NDA not found' }),
        { 
          status: 404, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    const nda = ndas[0];
    console.log('Found NDA:', nda.id);

    // Prepare update data based on signature status
    const updateData: any = {
      esign_status: signature_request.status,
      updated_at: new Date().toISOString()
    };

    // Update main status based on esign status
    if (signature_request.status === 'signed') {
      updateData.status = 'signed';
      if (signature_request.signed_at) {
        updateData.signed_at = signature_request.signed_at;
      }
    } else if (signature_request.status === 'declined' || signature_request.status === 'expired') {
      updateData.status = 'cancelled';
    }

    // Update the NDA
    const { error: updateError } = await supabase
      .from('ndas')
      .update(updateData)
      .eq('id', nda.id);

    if (updateError) {
      console.error('Error updating NDA:', updateError);
      return new Response(
        JSON.stringify({ error: 'Failed to update NDA' }),
        { 
          status: 500, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    // Log the webhook event for security audit
    await supabase
      .from('security_audit_log')
      .insert({
        event_type: 'webhook_processed',
        resource_type: 'nda',
        resource_id: nda.id,
        details: {
          webhook_source: 'signwell',
          signature_request_id: signature_request.id,
          status: signature_request.status,
          signed_at: signature_request.signed_at
        },
        ip_address: getClientIP(req),
        user_agent: req.headers.get('user-agent')
      });

    console.log('NDA updated successfully:', nda.id, 'Status:', signature_request.status);

    return new Response(
      JSON.stringify({ 
        success: true, 
        message: 'Webhook processed successfully',
        nda_id: nda.id,
        status: signature_request.status
      }),
      { 
        status: 200, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );

  } catch (error) {
    console.error('Unexpected error:', error);
    return new Response(
      JSON.stringify({ error: 'Internal server error' }),
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});