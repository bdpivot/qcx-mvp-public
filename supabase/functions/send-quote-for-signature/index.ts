import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { SignwellAPI } from "./signwell.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface SendQuoteRequest {
  quoteId: string;
}

const handler = async (req: Request): Promise<Response> => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    );

    const { quoteId }: SendQuoteRequest = await req.json();

    console.log('Processing quote for signature:', quoteId);

    // Fetch quote details
    const { data: quote, error: quoteError } = await supabase
      .from('quotes')
      .select('*')
      .eq('id', quoteId)
      .single();

    if (quoteError || !quote) {
      throw new Error(`Quote not found: ${quoteError?.message}`);
    }

    // Initialize Signwell API
    const signwellApiKey = Deno.env.get('SIGNWELL_API_KEY');
    if (!signwellApiKey) {
      throw new Error('Signwell API key not configured');
    }

    const signwell = new SignwellAPI({ apiKey: signwellApiKey });

    // Generate PDF content from quote data
    const pdfContent = await generateQuotePDF(quote);

    // Use signature fields from quote if available, otherwise use default
    let signatureFields = SignwellAPI.createQuoteSigningFields();
    if (quote.signature_fields) {
      try {
        signatureFields = JSON.parse(quote.signature_fields);
      } catch (error) {
        console.warn('Failed to parse signature fields from quote, using defaults:', error);
      }
    }

    // Create signing request
    const signingRequest = {
      name: `Managed Services Quote - ${quote.quote_number}`,
      message: `Please review and sign the attached managed services quote for ${quote.company_name}.`,
      documents: [{
        name: `Quote_${quote.quote_number}.pdf`,
        content: pdfContent,
        fields: signatureFields
      }],
      recipients: [{
        name: quote.contact_name,
        email: quote.contact_email,
        role: 'signer' as const,
        order: 1
      }],
      options: {
        webhook_url: `${Deno.env.get('SUPABASE_URL')}/functions/v1/signwell-webhook`,
        test_mode: false
      }
    };

    const response = await signwell.createSigningRequest(signingRequest);

    // Update quote with esign information
    const { error: updateError } = await supabase
      .from('quotes')
      .update({
        esign_url: response.signing_url,
        esign_status: 'sent',
        status: 'sent'
      })
      .eq('id', quoteId);

    if (updateError) {
      console.error('Error updating quote:', updateError);
    }

    // Log the action
    await supabase
      .from('security_audit_log')
      .insert({
        event_type: 'quote_sent_for_signature',
        resource_type: 'quote',
        resource_id: quoteId,
        details: {
          signwell_request_id: response.id,
          recipient_email: quote.contact_email
        }
      });

    console.log('Quote sent for signature successfully:', response.id);

    return new Response(JSON.stringify({
      success: true,
      signing_url: response.signing_url,
      request_id: response.id
    }), {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        ...corsHeaders,
      },
    });

  } catch (error: any) {
    console.error('Error in send-quote-for-signature function:', error);
    return new Response(
      JSON.stringify({ 
        error: error.message,
        details: 'Failed to send quote for e-signature'
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json', ...corsHeaders },
      }
    );
  }
};

// Helper function to generate PDF content from quote data
async function generateQuotePDF(quote: any): Promise<string> {
  const quoteData = quote.quote_data;
  
  const htmlContent = `
    <html>
      <head>
        <style>
          body { font-family: Arial, sans-serif; margin: 40px; }
          .header { text-align: center; margin-bottom: 30px; }
          .quote-info { margin-bottom: 20px; }
          .table { width: 100%; border-collapse: collapse; margin: 20px 0; }
          .table th, .table td { border: 1px solid #ddd; padding: 8px; text-align: left; }
          .table th { background-color: #f2f2f2; }
          .total { font-weight: bold; font-size: 18px; text-align: right; margin-top: 20px; }
          .signature-section { margin-top: 50px; }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>Managed Services Quote</h1>
          <h2>Quote #${quote.quote_number}</h2>
        </div>
        
        <div class="quote-info">
          <p><strong>Company:</strong> ${quote.company_name}</p>
          <p><strong>Contact:</strong> ${quote.contact_name}</p>
          <p><strong>Email:</strong> ${quote.contact_email}</p>
          <p><strong>Date:</strong> ${new Date().toLocaleDateString()}</p>
        </div>
        
        <table class="table">
          <thead>
            <tr>
              <th>Service</th>
              <th>Description</th>
              <th>Quantity</th>
              <th>Unit Price</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            ${quoteData.items?.map((item: any) => `
              <tr>
                <td>${item.service || item.productName || ''}</td>
                <td>${item.description || ''}</td>
                <td>${item.quantity || 0}</td>
                <td>$${(item.unitPrice || 0).toFixed(2)}</td>
                <td>$${(item.total || 0).toFixed(2)}</td>
              </tr>
            `).join('') || ''}
          </tbody>
        </table>
        
        <div class="total">
          <p>Total Monthly Amount: $${(quote.total_amount || 0).toFixed(2)}</p>
        </div>
        
        <div class="signature-section">
          <p><strong>Client Signature:</strong> ___________________________ <strong>Date:</strong> ___________</p>
          <br>
          <p><strong>Printed Name:</strong> _____________________________</p>
          <br>
          <p><strong>Title:</strong> _____________________________</p>
        </div>
      </body>
    </html>
  `;
  
  try {
    // Use the Puppeteer PDF generation service
    const pdfResponse = await fetch(`${Deno.env.get('SUPABASE_URL')}/functions/v1/generate-pdf-from-html`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${Deno.env.get('SUPABASE_ANON_KEY')}`
      },
      body: JSON.stringify({
        html: htmlContent,
        options: {
          format: 'A4',
          printBackground: true,
          margin: {
            top: '0.5in',
            bottom: '0.5in', 
            left: '0.5in',
            right: '0.5in'
          }
        }
      })
    });
    
    const result = await pdfResponse.json();
    
    if (!pdfResponse.ok || !result.success) {
      throw new Error(result.error || 'PDF generation failed');
    }
    
    return result.pdf; // Base64 encoded PDF
  } catch (error) {
    console.error('PDF generation failed, falling back to HTML:', error);
    // Fallback to base64 HTML if PDF generation fails
    const encoder = new TextEncoder();
    const data = encoder.encode(htmlContent);
    return btoa(String.fromCharCode(...data));
  }
}

serve(handler);