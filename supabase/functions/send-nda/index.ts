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
    const signwellResponse = await fetch('https://api.signwell.com/api/v1/signature_requests', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${Deno.env.get('SIGNWELL_API_KEY')}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(signwellRequest),
    });

    if (!signwellResponse.ok) {
      const errorText = await signwellResponse.text();
      console.error('Signwell API error:', errorText);
      throw new Error(`Signwell API error: ${signwellResponse.status}`);
    }

    const signwellData = await signwellResponse.json();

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

    console.log(`NDA ${ndaId} sent via Signwell:`, signwellData.id);

    return new Response(
      JSON.stringify({ 
        success: true, 
        signingUrl: signwellData.signing_url,
        requestId: signwellData.id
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
  // Simple HTML to text conversion for now
  // In a real implementation, you'd use a proper HTML to PDF converter
  const textContent = htmlContent.replace(/<[^>]*>/g, '\n').replace(/\n+/g, '\n');
  
  // Create a simple text-based PDF (this is a placeholder - use a real PDF library)
  const pdfBuffer = new TextEncoder().encode(textContent);
  return btoa(String.fromCharCode(...new Uint8Array(pdfBuffer)));
}