import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.53.1";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface SignwellWebhookPayload {
  signature_request: {
    id: string;
    status: string;
    signing_url?: string;
  };
}

// IP utility function
function getClientIP(request: Request): string | null {
  const xForwardedFor = request.headers.get('x-forwarded-for');
  const xRealIp = request.headers.get('x-real-ip');
  
  if (xForwardedFor) {
    const firstIP = xForwardedFor.split(',')[0].trim();
    return firstIP;
  }
  
  if (xRealIp) {
    return xRealIp;
  }
  
  return null;
}

async function verifySignwellSignature(
  payload: string,
  signature: string,
  secret: string
): Promise<boolean> {
  try {
    const encoder = new TextEncoder();
    const key = await crypto.subtle.importKey(
      "raw",
      encoder.encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    
    const signatureBytes = await crypto.subtle.sign(
      "HMAC",
      key,
      encoder.encode(payload)
    );
    
    const expectedSignature = Array.from(new Uint8Array(signatureBytes))
      .map(b => b.toString(16).padStart(2, '0'))
      .join('');
    
    return signature === expectedSignature;
  } catch (error) {
    console.error('Signature verification failed:', error);
    return false;
  }
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Get the raw payload for signature verification
    const rawPayload = await req.text();
    
    // Verify webhook signature
    const signature = req.headers.get('x-signwell-signature');
    const webhookSecret = Deno.env.get('SIGNWELL_WEBHOOK_SECRET');
    
    if (!signature || !webhookSecret) {
      console.error('Missing signature or webhook secret');
      return new Response('Unauthorized', { status: 401, headers: corsHeaders });
    }
    
    const isValidSignature = await verifySignwellSignature(
      rawPayload,
      signature,
      webhookSecret
    );
    
    if (!isValidSignature) {
      console.error('Invalid webhook signature');
      return new Response('Unauthorized', { status: 401, headers: corsHeaders });
    }

    const webhookData = JSON.parse(rawPayload) as SignwellWebhookPayload;
    console.log('Signwell webhook received:', webhookData);

    // Log security audit event
    await supabaseClient
      .from('security_audit_log')
      .insert({
        event_type: 'webhook_received',
        resource_type: 'nda',
        resource_id: webhookData.signature_request?.id,
        details: {
          webhook_source: 'signwell',
          signature_request_status: webhookData.signature_request?.status,
          verified: true
        },
        ip_address: getClientIP(req),
        user_agent: req.headers.get('user-agent')
      });

    const { signature_request } = webhookData;
    
    if (!signature_request) {
      console.log('No signature_request in webhook data');
      return new Response('OK', { status: 200, headers: corsHeaders });
    }

    // Find the NDA by esign_url
    const { data: ndas, error: findError } = await supabaseClient
      .from('ndas')
      .select('*')
      .eq('esign_url', signature_request.signing_url)
      .limit(1);

    if (findError || !ndas || ndas.length === 0) {
      console.error('NDA not found for signing URL:', signature_request.signing_url);
      return new Response('NDA not found', { status: 404, headers: corsHeaders });
    }

    const nda = ndas[0];
    let updateData: any = {
      esign_status: signature_request.status,
      updated_at: new Date().toISOString()
    };

    // Handle different statuses
    switch (signature_request.status) {
      case 'completed':
        updateData.status = 'signed';
        updateData.signed_at = new Date().toISOString();
        break;
      case 'cancelled':
        updateData.status = 'cancelled';
        break;
      case 'expired':
        updateData.status = 'expired';
        break;
    }

    // Update the NDA
    const { error: updateError } = await supabaseClient
      .from('ndas')
      .update(updateData)
      .eq('id', nda.id);

    if (updateError) {
      console.error('Failed to update NDA:', updateError);
      throw new Error('Failed to update NDA');
    }

    console.log(`NDA ${nda.id} updated with status: ${signature_request.status}`);

    return new Response('OK', { 
      status: 200, 
      headers: corsHeaders 
    });

  } catch (error) {
    console.error('Webhook error:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});