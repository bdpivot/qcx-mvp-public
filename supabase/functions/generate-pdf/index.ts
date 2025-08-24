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
    
    // Use jsPDF for professional PDF generation
    const { default: jsPDF } = await import("https://esm.sh/jspdf@2.5.1")
    
    // Create new PDF document
    const doc = new jsPDF({
      orientation: 'portrait',
      unit: 'mm',
      format: 'a4'
    })

    // Document type detection
    const isNDA = htmlContent.includes('NON-DISCLOSURE AGREEMENT') || htmlContent.includes('NDA')
    const isQuote = htmlContent.includes('Quote') || htmlContent.includes('QUOTATION')
    
    // Parse HTML content more intelligently
    const textContent = htmlContent
      .replace(/<br\s*\/?>/gi, '\n')  // Preserve line breaks
      .replace(/<p[^>]*>/gi, '\n')    // Paragraph breaks
      .replace(/<\/p>/gi, '\n')
      .replace(/<h[1-6][^>]*>/gi, '\n\n')  // Header spacing
      .replace(/<\/h[1-6]>/gi, '\n')
      .replace(/<div[^>]*>/gi, '\n')   // Div breaks
      .replace(/<\/div>/gi, '')
      .replace(/<[^>]*>/g, '')        // Remove remaining HTML tags
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#39;/g, "'")
      .replace(/\n\s*\n/g, '\n\n')    // Clean up multiple line breaks
      .trim()

    // Page dimensions and margins
    const pageWidth = 210  // A4 width in mm
    const pageHeight = 297 // A4 height in mm
    const margin = 20
    const contentWidth = pageWidth - (margin * 2)
    
    // Professional Header with Logo Area
    doc.setFillColor(248, 250, 252) // Light gray background
    doc.rect(0, 0, pageWidth, 40, 'F')
    
    // Logo placeholder (left side)
    doc.setFillColor(59, 130, 246) // Blue background for logo
    doc.rect(margin, 10, 20, 20, 'F')
    doc.setTextColor(255, 255, 255)
    doc.setFontSize(10)
    doc.setFont('helvetica', 'bold')
    doc.text('LOGO', margin + 10, 22, { align: 'center' })
    
    // Company header (right side)
    doc.setTextColor(71, 85, 105) // Slate gray
    doc.setFontSize(14)
    doc.setFont('helvetica', 'bold')
    const companyName = isNDA ? 'CONFIDENTIAL DOCUMENT' : isQuote ? 'PRICE QUOTATION' : 'BUSINESS DOCUMENT'
    doc.text(companyName, pageWidth - margin, 20, { align: 'right' })
    
    doc.setFontSize(10)
    doc.setFont('helvetica', 'normal')
    const currentDate = new Date().toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    })
    doc.text(`Generated: ${currentDate}`, pageWidth - margin, 28, { align: 'right' })
    
    // Main title
    doc.setTextColor(30, 41, 59) // Dark slate
    doc.setFontSize(18)
    doc.setFont('helvetica', 'bold')
    
    let mainTitle = filename || 'Document'
    if (isNDA) {
      mainTitle = 'NON-DISCLOSURE AGREEMENT'
    } else if (isQuote) {
      mainTitle = 'PRICE QUOTATION'
    }
    
    doc.text(mainTitle, margin, 60)
    
    // Separator line
    doc.setDrawColor(203, 213, 225) // Light gray
    doc.setLineWidth(0.5)
    doc.line(margin, 65, pageWidth - margin, 65)
    
    // Content styling
    doc.setTextColor(51, 65, 85) // Dark gray for content
    doc.setFontSize(11)
    doc.setFont('helvetica', 'normal')
    
    // Process content with better formatting
    const lines = []
    const paragraphs = textContent.split('\n\n')
    
    let yPosition = 75
    const lineHeight = 5
    
    for (const paragraph of paragraphs) {
      if (!paragraph.trim()) continue
      
      // Check if this is a header (all caps, short, etc.)
      const isHeader = paragraph.length < 50 && paragraph === paragraph.toUpperCase() && !paragraph.includes('.')
      
      if (isHeader) {
        doc.setFont('helvetica', 'bold')
        doc.setFontSize(12)
      } else {
        doc.setFont('helvetica', 'normal')
        doc.setFontSize(11)
      }
      
      const wrappedLines = doc.splitTextToSize(paragraph.trim(), contentWidth)
      
      // Check if we need a new page
      if (yPosition + (wrappedLines.length * lineHeight) > pageHeight - 40) {
        doc.addPage()
        yPosition = margin
      }
      
      // Add paragraph spacing for headers
      if (isHeader && yPosition > 75) {
        yPosition += 3
      }
      
      doc.text(wrappedLines, margin, yPosition)
      yPosition += (wrappedLines.length * lineHeight) + (isHeader ? 3 : 2)
    }
    
    // Professional Footer
    const addFooter = (pageNum, totalPages) => {
      doc.setTextColor(107, 114, 128) // Gray
      doc.setFontSize(8)
      doc.setFont('helvetica', 'normal')
      
      // Footer line
      doc.setDrawColor(229, 231, 235)
      doc.line(margin, pageHeight - 25, pageWidth - margin, pageHeight - 25)
      
      // Page numbers
      doc.text(`Page ${pageNum} of ${totalPages}`, pageWidth - margin, pageHeight - 15, { align: 'right' })
      
      // Confidentiality notice for NDAs
      if (isNDA) {
        doc.text('CONFIDENTIAL - Not for distribution', margin, pageHeight - 15)
      }
      
      // Company info
      doc.text('Generated by Professional Document System', margin, pageHeight - 10)
    }
    
    // Add page numbers to all pages
    const totalPages = doc.internal.getNumberOfPages()
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i)
      addFooter(i, totalPages)
    }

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