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
    const { quote, companySettings, adminConfig, type = 'quote' } = await req.json()
    
    if (!quote) {
      return new Response(
        JSON.stringify({ error: 'Quote data is required' }), 
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      )
    }

    console.log('Generating quote PDF...')
    
    // Dynamic import of jsPDF
    const jsPDF = await import('https://cdn.skypack.dev/jspdf@2.5.1')
    const { jsPDF: PDF } = jsPDF.default || jsPDF
    
    // Create new PDF document
    const doc = new PDF('portrait', 'pt', 'letter')
    const pageWidth = doc.internal.pageSize.getWidth()
    const pageHeight = doc.internal.pageSize.getHeight()
    const margin = 40
    const contentWidth = pageWidth - (margin * 2)
    let yPosition = margin
    const lineHeight = 14

    // Helper function to add text with word wrapping
    const addWrappedText = (text: string, x: number, y: number, maxWidth: number, fontSize: number = 10) => {
      doc.setFontSize(fontSize)
      const lines = doc.splitTextToSize(text, maxWidth)
      doc.text(lines, x, y)
      return y + (lines.length * lineHeight)
    }

    // Helper function to check if we need a new page
    const checkPageBreak = (requiredSpace: number) => {
      if (yPosition + requiredSpace > pageHeight - margin) {
        doc.addPage()
        yPosition = margin
      }
    }

    // Company Logo and Header
    if (companySettings?.company_logo_url) {
      try {
        // Note: In a real implementation, you'd need to fetch and embed the logo
        console.log('Logo URL found:', companySettings.company_logo_url)
      } catch (error) {
        console.log('Could not load logo:', error)
      }
    }

    // Title
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(24)
    doc.text('Service Quote', pageWidth / 2, yPosition, { align: 'center' })
    yPosition += 30

    // Company name
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(12)
    doc.text(`Prepared by ${companySettings?.company_name || 'IT Services Company'}`, pageWidth / 2, yPosition, { align: 'center' })
    yPosition += 20

    // Quote date
    doc.setFontSize(10)
    doc.text(`Quote Date: ${new Date().toLocaleDateString()}`, pageWidth / 2, yPosition, { align: 'center' })
    yPosition += 30

    // Customer Information Section
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.text('Bill To:', margin, yPosition)
    yPosition += 20

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.text(quote.customerName || 'Customer Name', margin, yPosition)
    yPosition += 15
    doc.text(quote.customerEmail || 'customer@email.com', margin, yPosition)
    yPosition += 25

    // Quote Details
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.text('Quote Details:', margin, yPosition)
    yPosition += 20

    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.text(`Quote #: ${quote.id}`, margin, yPosition)
    yPosition += 15
    doc.text(`Contract Term: ${quote.contractTerm || 36} months`, margin, yPosition)
    yPosition += 15
    doc.text(`Status: ${quote.status}`, margin, yPosition)
    yPosition += 30

    // Trial Period Notice (if applicable)
    const hasTrialPeriod = quote.contractTerm === 39 && quote.trialMonthlyAmount && quote.trialMonthlyAmount > 0
    if (hasTrialPeriod) {
      checkPageBreak(60)
      doc.setFillColor(240, 248, 255) // Light blue background
      doc.rect(margin, yPosition - 10, contentWidth, 50, 'F')
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(11)
      doc.text('90-Day Trial Period', margin + 10, yPosition + 5)
      yPosition += 20
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)
      const trialText = `This 39-month contract includes a 90-day trial period at $${quote.trialMonthlyAmount}/month, followed by the standard monthly rates shown below.`
      yPosition = addWrappedText(trialText, margin + 10, yPosition, contentWidth - 20, 9)
      yPosition += 20
    }

    // Filter items
    const microsoftItems = quote.items?.filter((item: any) => 
      item.category?.toLowerCase().includes('microsoft') || 
      item.category?.toLowerCase().includes('licensing') ||
      item.microsoftName
    ) || []

    const mspItems = quote.items?.filter((item: any) => 
      !microsoftItems.find((msItem: any) => msItem.id === item.id)
    ) || []

    // MSP Services Table
    if (mspItems.length > 0) {
      checkPageBreak(100)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(12)
      doc.text('Managed Services & Products', margin, yPosition)
      yPosition += 25

      // Table headers
      const tableY = yPosition
      const colWidths = [contentWidth * 0.5, contentWidth * 0.15, contentWidth * 0.175, contentWidth * 0.175]
      const colX = [margin, margin + colWidths[0], margin + colWidths[0] + colWidths[1], margin + colWidths[0] + colWidths[1] + colWidths[2]]

      // Header background
      doc.setFillColor(245, 245, 245)
      doc.rect(margin, tableY - 5, contentWidth, 25, 'F')
      
      // Header borders
      doc.setDrawColor(0, 0, 0)
      doc.rect(margin, tableY - 5, contentWidth, 25)
      
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10)
      doc.text('Service/Product', colX[0] + 5, tableY + 10)
      doc.text('Qty', colX[1] + 5, tableY + 10)
      doc.text('Unit Price', colX[2] + 5, tableY + 10)
      doc.text('Total', colX[3] + 5, tableY + 10)
      
      yPosition = tableY + 25

      // Table rows
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)
      
      mspItems.forEach((item: any, index: number) => {
        checkPageBreak(30)
        
        const rowY = yPosition
        const rowHeight = 25
        
        // Alternating row colors
        if (index % 2 === 1) {
          doc.setFillColor(248, 248, 248)
          doc.rect(margin, rowY, contentWidth, rowHeight, 'F')
        }
        
        // Row borders
        doc.setDrawColor(0, 0, 0)
        doc.rect(margin, rowY, contentWidth, rowHeight)
        
        // Cell content
        const productText = item.productName || 'Unknown Product'
        doc.text(productText, colX[0] + 5, rowY + 15)
        doc.text(item.quantity?.toString() || '1', colX[1] + 5, rowY + 15)
        doc.text(`$${(item.unitPrice || 0).toFixed(2)}`, colX[2] + 5, rowY + 15)
        doc.text(`$${(item.total || 0).toFixed(2)}`, colX[3] + 5, rowY + 15)
        
        yPosition += rowHeight
      })
      
      yPosition += 20
    }

    // Microsoft Products Table
    if (microsoftItems.length > 0 && type !== 'order') {
      checkPageBreak(100)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(12)
      doc.text('Microsoft Products & Licensing', margin, yPosition)
      yPosition += 25

      // Table headers (same structure as MSP table)
      const tableY = yPosition
      const colWidths = [contentWidth * 0.5, contentWidth * 0.15, contentWidth * 0.175, contentWidth * 0.175]
      const colX = [margin, margin + colWidths[0], margin + colWidths[0] + colWidths[1], margin + colWidths[0] + colWidths[1] + colWidths[2]]

      // Header background and borders
      doc.setFillColor(245, 245, 245)
      doc.rect(margin, tableY - 5, contentWidth, 25, 'F')
      doc.setDrawColor(0, 0, 0)
      doc.rect(margin, tableY - 5, contentWidth, 25)
      
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(10)
      doc.text('Product', colX[0] + 5, tableY + 10)
      doc.text('Qty', colX[1] + 5, tableY + 10)
      doc.text('Unit Price', colX[2] + 5, tableY + 10)
      doc.text('Total', colX[3] + 5, tableY + 10)
      
      yPosition = tableY + 25

      // Table rows
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(9)
      
      microsoftItems.forEach((item: any, index: number) => {
        checkPageBreak(30)
        
        const rowY = yPosition
        const rowHeight = 25
        
        if (index % 2 === 1) {
          doc.setFillColor(248, 248, 248)
          doc.rect(margin, rowY, contentWidth, rowHeight, 'F')
        }
        
        doc.setDrawColor(0, 0, 0)
        doc.rect(margin, rowY, contentWidth, rowHeight)
        
        const productText = item.productName || 'Unknown Product'
        doc.text(productText, colX[0] + 5, rowY + 15)
        doc.text(item.quantity?.toString() || '1', colX[1] + 5, rowY + 15)
        doc.text(`$${(item.unitPrice || 0).toFixed(2)}`, colX[2] + 5, rowY + 15)
        doc.text(`$${(item.total || 0).toFixed(2)}`, colX[3] + 5, rowY + 15)
        
        yPosition += rowHeight
      })
      
      yPosition += 20
    }

    // Totals Section
    checkPageBreak(150)
    const totalsX = pageWidth - margin - 200
    
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    
    // Subtotal before discount
    const subtotalBeforeDiscount = quote.items?.reduce((sum: number, item: any) => sum + (item.total || 0), 0) || 0
    doc.text('Subtotal (before discount):', totalsX, yPosition)
    doc.text(`$${subtotalBeforeDiscount.toFixed(2)}`, totalsX + 150, yPosition)
    yPosition += 15

    // Bottom line discount
    if (quote.bottomLineDiscount && quote.bottomLineDiscount > 0) {
      const discountAmount = quote.items
        ?.filter((item: any) => 
          item.category?.toLowerCase().includes('managed') || 
          item.category?.toLowerCase().includes('security') ||
          item.category?.toLowerCase().includes('backup') ||
          item.productName?.toLowerCase().includes('complete care') ||
          item.productName?.toLowerCase().includes('noah')
        )
        .reduce((sum: number, item: any) => sum + ((item.total || 0) * (quote.bottomLineDiscount || 0) / 100), 0) || 0
      
      doc.text(`Bottom Line Discount (${quote.bottomLineDiscount}%):`, totalsX, yPosition)
      doc.text(`-$${discountAmount.toFixed(2)}`, totalsX + 150, yPosition)
      yPosition += 15
    }

    // Subtotal after discount
    doc.text('Subtotal (after discount):', totalsX, yPosition)
    doc.text(`$${(quote.subtotal || 0).toFixed(2)}`, totalsX + 150, yPosition)
    yPosition += 15

    // Tax
    const taxRate = adminConfig?.taxRate || 0
    doc.text(`Tax (${taxRate}%):`, totalsX, yPosition)
    doc.text(`$${(quote.tax || 0).toFixed(2)}`, totalsX + 150, yPosition)
    yPosition += 20

    // Total line
    doc.setDrawColor(0, 0, 0)
    doc.line(totalsX, yPosition - 5, totalsX + 180, yPosition - 5)
    
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(12)
    doc.text('Total:', totalsX, yPosition)
    doc.text(`$${(quote.total || 0).toFixed(2)}`, totalsX + 150, yPosition)
    yPosition += 30

    // Trial period reminder
    if (hasTrialPeriod) {
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(9)
      doc.text(`Trial Period: $${quote.trialMonthlyAmount}/month for 90 days`, totalsX, yPosition)
      yPosition += 20
    }

    // Notes
    if (quote.notes) {
      checkPageBreak(80)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(12)
      doc.text('Additional Notes', margin, yPosition)
      yPosition += 20
      
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(10)
      yPosition = addWrappedText(quote.notes, margin, yPosition, contentWidth)
      yPosition += 20
    }

    // Footer
    checkPageBreak(60)
    doc.setDrawColor(0, 0, 0)
    doc.line(margin, yPosition, pageWidth - margin, yPosition)
    yPosition += 15
    
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.text('Thank you for considering our services. This quote is valid for 30 days.', pageWidth / 2, yPosition, { align: 'center' })
    yPosition += 12
    
    const contactInfo = `Contact us at ${companySettings?.general_email || 'info@company.com'} or ${companySettings?.phone_number || '(555) 123-4567'} for questions.`
    doc.text(contactInfo, pageWidth / 2, yPosition, { align: 'center' })
    
    if (companySettings?.website_url) {
      yPosition += 12
      doc.text(companySettings.website_url, pageWidth / 2, yPosition, { align: 'center' })
    }

    console.log('PDF generated successfully')
    
    // Return PDF
    const pdfOutput = doc.output('arraybuffer')
    
    return new Response(pdfOutput, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="quote-${quote.id || 'unknown'}.pdf"`,
      },
    })

  } catch (error) {
    console.error('Error generating PDF:', error)
    return new Response(
      JSON.stringify({ error: 'Failed to generate PDF', details: error.message }), 
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    )
  }
})