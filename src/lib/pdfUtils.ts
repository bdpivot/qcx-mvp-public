/**
 * Simple PDF generation utilities
 * Provides clean, reliable document generation without external dependencies
 */

interface CompanyLogo {
  url?: string;
  alt?: string;
}

/**
 * Download HTML content as a file that can be printed or saved as PDF
 */
export function downloadHTMLDocument(
  htmlContent: string,
  filename: string,
  options: { openPrintDialog?: boolean } = {}
): void {
  try {
    // Create a clean HTML document with print styles
    const fullDocument = createPrintableDocument(htmlContent, filename);
    
    if (options.openPrintDialog) {
      // Open in new window for printing
      const printWindow = window.open('', '_blank');
      if (!printWindow) {
        // Fallback to direct download if popup blocked
        downloadFile(fullDocument, `${filename}.html`);
        return;
      }
      
      printWindow.document.write(fullDocument);
      printWindow.document.close();
      
      printWindow.onload = () => {
        printWindow.focus();
        setTimeout(() => {
          printWindow.print();
        }, 500);
      };
    } else {
      // Direct download
      downloadFile(fullDocument, `${filename}.html`);
    }
  } catch (error) {
    console.error('Document generation failed:', error);
    // Simple fallback
    downloadFile(htmlContent, `${filename}.html`);
  }
}

/**
 * Create a complete HTML document with print styles
 */
function createPrintableDocument(content: string, title: string): string {
  return `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>${title}</title>
  <style>
    @media print {
      body { margin: 0; }
      @page { margin: 0.5in; }
    }
    body { 
      font-family: Arial, sans-serif; 
      margin: 20px; 
      line-height: 1.6; 
      font-size: 12px; 
      color: #000;
      background: white;
    }
    .header { margin-bottom: 20px; }
    .intro-text { margin-bottom: 20px; }
    .customer-info { margin: 20px 0; }
    table { 
      width: 100%; 
      border-collapse: collapse; 
      margin: 20px 0; 
    }
    th, td { 
      border: 1px solid #333; 
      padding: 8px; 
      text-align: left; 
    }
    th { 
      background-color: #f5f5f5; 
      font-weight: bold; 
    }
    .total-section { margin: 20px 0; text-align: right; }
    .notes { margin: 20px 0; }
    .legal-section { margin: 20px 0; }
    .signature-section { 
      margin: 30px 0; 
      page-break-inside: avoid; 
    }
    .signature-box { 
      border-bottom: 2px solid #333; 
      height: 50px; 
      margin: 10px 0; 
      position: relative; 
      width: 300px; 
      display: inline-block; 
    }
    .signature-label { 
      position: absolute; 
      bottom: -20px; 
      font-size: 10px; 
    }
    .flex-signature { 
      display: flex; 
      justify-content: space-between; 
      align-items: end; 
      margin: 20px 0; 
    }
    .section-header { 
      font-weight: bold; 
      margin: 20px 0 10px 0; 
    }
    .initial-placeholder { 
      background-color: #f0f0f0; 
      padding: 2px 4px; 
      border: 1px solid #ccc; 
      font-size: 10px; 
    }
    p { margin: 10px 0; }
    .address-section { margin: 10px 0; }
    .company-logo { 
      max-width: 200px; 
      max-height: 100px; 
      margin-bottom: 20px; 
    }
  </style>
</head>
<body>
  ${content}
</body>
</html>`;
}

/**
 * Download a file using data URL
 */
function downloadFile(content: string, filename: string): void {
  const blob = new Blob([content], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  // Clean up
  setTimeout(() => URL.revokeObjectURL(url), 100);
}

/**
 * Fetch company logo for documents
 */
export async function getCompanyLogo(): Promise<CompanyLogo> {
  try {
    // This would be implemented based on your company settings
    // For now, return empty object
    return {};
  } catch (error) {
    console.error('Failed to fetch company logo:', error);
    return {};
  }
}

/**
 * Escape HTML to prevent XSS
 */
export function escapeHtml(text: string): string {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
}

/**
 * Format currency values
 */
export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD'
  }).format(amount);
}

/**
 * Format numbers with proper validation
 */
export function formatNumber(value: number): string {
  return Math.max(0, Math.floor(value)).toString();
}

/**
 * Validate numeric input
 */
export function validateNumericInput(value: any, defaultValue: number = 0): number {
  const parsed = parseFloat(value);
  return isNaN(parsed) ? defaultValue : Math.max(0, parsed);
}

/**
 * Generate HTML content for quotes
 */
/**
 * Generate PDF from HTML using client-side libraries (primary method)
 * Falls back to server-side if client-side fails
 */
