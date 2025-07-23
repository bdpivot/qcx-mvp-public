import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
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
    )

    const webhookData = await req.json();
    console.log('Signwell webhook received:', webhookData);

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