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

    if (!ndaId) {
      throw new Error('NDA ID is required');
    }

    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    // Get NDA details
    const { data: nda, error: ndaError } = await supabaseClient
      .from('ndas')
      .select(`
        *,
        profiles!rep_id(full_name, company_name)
      `)
      .eq('id', ndaId)
      .maybeSingle();

    console.log('Download NDA query result:', { nda: !!nda, error: ndaError, ndaId });

    if (ndaError) {
      console.error('Database error:', ndaError);
      throw new Error(`Database error: ${ndaError.message}`);
    }

    if (!nda) {
      console.error('NDA not found for ID:', ndaId);
      throw new Error('NDA not found');
    }

    // Generate PDF content
    const pdfContent = await generatePDFContent(nda.content, nda);

    // Return PDF as download
    return new Response(pdfContent, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="NDA_${nda.client_company || nda.client_name}.pdf"`,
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