export async function generatePDFFromHTML(htmlContent: string, options: any = {}): Promise<string> {
  // Import client-side PDF generator
  const { generatePDFFromHTML: clientGeneratePDF } = await import('./clientPdfGenerator');
  
  try {
    // Try client-side PDF generation first
    const result = await clientGeneratePDF(htmlContent, 'document', options);
    
    if (result.success && result.pdfBlob) {
      // Convert blob to base64 for compatibility with existing code
      const base64 = await blobToBase64(result.pdfBlob);
      return base64.split(',')[1]; // Remove data:application/pdf;base64, prefix
    }
    
    throw new Error(result.error || 'Client-side PDF generation failed');
  } catch (clientError) {
    console.warn('Client-side PDF generation failed, attempting server-side fallback:', clientError);
    
    try {
      // Fallback to server-side generation
      const supabaseUrl = 'https://xckbpzgkkbjoutgvtpjr.supabase.co';
      const response = await fetch(`${supabaseUrl}/functions/v1/generate-pdf-from-html`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inhja2Jwemdra2Jqb3V0Z3Z0cGpyIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTI2OTMwNzEsImV4cCI6MjA2ODI2OTA3MX0.SwcbshHgrFYulWOWA923DC1fyYX_gUiPrMintYW15Ac`
        },
        body: JSON.stringify({
          html: htmlContent,
          options
        })
      });

      const result = await response.json();
      
      if (!response.ok || !result.success) {
        throw new Error(result.error || 'Server-side PDF generation failed');
      }

      return result.pdf; // Base64 encoded PDF
    } catch (serverError) {
      console.error('Both client-side and server-side PDF generation failed:', serverError);
      throw new Error('PDF generation is currently unavailable. Please try HTML download instead.');
    }
  }
}

/**
 * Convert blob to base64
 */
function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result as string);
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Download PDF document using client-side generation
 */
export async function downloadPDFDocument(
  htmlContent: string,
  filename: string
): Promise<void> {
  // Import client-side PDF generator
  const { generatePDFFromHTML: clientGeneratePDF, downloadPDFBlob, downloadHTMLFallback } = await import('./clientPdfGenerator');
  
  try {
    // Try client-side PDF generation first
    const result = await clientGeneratePDF(htmlContent, filename);
    
    if (result.success && result.pdfBlob) {
      downloadPDFBlob(result.pdfBlob, filename);
      return;
    }
    
    throw new Error(result.error || 'Client-side PDF generation failed');
  } catch (clientError) {
    console.warn('Client-side PDF generation failed, trying server-side fallback:', clientError);
    
    try {
      // Try server-side generation as fallback
      const base64Pdf = await generatePDFFromHTML(htmlContent);
      
      // Convert base64 to blob and download
      const pdfBlob = base64ToBlob(base64Pdf, 'application/pdf');
      const url = URL.createObjectURL(pdfBlob);
      
      const link = document.createElement('a');
      link.href = url;
      link.download = `${filename}.pdf`;
      link.style.display = 'none';
      
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      
      // Clean up
      setTimeout(() => URL.revokeObjectURL(url), 100);
    } catch (serverError) {
      console.error('Both PDF generation methods failed, falling back to HTML:', serverError);
      // Enhanced HTML fallback with better styling and print instructions
      downloadHTMLFallback(htmlContent, filename);
    }
  }
}

/**
 * Convert base64 to blob
 */
function base64ToBlob(base64: string, contentType: string): Blob {
  const byteCharacters = atob(base64);
  const byteNumbers = new Array(byteCharacters.length);
  
  for (let i = 0; i < byteCharacters.length; i++) {
    byteNumbers[i] = byteCharacters.charCodeAt(i);
  }
  
  const byteArray = new Uint8Array(byteNumbers);
  return new Blob([byteArray], { type: contentType });
}

export function generateQuoteHTML(quote: any, documentType: 'order' | 'addendum', adminConfig: any): string {
  // Sanitize all user inputs to prevent XSS
  const safeCustomerName = escapeHtml(quote.customerName || 'Draft Customer');
  const safeCompanyName = escapeHtml(quote.companyName || '');
  const safeContactName = escapeHtml(quote.contactName || '');
  const safeEmail = escapeHtml(quote.contactEmail || '');
  const safeAddress = escapeHtml(quote.address || '');
  const safeNotes = escapeHtml(quote.notes || '');
  
  const subtotal = quote.subtotal || 0;
  const tax = quote.tax || 0;
  const total = quote.total || 0;
  
  // Use fallback logo if company logo is not available or appears truncated
  const logoUrl = adminConfig?.companySettings?.company_logo_url;
  const logoHTML = logoUrl && logoUrl.length > 5000 
    ? `<img src="${logoUrl}" alt="Company Logo" style="max-height: 80px; max-width: 200px; object-fit: contain;" />`
    : `<div style="width: 80px; height: 80px; background: #1976d2; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 24px;">${(adminConfig?.companySettings?.company_name || 'Company').charAt(0)}</div>`;

  const documentTitle = documentType === 'order' ? 'Service Order' : 'Service Addendum';
  const filename = documentType === 'order' ? 'Service-Order' : 'Service-Addendum';

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>${documentTitle} - ${safeCustomerName}</title>
      <style>
        body { 
          font-family: Arial, sans-serif; 
          margin: 0; 
          padding: 20px; 
          background: white;
          color: black;
          line-height: 1.4;
        }
        .header { 
          display: flex; 
          justify-content: space-between; 
          align-items: center; 
          margin-bottom: 30px; 
          border-bottom: 2px solid #333;
          padding-bottom: 20px;
        }
        .logo { text-align: left; }
        .company-info { text-align: right; font-size: 14px; }
        .document-title { 
          text-align: center; 
          font-size: 28px; 
          font-weight: bold; 
          margin: 20px 0; 
          color: #333;
        }
        .customer-info { 
          background: #f9f9f9; 
          padding: 15px; 
          margin: 20px 0; 
          border-radius: 5px;
          border: 1px solid #ddd;
        }
        .services-table { 
          width: 100%; 
          border-collapse: collapse; 
          margin: 20px 0; 
        }
        .services-table th, .services-table td { 
          border: 1px solid #333; 
          padding: 10px; 
          text-align: left; 
        }
        .services-table th { 
          background: #f0f0f0; 
          font-weight: bold; 
        }
        .totals { 
          float: right; 
          width: 300px; 
          margin: 20px 0; 
        }
        .totals table { 
          width: 100%; 
          border-collapse: collapse; 
        }
        .totals td { 
          padding: 8px; 
          border-bottom: 1px solid #ccc; 
        }
        .totals .total-row { 
          font-weight: bold; 
          font-size: 16px; 
          border-top: 2px solid #333; 
        }
        .signature-section { 
          margin-top: 60px; 
          clear: both; 
        }
        .signature-box { 
          border: 1px solid #333; 
          width: 300px; 
          height: 80px; 
          margin: 10px 0; 
          display: inline-block; 
        }
        .notes { 
          margin: 20px 0; 
          padding: 15px; 
          background: #fff8dc; 
          border: 1px solid #ddd; 
          border-radius: 5px;
        }
        @media print {
          body { margin: 0; padding: 15px; }
          .page-break { page-break-before: always; }
        }
      </style>
    </head>
    <body>
      <div class="header">
        <div class="logo">
          ${logoHTML}
        </div>
        <div class="company-info">
          <strong>${escapeHtml(adminConfig?.companySettings?.company_name || 'IT Services Company')}</strong><br>
          ${escapeHtml(adminConfig?.companySettings?.physical_address || '123 Business St, City, State 12345')}<br>
          Phone: ${escapeHtml(adminConfig?.companySettings?.phone_number || '(555) 123-4567')}<br>
          Email: ${escapeHtml(adminConfig?.companySettings?.general_email || 'info@company.com')}
        </div>
      </div>

      <div class="document-title">${documentTitle}</div>

      <div class="customer-info">
        <strong>Customer Information:</strong><br>
        <strong>Name:</strong> ${safeCustomerName}<br>
        ${safeCompanyName ? `<strong>Company:</strong> ${safeCompanyName}<br>` : ''}
        ${safeContactName ? `<strong>Contact:</strong> ${safeContactName}<br>` : ''}
        ${safeEmail ? `<strong>Email:</strong> ${safeEmail}<br>` : ''}
        ${safeAddress ? `<strong>Address:</strong> ${safeAddress}<br>` : ''}
        <strong>Date:</strong> ${new Date().toLocaleDateString()}<br>
        <strong>Quote #:</strong> ${escapeHtml(quote.quoteNumber || 'DRAFT')}
      </div>

      <table class="services-table">
        <thead>
          <tr>
            <th>Service/Product</th>
            <th>Description</th>
            <th>Quantity</th>
            <th>Unit Price</th>
            <th>Total</th>
          </tr>
        </thead>
        <tbody>
          ${(quote.items || []).map((item: any) => `
            <tr>
              <td>${escapeHtml(item.name || '')}</td>
              <td>${escapeHtml(item.description || '')}</td>
              <td>${formatNumber(item.quantity || 0)}</td>
              <td>${formatCurrency(item.unitPrice || 0)}</td>
              <td>${formatCurrency((item.quantity || 0) * (item.unitPrice || 0))}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      <div class="totals">
        <table>
          <tr>
            <td>Subtotal:</td>
            <td style="text-align: right;">${formatCurrency(subtotal)}</td>
          </tr>
          <tr>
            <td>Tax:</td>
            <td style="text-align: right;">${formatCurrency(tax)}</td>
          </tr>
          <tr class="total-row">
            <td>Total:</td>
            <td style="text-align: right;">${formatCurrency(total)}</td>
          </tr>
        </table>
      </div>

      ${safeNotes ? `
        <div class="notes">
          <strong>Notes:</strong><br>
          ${safeNotes.replace(/\n/g, '<br>')}
        </div>
      ` : ''}

      <div class="signature-section">
        <h3>Authorization</h3>
        <p>By signing below, you authorize the services listed above:</p>
        
        <div style="display: flex; justify-content: space-between; margin-top: 40px;">
          <div>
            <div class="signature-box"></div>
            <p>Customer Signature: ________________________</p>
            <p>Date: ________________________</p>
          </div>
          
          <div>
            <div class="signature-box"></div>
            <p>Company Representative: ________________________</p>
            <p>Date: ________________________</p>
          </div>
        </div>
      </div>

      <div style="margin-top: 30px; text-align: center; font-size: 12px; color: #666;">
        ${escapeHtml(adminConfig?.companySettings?.default_contract_terms || 'Standard terms and conditions apply')}
      </div>
    </body>
    </html>
  `;
}
  const safeCustomerEmail = escapeHtml(quote.customerEmail || '');
  const safeCreatedDate = escapeHtml(quote.createdDate || new Date().toLocaleDateString());
  const safeNotes = escapeHtml(quote.notes || '');

  // Filter items based on document type
  const itemsToShow = documentType === 'addendum' 
    ? quote.items.filter((item: any) => item.category === 'Microsoft Products')
    : quote.items;

  const itemsSubtotal = itemsToShow.reduce((sum: number, item: any) => sum + item.total, 0);
  const tax = itemsSubtotal * (quote.taxRate / 100);
  const total = itemsSubtotal + tax;

  const getTermLanguage = (contractTerm: string) => {
    switch (contractTerm) {
      case 'monthly': return 'month-to-month';
      case 'annual': return '12-month';
      case '3year': return '36-month';
      default: return contractTerm;
    }
  };

  return `
    <div class="document">
      <div class="header">
        <h1>${documentType === 'order' ? 'Service Order Form' : 'Microsoft Products Addendum'}</h1>
        <p><strong>Date:</strong> ${safeCreatedDate}</p>
        ${quote.orderNumber ? `<p><strong>Order #:</strong> ${escapeHtml(quote.orderNumber)}</p>` : ''}
      </div>

      <div class="customer-info">
        <h2>Customer Information</h2>
        <p><strong>Company:</strong> ${safeCustomerName}</p>
        <p><strong>Contact Email:</strong> ${safeCustomerEmail}</p>
      </div>

      ${itemsToShow.length > 0 ? `
        <table>
          <thead>
            <tr>
              <th>Product/Service</th>
              <th>Quantity</th>
              <th>Unit Price</th>
              <th>Total</th>
            </tr>
          </thead>
          <tbody>
            ${itemsToShow.map((item: any) => `
              <tr>
                <td>${escapeHtml(item.productName)}</td>
                <td>${formatNumber(item.quantity)}</td>
                <td>${formatCurrency(item.unitPrice)}</td>
                <td>${formatCurrency(item.total)}</td>
              </tr>
            `).join('')}
          </tbody>
        </table>

        <div class="total-section">
          <p><strong>Subtotal: ${formatCurrency(itemsSubtotal)}</strong></p>
          ${quote.taxRate > 0 ? `<p><strong>Tax (${formatNumber(quote.taxRate)}%): ${formatCurrency(tax)}</strong></p>` : ''}
          <p><strong>Total: ${formatCurrency(total)}</strong></p>
        </div>
      ` : '<p>No items to display.</p>'}

      ${safeNotes ? `
        <div class="notes">
          <h2>Notes</h2>
          <p>${safeNotes}</p>
        </div>
      ` : ''}

      <div class="signature-section">
        <h2>Customer Approval</h2>
        <div class="flex-signature">
          <div>
            <div class="signature-box">
              <span class="signature-label">Customer Signature</span>
            </div>
          </div>
          <div>
            <div class="signature-box">
              <span class="signature-label">Date</span>
            </div>
          </div>
        </div>
        <div style="margin-top: 40px;">
          <p>Print Name: _______________________</p>
          <p>Title: _____________________________</p>
          <p>Date: _____________________________</p>
        </div>
      </div>
    </div>
  `;
}