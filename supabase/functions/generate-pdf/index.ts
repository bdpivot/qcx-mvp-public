import { serve } from "https://deno.land/std@0.224.0/http/server.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  // Handle CORS preflight requests
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    const { htmlContent, filename = 'document' } = await req.json();
    
    if (!htmlContent) {
      return new Response(
        JSON.stringify({ error: 'HTML content is required' }), 
        { 
          status: 400, 
          headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
        }
      );
    }

    console.log('Starting PDF generation...');
    
    // Dynamic import of jsPDF
    const jsPDF = await import('https://cdn.skypack.dev/jspdf@2.5.1');
    const { jsPDF: PDF } = jsPDF.default || jsPDF;
    
    // Create new PDF document
    const doc = new PDF('portrait', 'pt', 'letter');
    const pageWidth = doc.internal.pageSize.getWidth();
    const pageHeight = doc.internal.pageSize.getHeight();
    const margin = 40;
    const contentWidth = pageWidth - (margin * 2);
    let yPosition = margin;
    const lineHeight = 14;

    // Helper function to add text with word wrapping
    const addWrappedText = (text: string, x: number, y: number, maxWidth: number, fontSize: number = 11) => {
      doc.setFontSize(fontSize);
      const lines = doc.splitTextToSize(text, maxWidth);
      doc.text(lines, x, y);
      return y + (lines.length * lineHeight);
    };

    // Helper function to check if we need a new page
    const checkPageBreak = (requiredSpace: number) => {
      if (yPosition + requiredSpace > pageHeight - margin) {
        doc.addPage();
        yPosition = margin;
      }
    };

    // Parse HTML content to extract text
    const extractTextFromHTML = (html: string) => {
      // Simple HTML parsing - remove HTML tags and extract text
      let text = html
        .replace(/<style[^>]*>.*?<\/style>/gis, '') // Remove style tags
        .replace(/<script[^>]*>.*?<\/script>/gis, '') // Remove script tags
        .replace(/<[^>]*>/g, ' ') // Remove HTML tags
        .replace(/&nbsp;/g, ' ') // Replace &nbsp; with space
        .replace(/&amp;/g, '&') // Replace &amp; with &
        .replace(/&lt;/g, '<') // Replace &lt; with <
        .replace(/&gt;/g, '>') // Replace &gt; with >
        .replace(/&quot;/g, '"') // Replace &quot; with "
        .replace(/&#39;/g, "'") // Replace &#39; with '
        .replace(/\s+/g, ' ') // Replace multiple spaces with single space
        .trim();
      
      return text;
    };

    // Extract title from HTML
    const titleMatch = htmlContent.match(/<title[^>]*>(.*?)<\/title>/i);
    const title = titleMatch ? titleMatch[1] : 'Document';

    // Extract main content
    const textContent = extractTextFromHTML(htmlContent);

    // Check if this is an NDA document
    const isNDA = textContent.toLowerCase().includes('non-disclosure') || 
                  textContent.toLowerCase().includes('confidentiality') ||
                  filename.toLowerCase().includes('nda');

    if (isNDA) {
      // NDA Document formatting
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(18);
      doc.text('NON-DISCLOSURE AGREEMENT', pageWidth / 2, yPosition, { align: 'center' });
      yPosition += 40;

      // Add content with proper formatting
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      
      const paragraphs = textContent.split('\n').filter(p => p.trim().length > 0);
      
      for (const paragraph of paragraphs) {
        if (paragraph.trim().length === 0) continue;
        
        checkPageBreak(50);
        
        // Check if this is a heading (simple heuristic)
        if (paragraph.length < 100 && (
          paragraph.includes('WHEREAS') ||
          paragraph.includes('NOW THEREFORE') ||
          paragraph.includes('Article') ||
          paragraph.includes('Section') ||
          paragraph.match(/^\d+\./)
        )) {
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(12);
        } else {
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(11);
        }
        
        yPosition = addWrappedText(paragraph, margin, yPosition, contentWidth);
        yPosition += lineHeight; // Add space between paragraphs
      }

      // Add signature section
      checkPageBreak(120);
      yPosition += 20;
      
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.text('SIGNATURES', margin, yPosition);
      yPosition += 30;
      
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      
      // Company signature
      doc.text('Company Representative:', margin, yPosition);
      yPosition += 30;
      doc.line(margin, yPosition, margin + 200, yPosition); // Signature line
      yPosition += 15;
      doc.text('Print Name: _________________________', margin, yPosition);
      yPosition += 15;
      doc.text('Title: ______________________________', margin, yPosition);
      yPosition += 15;
      doc.text('Date: ______________________________', margin, yPosition);
      yPosition += 40;
      
      // Client signature
      doc.text('Client Representative:', margin, yPosition);
      yPosition += 30;
      doc.line(margin, yPosition, margin + 200, yPosition); // Signature line
      yPosition += 15;
      doc.text('Print Name: _________________________', margin, yPosition);
      yPosition += 15;
      doc.text('Title: ______________________________', margin, yPosition);
      yPosition += 15;
      doc.text('Date: ______________________________', margin, yPosition);
      
    } else {
      // Generic document formatting
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(16);
      doc.text(title, pageWidth / 2, yPosition, { align: 'center' });
      yPosition += 30;

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(11);
      yPosition = addWrappedText(textContent, margin, yPosition, contentWidth);
    }

    console.log('PDF generated successfully');
    
    // Return PDF
    const pdfOutput = doc.output('arraybuffer');
    
    return new Response(pdfOutput, {
      headers: {
        ...corsHeaders,
        'Content-Type': 'application/pdf',
        'Content-Disposition': `attachment; filename="${filename}.pdf"`,
      },
    });

  } catch (error) {
    console.error('Error generating PDF:', error);
    return new Response(
      JSON.stringify({ error: 'Failed to generate PDF', details: error.message }), 
      { 
        status: 500, 
        headers: { ...corsHeaders, 'Content-Type': 'application/json' } 
      }
    );
  }
});