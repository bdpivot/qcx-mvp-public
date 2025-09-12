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