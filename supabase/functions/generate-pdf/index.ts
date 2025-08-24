import { serve } from "https://deno.land/std@0.208.0/http/server.ts"

// Helper function to render ORDER FORM structure
function renderOrderForm(doc, textContent, yPosition, contentWidth, lineHeight, margin, pageHeight) {
  // ORDER FORM header text - Calibri 10pt equivalent
  doc.setFont('times', 'normal')
  doc.setFontSize(10)
  const headerText = "This Order Form, the Managed Services Terms and Conditions, and any attachments, addendums and/or schedules thereto, are collectively defined as the \"Agreement.\" All capitalized terms used herein and not defined shall have the meaning as ascribed in the Managed Services Terms and Conditions."
  const headerLines = doc.splitTextToSize(headerText, contentWidth)
  doc.text(headerLines, margin, yPosition)
  yPosition += (headerLines.length * lineHeight) + 8
  
  // PRODUCTS AND SERVICES section
  doc.setFont('times', 'bold')
  doc.setFontSize(10) // Changed to 10pt
  doc.text('PRODUCTS AND SERVICES', margin, yPosition)
  yPosition += 8
  
  // Extract and display products/services from content
  const productSection = extractProductsSection(textContent)
  if (productSection) {
    doc.setFont('times', 'normal')
    doc.setFontSize(10)
    const productLines = doc.splitTextToSize(productSection, contentWidth)
    doc.text(productLines, margin, yPosition)
    yPosition += (productLines.length * lineHeight) + 8
  }
  
  // Check if we need a new page
  if (yPosition > pageHeight - 80) {
    doc.addPage()
    yPosition = margin
  }
  
  // TERM section
  doc.setFont('times', 'bold')
  doc.setFontSize(10) // Changed to 10pt
  doc.text('2. TERM', margin, yPosition)
  yPosition += 8
  
  doc.setFont('times', 'normal')
  doc.setFontSize(10)
  
  // Extract contract term from content or default to 3 years
  const extractContractTerm = (content) => {
    // Look for contract term indicators in the content
    if (content.includes('39') || content.includes('Trial Period')) return '39'
    if (content.includes('one (1) year')) return '12'  
    if (content.includes('two (2) year')) return '24'
    if (content.includes('three (3) year')) return '36'
    return '36' // Default to 3 years
  }
  
  const contractTerm = extractContractTerm(textContent)
  
  const getTermLanguage = (term) => {
    switch (term) {
      case '12':
        return "The Term of this Agreement is set forth in the Managed Services Terms and Conditions. This Agreement is effective beginning on the Effective Date as set forth above and shall continue in effect, unless sooner terminated under Section 2.2 of Managed Services Terms and Conditions, for an initial period of one (1) year from the Commencement Date (the 'Initial Term'). Upon expiration of the Initial Term, this Agreement shall automatically renew for additional successive one (1) year terms (each a 'Renewal Term') from the expiration date of the Initial Term or the prior Renewal Term on the terms and conditions set forth in this Agreement unless either Party notifies the other in writing in accordance with Section 14.5 of the Managed Services Terms and Conditions not less than thirty (30) calendar days prior to the expiration of the Initial Term or any Renewal Term of its intent to terminate this Agreement upon the expiration of the Term or any Renewal Term."
      case '24':
        return "The Term of this Agreement is set forth in the Managed Services Terms and Conditions. This Agreement is effective beginning on the Effective Date as set forth above and shall continue in effect, unless sooner terminated under Section 2.2 of Managed Services Terms and Conditions, for an initial period of two (2) years from the Commencement Date (the 'Initial Term'). Upon expiration of the Initial Term, this Agreement shall automatically renew for additional successive two (2) year terms (each a 'Renewal Term') from the expiration date of the Initial Term or the prior Renewal Term on the terms and conditions set forth in this Agreement unless either Party notifies the other in writing in accordance with Section 14.5 of the Managed Services Terms and Conditions not less than thirty (30) calendar days prior to the expiration of the Initial Term or any Renewal Term of its intent to terminate this Agreement upon the expiration of the Term or any Renewal Term."
      case '36':
        return "The Term of this Agreement is set forth in the Managed Services Terms and Conditions. This Agreement is effective beginning on the Effective Date as set forth above and shall continue in effect, unless sooner terminated under Section 2.2 of Managed Services Terms and Conditions, for an initial period of three (3) years from the Commencement Date (the 'Initial Term'). Upon expiration of the Initial Term, this Agreement shall automatically renew for additional successive three (3) year terms (each a 'Renewal Term') from the expiration date of the Initial Term or the prior Renewal Term on the terms and conditions set forth in this Agreement unless either Party notifies the other in writing in accordance with Section 14.5 of the Managed Services Terms and Conditions not less than thirty (30) calendar days prior to the expiration of the Initial Term or any Renewal Term of its intent to terminate this Agreement upon the expiration of the Term or any Renewal Term."
      case '39':
        return "A Trial Period will exist for the first 90 days of this Agreement. The \"Trial Period\" shall mean the initial ninety (90) day period commencing on the Commencement Date. Either party may terminate this Agreement at the end of the Trial Period by providing not less than thirty (30) days' prior written notice to the other party. Unless so terminated, upon expiration of the Trial Period, this Order Form shall automatically renew for an initial three (3) year term (the \"Initial Term\"). Upon expiration of the Initial Term, this Order Form shall automatically renew for successive three (3) year renewal terms (each, a \"Renewal Term\"), unless either party provides written notice of non-renewal at least thirty (30) days prior to the expiration of the then-current term. The Trial Period, Initial Term, and any Renewal Terms are collectively referred to as the \"Term.\" For the avoidance of doubt, the defined Term in this Order Form shall supersede and replace the term and renewal provisions set forth in Section 2.1 of the Managed Services Terms and Conditions, but the remainder of Section 2 (including Sections 2.2 through 2.4) shall remain in effect."
      default:
        return "The Term of this Agreement is set forth in the Managed Services Terms and Conditions. This Agreement is effective beginning on the Effective Date as set forth above and shall continue in effect, unless sooner terminated under Section 2.2 of Managed Services Terms and Conditions, for an initial period of three (3) years from the Commencement Date (the 'Initial Term'). Upon expiration of the Initial Term, this Agreement shall automatically renew for additional successive three (3) year terms (each a 'Renewal Term') from the expiration date of the Initial Term or the prior Renewal Term on the terms and conditions set forth in this Agreement unless either Party notifies the other in writing in accordance with Section 14.5 of the Managed Services Terms and Conditions not less than thirty (30) calendar days prior to the expiration of the Initial Term or any Renewal Term of its intent to terminate this Agreement upon the expiration of the Term or any Renewal Term."
    }
  }
  
  const termText = getTermLanguage(contractTerm)
  const termLines = doc.splitTextToSize(termText, contentWidth)
  doc.text(termLines, margin, yPosition)
  yPosition += (termLines.length * lineHeight) + 8
  
  // Check if we need a new page
  if (yPosition > pageHeight - 80) {
    doc.addPage()
    yPosition = margin
  }
  
  // CLIENT INFORMATION section
  doc.setFont('times', 'bold')
  doc.setFontSize(10) // Changed to 10pt
  doc.text('3. CLIENT INFORMATION', margin, yPosition)
  yPosition += 8
  
  doc.setFont('times', 'normal')
  doc.setFontSize(10)
  const clientInfo = extractClientInfo(textContent)
  const clientText = `Cooperative Systems shall send all notices under the Agreement to Client at: ${clientInfo.address}\n\nCooperative Systems shall send all invoices under the Agreement to Client at: ${clientInfo.billing}`
  const clientLines = doc.splitTextToSize(clientText, contentWidth)
  doc.text(clientLines, margin, yPosition)
  yPosition += (clientLines.length * lineHeight) + 8
  
  // ADDITIONAL TERMS section
  if (yPosition > pageHeight - 120) {
    doc.addPage()
    yPosition = margin
  }
  
  doc.setFont('times', 'bold')
  doc.setFontSize(10) // Changed to 10pt
  doc.text('4. ADDITIONAL TERMS AND CONDITIONS', margin, yPosition)
  yPosition += 8
  
  doc.setFont('times', 'normal')
  doc.setFontSize(10)
  
  // Section (a)
  const sectionA = "(a) To the extent Client has purchased Cooperative Systems' hosting platform and services \"Managed Windows Virtual Private Server,\" Client agrees that:\n(i) The provision of Managed Windows Virtual Private Server is subject to and contingent upon on Client's compliance with Cooperative Systems' Acceptable Use Policy (accessible at: https://coopsys.com/aup). [ESIG INITIAL HERE]\n(ii) Managed Windows Virtual Private Server will be provided pursuant to Cooperative Systems' Datacenter Hosting Service Level Agreement (accessible at: https://coopsys.com/datacenter-sla). [ESIG INITIAL HERE]"
  const sectionALines = doc.splitTextToSize(sectionA, contentWidth)
  doc.text(sectionALines, margin, yPosition)
  yPosition += (sectionALines.length * lineHeight) + 6
  
  // Section (b) and continuing sections...
  const remainingSections = "(b) Cooperative Systems will provide Support for the Services as set forth in the Managed Services Terms and Conditions and in accordance with the fees and procedure described in the Support Response Guidelines (accessible at: https://coopsys.com/support-response-guidelines), which is hereby incorporated into this Agreement by reference. [ESIG INITIAL HERE]\n\n(d) Client shall make regular payments of Service Fees and other amounts due to Cooperative Systems under this Agreement by automatic debit entries to Client's bank account. Client hereby authorizes Cooperative Systems to initiate such automatic debit entries in accordance with the terms of this Agreement and instructions listed and attached hereto as \"Attachment 1.\"\n\n(e) By executing this Order Form, Client and Cooperative Systems each agree to, and confirm their intent to be bound by the terms of the Agreement, the Managed Services Terms and Conditions, the Acceptable Use Policy (if applicable, as described above), the Service Level Agreement (if applicable, as described above), and the Support Response Guidelines. In the event of a conflict between the terms of this Order Form and the Managed Services Terms and Conditions, this Order Form shall govern."
  
  if (yPosition > pageHeight - 80) {
    doc.addPage()
    yPosition = margin
  }
  
  const remainingLines = doc.splitTextToSize(remainingSections, contentWidth)
  doc.text(remainingLines, margin, yPosition)
  yPosition += (remainingLines.length * lineHeight) + 10
  
  // Signature section
  if (yPosition > pageHeight - 60) {
    doc.addPage()
    yPosition = margin
  }
  
  doc.setFont('times', 'bold')
  doc.setFontSize(10)
  doc.text('COOPERATIVE SYSTEMS MANAGED SERVICES AGREEMENT PAGE 2', margin, yPosition)
  yPosition += 10
  
  // Signature blocks
  doc.setFont('times', 'normal')
  doc.setFontSize(10)
  
  // Cooperative Systems signature
  doc.text('Cooperative Systems, LLC', margin, yPosition)
  yPosition += 8
  doc.text('Authorized Signature: [ESIG FULL SIGNATURE HERE]', margin, yPosition)
  yPosition += 6
  doc.text('Printed Name: _________________________________', margin, yPosition)
  yPosition += 6
  doc.text('Title: _______________________________________', margin, yPosition)
  yPosition += 6
  doc.text('Date: [AUTO]', margin, yPosition)
  yPosition += 15
  
  // Client signature
  doc.text('Authorized Signature: [ESIG FULL SIGNATURE HERE]', margin, yPosition)
  yPosition += 6
  doc.text('Printed Name: [ESIG TYPE NAME]', margin, yPosition)
  yPosition += 6
  doc.text('Title: [ESIG TYPE TITLE]', margin, yPosition)
  yPosition += 6
  doc.text('Date: [AUTO]', margin, yPosition)
  
  return yPosition
}

