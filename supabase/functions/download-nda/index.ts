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
    const url = new URL(req.url);
    const ndaId = url.searchParams.get('nda_id');
    const token = url.searchParams.get('token');
    const inline = url.searchParams.get('inline') === 'true';

    if (!ndaId) {
      throw new Error('NDA ID is required');
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_ANON_KEY') ?? '',
      {
        global: {
          headers: { 
            Authorization: req.headers.get('Authorization') || '',
          },
        },
      }
    );

    let nda;

    if (token) {
      // Secure token-based access
      console.log('Using token-based access for NDA:', ndaId);
      
      // Validate the access token
      const { data: tokenData, error: tokenError } = await supabaseClient
        .from('nda_access_tokens')
        .select('*')
        .eq('token', token)
        .eq('nda_id', ndaId)
        .gt('expires_at', new Date().toISOString())
        .maybeSingle();

      if (tokenError || !tokenData) {
        console.error('Invalid or expired token:', { tokenError, hasToken: !!tokenData });
        throw new Error('Invalid or expired access token');
      }

      // Update access tracking
      await supabaseClient
        .from('nda_access_tokens')
        .update({ 
          accessed_at: new Date().toISOString(),
          access_count: (tokenData.access_count || 0) + 1
        })
        .eq('id', tokenData.id);

      // Get NDA details using service role (since token is validated)
      const supabaseServiceClient = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
      );

      const { data: ndaData, error: ndaError } = await supabaseServiceClient
        .from('ndas')
        .select(`
          *,
          profiles!rep_id(full_name, company_name)
        `)
        .eq('id', ndaId)
        .maybeSingle();

      if (ndaError || !ndaData) {
        console.error('NDA not found:', { ndaError, hasNda: !!ndaData });
        throw new Error('NDA not found');
      }

      nda = ndaData;
    } else {
      // Direct access - user must be authenticated and authorized
      console.log('Using direct authenticated access for NDA:', ndaId);
      
      // First, verify the user has access to this NDA using regular client
      const { data: userCheck } = await supabaseClient
        .from('ndas')
        .select('id')
        .eq('id', ndaId)
        .maybeSingle();

      if (!userCheck) {
        console.error('User does not have access to NDA:', ndaId);
        throw new Error('NDA not found or access denied');
      }

      // If user has access, get full NDA data using service role
      const supabaseServiceClient = createClient(
        Deno.env.get('SUPABASE_URL') ?? '',
        Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
      );

      const { data: ndaData, error: ndaError } = await supabaseServiceClient
        .from('ndas')
        .select(`
          *,
          profiles!rep_id(full_name, company_name)
        `)
        .eq('id', ndaId)
        .maybeSingle();

      if (ndaError) {
        console.error('Database error:', ndaError);
        throw new Error(`Database error: ${ndaError.message}`);
      }

      if (!ndaData) {
        console.error('NDA not found for ID:', ndaId);
        throw new Error('NDA not found');
      }

      nda = ndaData;
    }

    console.log('Download NDA query result:', { nda: !!nda, ndaId });

    // Generate PDF content
    const pdfContent = await generatePDFContent(nda.content, nda);

    // Determine content disposition based on inline parameter
    const contentDisposition = inline 
      ? `inline; filename="NDA_${nda.client_company || nda.client_name}.pdf"`
      : `attachment; filename="NDA_${nda.client_company || nda.client_name}.pdf"`;

    // Return PDF
    return new Response(pdfContent, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/pdf',
        'Content-Disposition': contentDisposition,
      },
    });

  } catch (error) {
    console.error('Error downloading NDA:', error);
    return new Response(
      JSON.stringify({ error: error.message }),
      { 
        status: 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});

async function generatePDFContent(htmlContent: string, nda: any): Promise<Uint8Array> {
  // Simple text-based PDF generation
  // In production, you'd use a proper PDF library
  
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

  // Add signature fields at the end
  textContent += '\n\n\n';
  textContent += '________________________________________________\n';
  textContent += `${nda.client_name} Signature                    Date\n\n\n`;
  textContent += '________________________________________________\n';
  textContent += `${nda.profiles?.company_name} Representative Signature    Date\n`;

  // Convert to bytes for download
  const encoder = new TextEncoder();
  return encoder.encode(textContent);
}