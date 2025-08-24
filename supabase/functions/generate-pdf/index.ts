import { serve } from "https://deno.land/std@0.208.0/http/server.ts"

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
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
    
    // Use jsPDF for simpler PDF generation that works in Deno
    const { default: jsPDF } = await import("https://esm.sh/jspdf@2.5.1")
    
    // Create new PDF document
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    })

    // Convert HTML to text and add to PDF
    const textContent = htmlContent
      .replace(/<[^>]*>/g, ' ')  // Remove HTML tags
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/\s+/g, ' ')
      .trim()

    // Add title
    doc.setFontSize(16)
    doc.setFont(undefined, 'bold')
    
    // Extract title from content or use filename
    let title = 'Document'
    if (htmlContent.includes('NON-DISCLOSURE AGREEMENT')) {
      title = 'NON-DISCLOSURE AGREEMENT'
    } else if (htmlContent.includes('Quote')) {
      title = 'Quote Document'
    }
    
    doc.text(title, 20, 20)
    
    // Add content
    doc.setFontSize(12)
    doc.setFont(undefined, 'normal')
    
    // Split text into lines that fit the page
    const lines = doc.splitTextToSize(textContent, 170)
    doc.text(lines, 20, 40)

    // Generate PDF buffer
    const pdfBuffer = doc.output('arraybuffer')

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