// Helper function to extract products section from content
function extractProductsSection(textContent) {
  console.log('Extracting products from content:', textContent.substring(0, 500))
  
  // For Order Forms, try to extract structured product data
  try {
    // Look for JSON-like data in the content or structured table data
    const lines = textContent.split('\n')
    let inProductsSection = false
    let productsText = []
    
    // Add standard header
    productsText.push('Pursuant to and in accordance with the terms of the Agreement, Client agrees to purchase, and Cooperative Systems agrees to provide, the Deliverables listed below:\n')
    
    // Check if this is an Order Form with table structure
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim()
      
      if (line.includes('Product/Service') || line.includes('Service Description') || line.includes('Description')) {
        // Found structured table - extract table data
        inProductsSection = true
        console.log('Found products table at line:', i, line)
        
        // Skip header row and look for data rows
        for (let j = i + 1; j < lines.length && j < i + 30; j++) {
          const dataLine = lines[j].trim()
          if (dataLine.includes('TERM') || dataLine.includes('Total Project Value') || dataLine.includes('Total:')) {
            break
          }
          if (dataLine && 
              !dataLine.includes('Product/Service') && 
              !dataLine.includes('Quantity') && 
              !dataLine.includes('Unit') && 
              !dataLine.includes('Price') &&
              !dataLine.includes('Description') &&
              dataLine.length > 3) {
            // Clean up the line and add it as a product entry
            const cleanLine = dataLine
              .replace(/^\$[\d,]+\.?\d*/, '') // Remove price at start
              .replace(/\$[\d,]+\.?\d*$/, '') // Remove price at end
              .replace(/\s+\d+\s*$/, '') // Remove quantity at end
              .replace(/^\d+\s+/, '') // Remove quantity at start
              .trim()
            
            if (cleanLine && cleanLine.length > 5 && !cleanLine.match(/^[\d\s\$,\.]+$/)) {
              productsText.push(`• ${cleanLine}`)
              console.log('Added product:', cleanLine)
            }
          }
        }
        break
      } else if ((line.includes('Product') || line.includes('Service')) && !line.includes('PRODUCTS AND SERVICES')) {
        inProductsSection = true
        const cleanLine = line.replace(/^\$[\d,]+\.?\d*/, '').replace(/\$[\d,]+\.?\d*$/, '').trim()
        if (cleanLine && cleanLine.length > 5) {
          productsText.push(`• ${cleanLine}`)
          console.log('Added product from line:', cleanLine)
        }
      } else if (inProductsSection && (line.includes('TERM') || line.includes('Total'))) {
        break
      } else if (inProductsSection && line.length > 5) {
        const cleanLine = line
          .replace(/^\$[\d,]+\.?\d*/, '') // Remove price at start
          .replace(/\$[\d,]+\.?\d*$/, '') // Remove price at end
          .replace(/\s+\d+\s*$/, '') // Remove quantity at end
          .replace(/^\d+\s+/, '') // Remove quantity at start
          .trim()
        
        if (cleanLine && 
            cleanLine.length > 5 && 
            !cleanLine.match(/^[\d\s\$,\.]+$/) &&
            !cleanLine.includes('table') && 
            !cleanLine.includes('thead') && 
            !cleanLine.includes('tbody')) {
          productsText.push(`• ${cleanLine}`)
          console.log('Added product from section:', cleanLine)
        }
      }
    }
    
    const result = productsText.length > 1 ? productsText.join('\n') : "Products and services will be listed here based on the quote details."
    console.log('Final products section:', result)
    return result
    
  } catch (error) {
    console.error('Error extracting products:', error)
    return "Products and services will be listed here based on the quote details."
  }
}

