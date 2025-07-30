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

    console.log('Supabase client created, parsing request body...');
    const { ndaId }: SendNDARequest = await req.json();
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
      throw new Error('NDA not found');
    }

    // Generate a simple download URL for the NDA content
    // Since external API calls are restricted, we'll create a local solution
    const downloadUrl = `${Deno.env.get('SUPABASE_URL')}/functions/v1/download-nda?nda_id=${ndaId}`;
    
    console.log('Generated download URL:', downloadUrl);

    // Generate secure access token for customer portal
    console.log('Generating access token...');
    const { data: tokenData, error: tokenError } = await supabaseClient
      .rpc('generate_nda_access_token', {
        nda_uuid: ndaId,
        expiry_hours: 168 // 7 days
      });

    if (tokenError) {
      console.error('Error generating access token:', tokenError);
      // Continue without failing - token is optional for security audit
    }
    console.log('Access token result:', { tokenData, tokenError });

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
          download_url: downloadUrl,
          access_token_generated: !!tokenData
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