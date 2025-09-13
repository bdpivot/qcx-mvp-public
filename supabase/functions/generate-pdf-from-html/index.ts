import { serve } from "https://deno.land/std@0.224.0/http/server.ts";
import puppeteer from "https://deno.land/x/puppeteer@16.2.0/mod.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { html, options = {} } = await req.json();

    if (!html) {
      return new Response(
        JSON.stringify({ error: 'HTML content is required' }), 
        {
          status: 400,
          headers: { 'Content-Type': 'application/json', ...corsHeaders }
        }
      );
    }

    console.log('Launching Puppeteer browser...');
    
    // Launch Puppeteer browser
    const browser = await puppeteer.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-gpu',
        '--no-first-run',
        '--no-zygote',
        '--single-process',
        '--disable-extensions'
      ]
    });

    try {
      const page = await browser.newPage();
      
      // Set the HTML content
      await page.setContent(html, { 
        waitUntil: 'networkidle0',
        timeout: 30000 
      });

      // Configure PDF options
      const pdfOptions = {
        format: 'A4' as const,
        printBackground: true,
        margin: {
          top: '0.5in',
          bottom: '0.5in',
          left: '0.5in',
          right: '0.5in'
        },
        ...options
      };

      console.log('Generating PDF with options:', pdfOptions);
      
      // Generate PDF
      const pdfBuffer = await page.pdf(pdfOptions);
      
      // Convert to base64
      const base64Pdf = btoa(String.fromCharCode(...new Uint8Array(pdfBuffer)));
      
      await browser.close();
      
      console.log('PDF generated successfully');

      return new Response(
        JSON.stringify({ 
          success: true, 
          pdf: base64Pdf,
          contentType: 'application/pdf'
        }),
        {
          status: 200,
          headers: { 'Content-Type': 'application/json', ...corsHeaders }
        }
      );

    } catch (pageError) {
      console.error('Page processing error:', pageError);
      await browser.close();
      throw pageError;
    }

  } catch (error) {
    console.error('PDF generation error:', error);
    
    return new Response(
      JSON.stringify({ 
        error: 'Failed to generate PDF', 
        details: error.message 
      }),
      {
        status: 500,
        headers: { 'Content-Type': 'application/json', ...corsHeaders }
      }
    );
  }
});