// Helper function to extract client information
function extractClientInfo(textContent) {
  // Extract client info from content, with defaults
  const lines = textContent.split('\n')
  let clientName = ''
  let clientEmail = ''
  let companyName = ''
  
  for (const line of lines) {
    if (line.includes('@')) clientEmail = line.trim()
    if (line.includes('Company:') || line.includes('Client:')) {
      companyName = line.replace('Company:', '').replace('Client:', '').trim()
    }
  }
  
  const defaultAddress = `${companyName || 'Client Company'}\n[Client Address]\n[City, State ZIP]`
  const billingAddress = `${companyName || 'Client Company'}\nAttn: Accounts Payable\n[Billing Address]\n[City, State ZIP]`
  
  return {
    address: defaultAddress,
    billing: billingAddress
  }
}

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
    
    // Create Supabase client for database access
    const { createClient } = await import('https://esm.sh/@supabase/supabase-js@2.52.0')
    const supabaseClient = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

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
    
    // Fetch company settings for graphics and company info
    let companySettings = null;
    try {
      const { data: settings, error } = await supabaseClient
        .from('company_settings')
        .select('*')
        .single();
      
      if (!error) {
        companySettings = settings;
      }
    } catch (error) {
      console.log('Could not fetch company settings:', error);
    }
    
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
    const isOrderForm = htmlContent.includes('ORDER FORM') || htmlContent.includes('PRODUCTS AND SERVICES')
    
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
      // Fix encoding issues - comprehensive cleanup
      .replace(/ï¿½/g, '')
      .replace(/â€™/g, "'")
      .replace(/â€œ/g, '"')
      .replace(/â€/g, '"')
      .replace(/â€¢/g, '•')
      .replace(/â€"/g, '–')
      .replace(/â€"/g, '—')
      .replace(/Â/g, '')
      .replace(/â„¢/g, '™')
      .replace(/Â®/g, '®')
      .replace(/Â©/g, '©')
      // Remove any remaining control characters or encoding artifacts
      .replace(/[\u0000-\u001F\u007F-\u009F]/g, '')
      .replace(/\uFFFD/g, '')
      .replace(/\n\s*\n/g, '\n\n')    // Clean up multiple line breaks
      .trim()

    // Page dimensions and margins
    const pageWidth = 210  // A4 width in mm
    const pageHeight = 297 // A4 height in mm
    const margin = 20
    const contentWidth = pageWidth - (margin * 2)
    
    // Professional Header with Logo Area
    let yPosition = 10
    
    // Add company graphic if available
    if (companySettings?.order_form_graphic_url) {
      try {
        // Fetch the image
        const imageResponse = await fetch(companySettings.order_form_graphic_url);
        if (imageResponse.ok) {
          const imageBlob = await imageResponse.blob();
          const imageArrayBuffer = await imageBlob.arrayBuffer();
          const imageBase64 = btoa(String.fromCharCode(...new Uint8Array(imageArrayBuffer)));
          
          // Determine image format
          const mimeType = imageBlob.type;
          let format = 'JPEG';
          if (mimeType.includes('png')) format = 'PNG';
          else if (mimeType.includes('gif')) format = 'GIF';
          
          // Add image to PDF (max width 80mm, proportional height)
          const imgWidth = Math.min(80, contentWidth * 0.5);
          const imgHeight = 30; // Fixed height for header
          
          doc.addImage(
            `data:${mimeType};base64,${imageBase64}`,
            format,
            margin,
            yPosition,
            imgWidth,
            imgHeight
          );
          
          yPosition += imgHeight + 5;
        } else {
          // Fallback header with light gray background
          doc.setFillColor(248, 250, 252) // Light gray background
          doc.rect(0, 0, pageWidth, 40, 'F')
          
          doc.setFillColor(248, 250, 252) // Light background
          doc.rect(margin, 10, 60, 20, 'F')
          doc.setTextColor(59, 130, 246) // Blue text
          doc.setFontSize(12)
          doc.setFont('times', 'bold')
          doc.text(companySettings?.company_name || 'COOPERATIVE SYSTEMS', margin + 2, 22)
          yPosition = 40
        }
      } catch (error) {
        console.error('Error adding image to PDF:', error);
        // Fallback header
        doc.setFillColor(248, 250, 252) // Light gray background
        doc.rect(0, 0, pageWidth, 40, 'F')
        
        doc.setFillColor(248, 250, 252) // Light background
        doc.rect(margin, 10, 60, 20, 'F')
        doc.setTextColor(59, 130, 246) // Blue text
        doc.setFontSize(12)
        doc.setFont('times', 'bold')
        doc.text(companySettings?.company_name || 'COOPERATIVE SYSTEMS', margin + 2, 22)
        yPosition = 40
      }
    } else {
      // No graphic available, use standard header
      doc.setFillColor(248, 250, 252) // Light gray background
      doc.rect(0, 0, pageWidth, 40, 'F')
      
      doc.setFillColor(248, 250, 252) // Light background
      doc.rect(margin, 10, 60, 20, 'F')
      doc.setTextColor(59, 130, 246) // Blue text
      doc.setFontSize(12)
      doc.setFont('times', 'bold')
      doc.text(companySettings?.company_name || 'COOPERATIVE SYSTEMS', margin + 2, 22)
      yPosition = 40
    }
    
    // Company header (right side) - Calibri 10pt equivalent
    doc.setTextColor(71, 85, 105) // Slate gray
    doc.setFontSize(10) // Changed to 10pt for consistency
    doc.setFont('times', 'bold')
    const companyName = isOrderForm ? companySettings?.company_name || 'COOPERATIVE SYSTEMS' : isNDA ? 'CONFIDENTIAL DOCUMENT' : isQuote ? 'PRICE QUOTATION' : 'BUSINESS DOCUMENT'
    doc.text(companyName, pageWidth - margin, 20, { align: 'right' })
    
    doc.setFontSize(10)
    doc.setFont('times', 'normal')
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
    if (isOrderForm) {
      mainTitle = 'ORDER FORM'
    } else if (isNDA) {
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
    
    // Process content with enhanced formatting for ORDER FORM
    let yPosition = 75
    const lineHeight = 5
    
    if (isOrderForm) {
      // Special handling for ORDER FORM structure
      yPosition = renderOrderForm(doc, textContent, yPosition, contentWidth, lineHeight, margin, pageHeight)
    } else {
      // Standard document processing
      const paragraphs = textContent.split('\n\n')
      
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