/**
 * Simple PDF generation utilities
 * Provides clean, reliable document generation without external dependencies
 */

import { PDFFormatConfig, getPDFFormatConfig } from '@/components/PDFFormatSettings';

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

// Note: getCompanyLogo is now centralized in logoUtils.ts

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

export function generateQuoteHTML(
  quote: any, 
  documentType: 'order' | 'addendum', 
  adminConfig: any,
  pdfConfig?: PDFFormatConfig
): string {
  // Get PDF format config
  const config = pdfConfig || getPDFFormatConfig();
  
  // Sanitize all user inputs to prevent XSS
  const safeCustomerName = escapeHtml(quote.customerName || 'Draft Customer');
  const safeCompanyName = escapeHtml(quote.companyName || '');
  const safeCustomerEmail = escapeHtml(quote.customerEmail || '');
  const safeCreatedDate = escapeHtml(quote.createdDate || new Date().toLocaleDateString());
  const safeNotes = escapeHtml(quote.notes || '');
  
  // Determine document title and header based on type
  let documentTitle: string;
  let headerConfig: { enabled: boolean; text: string };
  
  switch (documentType) {
    case 'order':
      documentTitle = 'Service Order';
      headerConfig = config.headers.orderForm;
      break;
    case 'addendum':
      documentTitle = 'Service Addendum';
      headerConfig = config.headers.quote;
      break;
    default:
      documentTitle = 'Service Quote';
      headerConfig = config.headers.quote;
  }
  const filename = documentType === 'order' ? 'Service-Order' : 'Service-Addendum';

  // Get logo URL from admin config
  const logoUrl = adminConfig?.companySettings?.company_logo_url;
  
  // Logo display logic with fallback
  const logoHTML = logoUrl && logoUrl.length > 5000 
    ? `<img src="${logoUrl}" alt="Company Logo" style="max-height: 80px; max-width: 200px; object-fit: contain;" />`
    : `<div style="width: 80px; height: 80px; background: #1976d2; border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-weight: bold; font-size: 24px;">${(adminConfig?.companySettings?.company_name || 'Company').charAt(0)}</div>`;

  // Filter items based on document type
  const itemsToShow = documentType === 'addendum' 
    ? quote.items?.filter((item: any) => 
        item.category.toLowerCase().includes('microsoft') || 
        item.category.toLowerCase().includes('licensing') ||
        item.microsoftName
      ) || []
    : quote.items || [];

  return `
    <!DOCTYPE html>
    <html lang="en">
    <head>
      <meta charset="UTF-8">
      <meta name="viewport" content="width=device-width, initial-scale=1.0">
      <title>${documentTitle} - ${safeCustomerName}</title>
      <style>
        @page {
          margin: 0.75in;
          size: letter;
        }
        
        * {
          box-sizing: border-box;
        }
        
        body {
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          line-height: 1.4;
          color: #333;
          background: white;
          margin: 0;
          padding: 0;
          font-size: 11pt;
        }
        
        .document {
          max-width: 8.5in;
          margin: 0 auto;
          background: white;
          min-height: 100vh;
        }
        
        .header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          margin-bottom: 30px;
          padding-bottom: 20px;
          border-bottom: 2px solid #1976d2;
        }
        
        .company-info {
          flex: 1;
        }
        
        .company-name {
          font-size: 24pt;
          font-weight: bold;
          color: #1976d2;
          margin: 0 0 8px 0;
        }
        
        .company-details {
          color: #666;
          font-size: 10pt;
          line-height: 1.3;
        }
        
        .logo-container {
          margin-left: 20px;
          display: flex;
          align-items: center;
        }
        
        .document-title {
          text-align: center;
          font-size: 20pt;
          font-weight: bold;
          margin: 30px 0;
          color: #1976d2;
          text-transform: uppercase;
          letter-spacing: 1px;
        }
        
        .customer-section {
          background: #f8f9fa;
          padding: 20px;
          border-radius: 8px;
          margin: 20px 0;
        }
        
        .section-title {
          font-size: 14pt;
          font-weight: bold;
          margin: 0 0 15px 0;
          color: #1976d2;
          border-bottom: 1px solid #ddd;
          padding-bottom: 5px;
        }
        
        .customer-info {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 15px;
        }
        
        .info-row {
          display: flex;
          flex-direction: column;
        }
        
        .info-label {
          font-weight: bold;
          color: #555;
          font-size: 9pt;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          margin-bottom: 4px;
        }
        
        .info-value {
          font-size: 11pt;
          color: #333;
        }
        
        .items-section {
          margin: 30px 0;
        }
        
        .items-table {
          width: 100%;
          border-collapse: collapse;
          font-size: 10pt;
          margin: 15px 0;
        }
        
        .items-table th {
          background: #1976d2;
          color: white;
          padding: 12px 8px;
          text-align: left;
          font-weight: bold;
          font-size: 9pt;
          text-transform: uppercase;
          letter-spacing: 0.5px;
        }
        
        .items-table td {
          padding: 10px 8px;
          border-bottom: 1px solid #eee;
        }
        
        .items-table tr:nth-child(even) {
          background: #f8f9fa;
        }
        
        .items-table tr:hover {
          background: #e3f2fd;
        }
        
        .text-right {
          text-align: right;
        }
        
        .text-center {
          text-align: center;
        }
        
        .totals-section {
          margin: 30px 0;
          padding: 20px;
          background: #f8f9fa;
          border-radius: 8px;
        }
        
        .totals-table {
          width: 100%;
          max-width: 400px;
          margin-left: auto;
        }
        
        .totals-table td {
          padding: 8px 12px;
          border: none;
        }
        
        .totals-table .label {
          font-weight: bold;
          text-align: right;
          color: #555;
        }
        
        .totals-table .value {
          text-align: right;
          font-weight: bold;
          width: 120px;
        }
        
        .total-row {
          border-top: 2px solid #1976d2;
          font-size: 12pt;
        }
        
        .total-row .label {
          color: #1976d2;
        }
        
        .total-row .value {
          color: #1976d2;
        }
        
        .notes-section {
          margin: 30px 0;
          padding: 20px;
          background: #fff3cd;
          border: 1px solid #ffeaa7;
          border-radius: 8px;
        }
        
        .notes-content {
          font-size: 10pt;
          line-height: 1.5;
          white-space: pre-wrap;
          margin: 0;
        }
        
        .signature-section {
          margin: 40px 0 20px 0;
          page-break-inside: avoid;
        }
        
        .signature-line {
          border-bottom: 1px solid #333;
          width: 300px;
          margin: 30px 0 10px 0;
        }
        
        .signature-label {
          font-size: 10pt;
          color: #666;
          margin-top: 5px;
        }
        
        .footer {
          margin-top: 40px;
          padding-top: 20px;
          border-top: 1px solid #ddd;
          text-align: center;
          font-size: 9pt;
          color: #666;
        }
        
        @media print {
          .document {
            margin: 0;
            box-shadow: none;
          }
          
          body {
            background: white;
          }
          
          .page-break {
            page-break-before: always;
          }
        }
      </style>
    </head>
    <body>
      <div class="document">
        <div class="header">
          <div class="company-info">
            <div class="company-name">${adminConfig?.companySettings?.company_name || 'Your Company'}</div>
            <div class="company-details">
              ${adminConfig?.companySettings?.company_address || 'Company Address'}<br>
              ${adminConfig?.companySettings?.company_phone || 'Phone Number'}<br>
              ${adminConfig?.companySettings?.company_email || 'Email Address'}
            </div>
          </div>
          <div class="logo-container">
            ${logoHTML}
          </div>
        </div>
        
        <div class="document-title">${headerConfig.enabled ? headerConfig.text : documentTitle}</div>
        
        <div class="customer-section">
          <div class="section-title">Customer Information</div>
          <div class="customer-info">
            <div class="info-row">
              <div class="info-label">Customer Name</div>
              <div class="info-value">${safeCustomerName}</div>
            </div>
            <div class="info-row">
              <div class="info-label">Email Address</div>
              <div class="info-value">${safeCustomerEmail}</div>
            </div>
            <div class="info-row">
              <div class="info-label">Quote Date</div>
              <div class="info-value">${safeCreatedDate}</div>
            </div>
            <div class="info-row">
              <div class="info-label">Document ID</div>
              <div class="info-value">${quote.id || 'DRAFT'}</div>
            </div>
          </div>
        </div>
        
        <div class="items-section">
          <div class="section-title">${documentType === 'addendum' ? 'Microsoft Products & Licensing' : 'Services & Products'}</div>
          <table class="items-table">
            <thead>
              <tr>
                <th style="width: 40%;">Description</th>
                <th style="width: 15%;" class="text-center">Quantity</th>
                <th style="width: 20%;" class="text-right">Unit Price</th>
                <th style="width: 25%;" class="text-right">Total</th>
              </tr>
            </thead>
            <tbody>
              ${itemsToShow.map((item: any) => `
                <tr>
                  <td>
                    <strong>${escapeHtml(item.productName || '')}</strong>
                    ${item.microsoftName ? `<br><em>${escapeHtml(item.microsoftName)}</em>` : ''}
                    ${item.description ? `<br><small>${escapeHtml(item.description)}</small>` : ''}
                  </td>
                  <td class="text-center">${formatNumber(item.quantity || 0)}</td>
                  <td class="text-right">${formatCurrency(item.unitPrice || 0)}</td>
                  <td class="text-right"><strong>${formatCurrency(item.total || 0)}</strong></td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        
        <div class="totals-section">
          <table class="totals-table">
            <tr>
              <td class="label">Subtotal:</td>
              <td class="value">${formatCurrency(quote.subtotal || 0)}</td>
            </tr>
            <tr>
              <td class="label">Tax:</td>
              <td class="value">${formatCurrency(quote.tax || 0)}</td>
            </tr>
            <tr class="total-row">
              <td class="label">Total:</td>
              <td class="value">${formatCurrency(quote.total || 0)}</td>
            </tr>
          </table>
        </div>
        
        ${safeNotes ? `
          <div class="notes-section">
            <div class="section-title">Additional Notes</div>
            <div class="notes-content">${safeNotes}</div>
          </div>
        ` : ''}
        
        <div class="signature-section">
          <div class="section-title">Authorization</div>
          <p>By signing below, you authorize the services outlined in this ${headerConfig.enabled ? headerConfig.text.toLowerCase() : documentTitle.toLowerCase()}:</p>
          
          <div style="display: flex; justify-content: space-between; margin-top: 40px;">
            <div>
              <div class="signature-line"></div>
              <div class="signature-label">Customer Signature</div>
            </div>
            <div>
              <div class="signature-line"></div>
              <div class="signature-label">Date</div>
            </div>
          </div>
        </div>
        
        <div class="footer">
          <p>This ${headerConfig.enabled ? headerConfig.text.toLowerCase() : documentTitle.toLowerCase()} is valid for 30 days from the date above.</p>
          <p>Thank you for your business!</p>
        </div>
      </div>
    </body>
    </html>
  `;
}