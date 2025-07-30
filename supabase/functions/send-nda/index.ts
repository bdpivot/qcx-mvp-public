import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

interface SendNDARequest {
  ndaId: string;
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { Authorization: req.headers.get('Authorization')! },
        },
      }
    )

    const { ndaId }: SendNDARequest = await req.json();

    // Get NDA details
    const { data: nda, error: ndaError } = await supabaseClient
      .from('ndas')
      .select(`
        *,
        profiles!rep_id(full_name, company_name)
      `)
      .eq('id', ndaId)
      .single();

    if (ndaError || !nda) {
      throw new Error('NDA not found');
    }

    // Create PDF content (base64 encoded)
    const pdfContent = await generatePDFContent(nda.content);

    // Prepare Signwell request
    const signwellRequest = {
      name: `NDA - ${nda.client_company || nda.client_name}`,
      message: `Please review and sign this Non-Disclosure Agreement from ${nda.profiles?.company_name || 'our company'}.`,
      documents: [{
        name: `NDA_${nda.client_company || nda.client_name}.pdf`,
        content: pdfContent,
        fields: [
          {
            type: 'signature',
            x: 100,
            y: 100,
            width: 200,
            height: 50,
            page: 1,
            required: true,
            recipient: nda.client_email
          },
          {
            type: 'date',
            x: 320,
            y: 100,
            width: 100,
            height: 30,
            page: 1,
            required: true,
            recipient: nda.client_email
          }
        ]
      }],
      recipients: [{
        name: nda.client_name,
        email: nda.client_email,
        role: 'signer',
        order: 1
      }],
      options: {
        webhook_url: `${Deno.env.get('SUPABASE_URL')}/functions/v1/signwell-webhook`,
        test_mode: false
      }
    };

    // Send to Signwell
    const signwellApiKey = Deno.env.get('SIGNWELL_API_KEY');
    if (!signwellApiKey) {
      throw new Error('Signwell API key not configured');
    }

    console.log('Signwell API key present:', !!signwellApiKey);
    console.log('Signwell API key length:', signwellApiKey?.length || 0);
    console.log('Sending request to Signwell API...');
    
    // Test if we can make any outbound request first
    try {
      const testResponse = await fetch('https://httpbin.org/get', { method: 'GET' });
      console.log('Test outbound request successful:', testResponse.ok);
    } catch (testError) {
      console.error('Cannot make outbound requests:', testError);
      throw new Error('Network connectivity issue: Cannot make outbound requests');
    }
    
    let signwellResponse;
    try {
      console.log('Making Signwell API request...');
      signwellResponse = await fetch('https://api.signwell.com/api/v1/signature_requests', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${signwellApiKey}`,
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        body: JSON.stringify(signwellRequest),
      });
      console.log('Signwell API request completed');
    } catch (fetchError) {
      console.error('Network error when calling Signwell API:', fetchError);
      console.error('Error type:', fetchError.constructor.name);
      console.error('Error cause:', fetchError.cause);
      throw new Error(`Failed to connect to Signwell API: ${fetchError.message}`);
    }

    console.log('Signwell response status:', signwellResponse.status);
    
    if (!signwellResponse.ok) {
      const errorText = await signwellResponse.text();
      console.error('Signwell API error response:', errorText);
      throw new Error(`Signwell API error: ${signwellResponse.status} - ${errorText}`);
    }

    const signwellData = await signwellResponse.json();

    // Generate secure access token for customer portal
    const { data: tokenData, error: tokenError } = await supabaseClient
      .rpc('generate_nda_access_token', {
        nda_uuid: ndaId,
        expiry_hours: 168 // 7 days
      });

    if (tokenError) {
      console.error('Error generating access token:', tokenError);
      // Continue without failing - token is optional for security audit
    }

    // Update NDA with Signwell details
    const { error: updateError } = await supabaseClient
      .from('ndas')
      .update({
        esign_url: signwellData.signing_url,
        esign_status: 'sent',
        status: 'sent',
        updated_at: new Date().toISOString()
      })
      .eq('id', ndaId);

    if (updateError) {
      throw new Error('Failed to update NDA');
    }

    // Log the send event for security audit
    await supabaseClient
      .from('security_audit_log')
      .insert({
        event_type: 'nda_sent',
        resource_type: 'nda',
        resource_id: ndaId,
        details: {
          client_email: nda.client_email,
          signwell_request_id: signwellData.id,
          access_token_generated: !!tokenData
        }
      });

    console.log(`NDA ${ndaId} sent via Signwell:`, signwellData.id);

    return new Response(
      JSON.stringify({ 
        success: true, 
        signingUrl: signwellData.signing_url,
        requestId: signwellData.id,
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

async function generatePDFContent(htmlContent: string): Promise<string> {
  // Convert HTML to plain text for now
  let textContent = htmlContent
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>/gi, '\n\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/\n\s*\n/g, '\n\n')
    .trim();

  // For now, return the text content as base64
  // In production, use a proper HTML to PDF converter like puppeteer
  const encoder = new TextEncoder();
  const data = encoder.encode(textContent);
  return btoa(String.fromCharCode(...data));
}