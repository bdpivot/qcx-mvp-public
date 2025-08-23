import { serve } from "https://deno.land/std@0.208.0/http/server.ts"
import { createClient } from "https://esm.sh/@supabase/supabase-js@2"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

// Dynamic import for Puppeteer
let puppeteer: any = null;

async function loadPuppeteer() {
  if (!puppeteer) {
    puppeteer = await import("https://deno.land/x/puppeteer@16.2.0/mod.ts");
  }
  return puppeteer;
}

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders })
  }

  try {
    const { htmlContent, filename = 'document' } = await req.json()

    if (!htmlContent) {
      return new Response(
        JSON.stringify({ error: 'HTML content is required' }), 
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    console.log('Starting PDF generation...')
    
    // Load Puppeteer
    const pptr = await loadPuppeteer()
    
    // Launch browser
    const browser = await pptr.launch({
      headless: true,
      args: [
        '--no-sandbox',
        '--disable-setuid-sandbox',
        '--disable-dev-shm-usage',
        '--disable-background-timer-throttling',
        '--disable-backgrounding-occluded-windows',
        '--disable-renderer-backgrounding'
      ]
    })

    const page = await browser.newPage()

    // Set content and wait for it to load
    await page.setContent(htmlContent, { 
      waitUntil: ['networkidle0', 'domcontentloaded']
    })

    // Generate PDF with proper options
    const pdfBuffer = await page.pdf({
      format: 'A4',
      printBackground: true,
      margin: {
        top: '0.5in',
        bottom: '0.5in',
        left: '0.5in',
        right: '0.5in'
      },
      displayHeaderFooter: false,
      preferCSSPageSize: true
    })

    // Close browser
    await browser.close()

    console.log('PDF generated successfully')

    // Return PDF as response
    return new Response(pdfBuffer, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}.pdf"`
      }
    })

  } catch (error) {
    console.error('PDF generation error:', error)
    
    return new Response(
      JSON.stringify({ 
        error: 'Failed to generate PDF', 
        details: error.message 
      }), 
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )
  }
})