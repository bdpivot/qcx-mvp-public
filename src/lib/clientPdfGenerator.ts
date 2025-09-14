/**
 * Client-side PDF generation using jsPDF and html2canvas
 * This replaces the unreliable server-side Puppeteer approach
 */

import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import { extractImageUrls, preloadImages, replaceImageUrlsWithBase64, type ImagePreloadResult } from './imageUtils';
import type { PDFFormatConfig } from '@/components/PDFFormatSettings';

interface PDFOptions {
  margin?: number;
  format?: 'a4' | 'letter';
  orientation?: 'portrait' | 'landscape';
  quality?: number;
  scale?: number;
}

interface GeneratePDFResult {
  success: boolean;
  pdfBlob?: Blob;
  error?: string;
}

/**
 * Generate PDF from HTML element using client-side libraries
 */
export async function generatePDFFromElement(
  element: HTMLElement,
  filename: string,
  options: PDFOptions = {}
): Promise<GeneratePDFResult> {
  try {
    const {
      margin = 0.5,
      format = 'a4',
      orientation = 'portrait',
      quality = 0.98,
      scale = 2
    } = options;

    // Convert HTML to canvas
    const canvas = await html2canvas(element, {
      scale,
      useCORS: false, // Disabled since we're using base64 images
      allowTaint: true, // Allow tainted canvas since we control the content
      backgroundColor: '#ffffff',
      scrollX: 0,
      scrollY: 0,
      width: element.scrollWidth,
      height: element.scrollHeight,
      logging: false,
      imageTimeout: 20000,
      onclone: (clonedDoc) => {
        // Ensure all images are properly displayed
        const images = clonedDoc.querySelectorAll('img');
        images.forEach(img => {
          img.style.display = 'block';
          img.style.maxWidth = '100%';
          img.style.height = 'auto';
          // Ensure base64 images are not blocked
          if (img.src.startsWith('data:')) {
            img.removeAttribute('crossorigin');
          }
        });
      }
    });

    // Calculate PDF dimensions (corrected Letter size)
    const imgWidth = format === 'a4' ? 210 : 215.9; // mm (Letter = 8.5")
    const imgHeight = format === 'a4' ? 297 : 279.4; // mm (Letter = 11")
    const marginMm = margin * 25.4; // Convert inches to mm
    
    const pageWidth = imgWidth - (2 * marginMm);
    const pageHeight = imgHeight - (2 * marginMm);
    
    const canvasWidth = canvas.width;
    const canvasHeight = canvas.height;
    
    // Calculate scaling to fit page
    const ratio = Math.min(pageWidth / (canvasWidth * 0.264583), pageHeight / (canvasHeight * 0.264583));
    const scaledWidth = canvasWidth * 0.264583 * ratio;
    const scaledHeight = canvasHeight * 0.264583 * ratio;

    // Create PDF
    const pdf = new jsPDF({
      orientation,
      unit: 'mm',
      format
    });

    const imgData = canvas.toDataURL('image/png', quality);
    
    // Add image to PDF with proper positioning
    const xPos = marginMm + (pageWidth - scaledWidth) / 2;
    const yPos = marginMm;
    
    pdf.addImage(imgData, 'PNG', xPos, yPos, scaledWidth, scaledHeight);

    // Convert to blob
    const blob = pdf.output('blob');
    
    return {
      success: true,
      pdfBlob: blob
    };
  } catch (error) {
    console.error('Client-side PDF generation failed:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'PDF generation failed'
    };
  }
}

/**
 * Generate PDF from HTML string by creating a temporary element
 */
export async function generatePDFFromHTML(
  htmlContent: string,
  filename: string,
  options: PDFOptions = {}
): Promise<GeneratePDFResult> {
  try {
    console.log('PDF Generation Options:', options);
    
    // Create temporary container
    const container = document.createElement('div');
    container.style.position = 'absolute';
    container.style.left = '-9999px';
    container.style.top = '0';
    container.style.width = options.format === 'letter' ? '1200px' : '1100px'; // Much wider for better page utilization
    container.style.backgroundColor = '#ffffff';
    container.style.fontFamily = 'Arial, sans-serif';
    container.style.fontSize = '12px';
    container.style.lineHeight = '1.6';
    container.style.color = '#000000';
    container.style.padding = '10px'; // Reduced padding for smaller margins
    
    console.log('Container width:', container.style.width, 'for format:', options.format);
    
    // Clean HTML content and force black text - more aggressive cleaning
    const cleanedHtml = htmlContent
      .replace(/color:\s*hsl\([^)]+\)/g, 'color: #000000 !important')
      .replace(/color:\s*rgb\([^)]+\)/g, 'color: #000000 !important')
      .replace(/color:\s*#[0-9a-fA-F]{3,6}/g, 'color: #000000 !important')
      .replace(/color:\s*[a-zA-Z]+/g, 'color: #000000 !important');
    container.innerHTML = cleanedHtml;

    document.body.appendChild(container);

    try {
      const result = await generatePDFFromElement(container, filename, options);
      return result;
    } finally {
      // Clean up
      document.body.removeChild(container);
    }
  } catch (error) {
    console.error('HTML to PDF conversion failed:', error);
    return {
      success: false,
      error: error instanceof Error ? error.message : 'HTML to PDF conversion failed'
    };
  }
}

/**
 * Download PDF blob as file
 */
export function downloadPDFBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}.pdf`;
  link.style.display = 'none';
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  // Clean up
  setTimeout(() => URL.revokeObjectURL(url), 100);
}

/**
 * Generate NDA PDF from content with configurable formatting
 */
export async function generateNDAPDF(
  nda: any,
  filename?: string,
  formatConfig?: PDFFormatConfig
): Promise<GeneratePDFResult> {
  const ndaFilename = filename || `NDA_${nda.client_company || nda.client_name || 'Document'}`;
  
  // Get company settings for logo
  let companySettings: any = null;
  try {
    console.log('🔍 Fetching company settings for PDF generation...');
    const { supabase } = await import('@/integrations/supabase/client');
    const { data, error } = await supabase.from('company_settings').select('*').single();
    if (error) {
      console.error('❌ Error fetching company settings:', error);
    } else {
      console.log('✅ Company settings fetched:', data);
      console.log('🖼️ Logo URL from settings:', data?.company_logo_url);
    }
    companySettings = data;
  } catch (error) {
    console.error('❌ Exception while fetching company settings:', error);
  }
  
  // Use default config if none provided, including company logo
  const config: PDFFormatConfig = formatConfig || {
    format: 'a4',
    orientation: 'portrait',
    margin: 0.15,
    fontFamily: 'Arial, sans-serif',
    fontSize: 12,
    lineHeight: 1.6,
    primaryColor: companySettings?.primary_color || '#333333',
    textColor: '#000000',
    backgroundColor: '#ffffff',
    showLogo: true,
    logoUrl: companySettings?.company_logo_url,
    logoSize: 60,
    logoPosition: 'center-top',
    showHeader: true,
    headerText: 'Non-Disclosure Agreement',
    showFooter: true,
    footerText: 'Confidential and Proprietary',
    showPageNumbers: true,
    showBorder: false,
    contentSpacing: 20,
    sectionSpacing: 30
  };

  // Preload and convert logo to base64 if exists
  let processedLogoUrl = config.logoUrl;
  console.log('🎯 Logo processing debug:');
  console.log('  - config.logoUrl:', config.logoUrl);
  console.log('  - config.showLogo:', config.showLogo);
  
  if (config.logoUrl && config.showLogo) {
    try {
      console.log('🔄 Processing logo for PDF:', config.logoUrl);
      const { imageUrlToBase64 } = await import('./imageUtils');
      const result = await imageUrlToBase64(config.logoUrl);
      console.log('🔍 Logo conversion result:', result);
      
      if (result.success && result.base64) {
        processedLogoUrl = result.base64;
        console.log('✅ Successfully processed logo for PDF');
        console.log('📝 Base64 logo length:', result.base64.length);
        console.log('🎯 Base64 starts with:', result.base64.substring(0, 50) + '...');
      } else {
        console.warn('⚠️ Logo conversion failed, using original URL as fallback:', result.error);
        processedLogoUrl = config.logoUrl;
      }
    } catch (error) {
      console.error('❌ Error processing logo, using original URL as fallback:', error);
      processedLogoUrl = config.logoUrl;
    }
  } else {
    console.log('⏭️ Skipping logo processing (no URL or showLogo is false)');
  }
  
  console.log('🏁 Final processedLogoUrl:', processedLogoUrl ? processedLogoUrl.substring(0, 50) + '...' : 'null');
  
  // Get logo positioning styles - optimized for PDF rendering
  const getLogoPositionStyle = (position: string) => {
    const positions = {
      'left-top': 'float: left; margin: 0 20px 20px 0;',
      'center-top': 'text-align: center; margin-bottom: 20px;',
      'right-top': 'float: right; margin: 0 0 20px 20px;',
      'left-bottom': 'float: left; margin: 20px 20px 0 0; clear: both;',
      'center-bottom': 'text-align: center; margin-top: 20px; clear: both;',
      'right-bottom': 'float: right; margin: 20px 0 0 20px; clear: both;'
    };
    return positions[position as keyof typeof positions] || positions['center-top'];
  };

  // Create formatted HTML for NDA using configuration
  const htmlContent = `
    <div style="
      width: 100%; 
      max-width: none;
      margin: 0;
      padding: ${Math.max(config.contentSpacing - 15, 5)}px; 
      font-family: ${config.fontFamily}; 
      font-size: ${config.fontSize}px;
      line-height: ${config.lineHeight};
      color: #000000 !important;
      background-color: #ffffff !important;
      position: relative;
      ${config.showBorder ? `border: 1px solid ${config.primaryColor}; border-radius: 8px;` : ''}
    ">
      ${processedLogoUrl && config.showLogo && config.logoPosition !== 'center-top' ? `
        <div style="${getLogoPositionStyle(config.logoPosition)}">
          <img src="${processedLogoUrl.length > 100 ? processedLogoUrl : 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHJlY3Qgd2lkdGg9IjYwIiBoZWlnaHQ9IjYwIiBmaWxsPSIjZjNmNGY2Ii8+CjxwYXRoIGQ9Ik0zMCAyMEM0NS40NjQgMjAgNTcgMzEuNTM2IDU3IDQ3QzU3IDYyLjQ2NCA0NS40NjQgNzQgMzAgNzRDMTQuNTM2IDc0IDMgNjIuNDY0IDMgNDdDMyAzMS41MzYgMTQuNTM2IDIwIDMwIDIwWiIgZmlsbD0iIzE5N0JGRiIvPgo8cGF0aCBkPSJNMzAgMzBWNTBNNDAgNDBINzAiIHN0cm9rZT0id2hpdGUiIHN0cm9rZS13aWR0aD0iMyIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+Cjwvc3ZnPgo='}" alt="Company Logo" style="
            max-width: ${config.logoSize}px; 
            max-height: ${config.logoSize}px; 
            object-fit: contain;
            display: block;
            border: 1px solid red;
          " />
          <small style="color: red; font-size: 10px;">Logo length: ${processedLogoUrl ? processedLogoUrl.length : 0} chars</small>
        </div>
      ` : ''}
      
      ${config.showHeader ? `
        <header style="
          text-align: center; 
          margin-bottom: ${config.sectionSpacing}px; 
          border-bottom: 2px solid ${config.primaryColor}; 
          padding-bottom: ${config.contentSpacing}px;
        ">
          ${processedLogoUrl && config.showLogo && config.logoPosition === 'center-top' ? `
            <div style="margin-bottom: 20px;">
              <img src="${processedLogoUrl.length > 100 ? processedLogoUrl : 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iNjAiIGhlaWdodD0iNjAiIHZpZXdCb3g9IjAgMCA2MCA2MCIgZmlsbD0ibm9uZSIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj4KPHJlY3Qgd2lkdGg9IjYwIiBoZWlnaHQ9IjYwIiBmaWxsPSIjZjNmNGY2Ii8+CjxwYXRoIGQ9Ik0zMCAyMEM0NS40NjQgMjAgNTcgMzEuNTM2IDU3IDQ3QzU3IDYyLjQ2NCA0NS40NjQgNzQgMzAgNzRDMTQuNTM2IDc0IDMgNjIuNDY0IDMgNDdDMyAzMS41MzYgMTQuNTM2IDIwIDMwIDIwWiIgZmlsbD0iIzE5N0JGRiIvPgo8cGF0aCBkPSJNMzAgMzBWNTBNNDAgNDBINzAiIHN0cm9rZT0id2hpdGUiIHN0cm9rZS13aWR0aD0iMyIgc3Ryb2tlLWxpbmVjYXA9InJvdW5kIi8+Cjwvc3ZnPgo='}" alt="Company Logo" style="
                max-width: ${config.logoSize}px; 
                max-height: ${config.logoSize}px; 
                object-fit: contain;
                display: block;
                margin: 0 auto;
                border: 1px solid red;
              " />
              <small style="color: red; font-size: 10px; display: block; text-align: center;">Logo length: ${processedLogoUrl ? processedLogoUrl.length : 0} chars</small>
            </div>
          ` : ''}
          <h1 style="
            margin: 0; 
            font-size: ${config.fontSize * 2}px; 
            font-weight: bold; 
            color: ${config.primaryColor} !important;
          ">${config.headerText}</h1>
          <p style="margin: 10px 0 0 0; color: ${config.primaryColor} !important;">Confidential Document</p>
        </header>
      ` : ''}

      <div style="margin-bottom: ${config.sectionSpacing}px;">
        <h2 style="
          font-size: ${config.fontSize * 1.5}px; 
          margin-bottom: 15px; 
          color: ${config.primaryColor} !important;
        ">Document Information</h2>
        <div style="
          background: #f9f9f9; 
          padding: ${config.contentSpacing}px; 
          border-radius: 8px;
          border: 1px solid #e0e0e0;
        ">
          ${nda.client_company ? `<p><strong>Client Company:</strong> ${nda.client_company}</p>` : ''}
          <p><strong>Created:</strong> ${new Date(nda.created_at).toLocaleDateString('en-US', { 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
          })}</p>
          ${nda.signed_at ? `<p><strong>Signed:</strong> ${new Date(nda.signed_at).toLocaleDateString('en-US', { 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
          })}</p>` : ''}
          <p><strong>Status:</strong> ${nda.status.charAt(0).toUpperCase() + nda.status.slice(1)}</p>
          ${nda.profiles?.full_name ? `<p><strong>Representative:</strong> ${nda.profiles.full_name}</p>` : ''}
        </div>
      </div>

      <div style="margin-bottom: ${config.sectionSpacing}px;">
        <h2 style="
          font-size: ${config.fontSize * 1.5}px; 
          margin-bottom: 15px; 
          color: ${config.primaryColor} !important;
        ">Agreement Content</h2>
        <div style="
          white-space: pre-wrap; 
          font-size: ${config.fontSize}px; 
          line-height: ${config.lineHeight}; 
          text-align: justify;
          color: #000000 !important;
        ">
          ${nda.content}
        </div>
      </div>

      ${nda.status === 'signed' ? `
        <div style="
          margin-top: ${config.sectionSpacing * 1.5}px; 
          padding: ${config.contentSpacing}px; 
          border: 2px solid ${config.primaryColor}; 
          background: #f0f8ff;
          border-radius: 8px;
        ">
          <h3 style="margin-top: 0; color: ${config.primaryColor} !important;">Electronic Signature Confirmation</h3>
          <p>This document has been electronically signed and is legally binding.</p>
          <p><strong>Signed Date:</strong> ${nda.signed_at ? new Date(nda.signed_at).toLocaleDateString('en-US', { 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
          }) : 'N/A'}</p>
          <p><strong>Document ID:</strong> ${nda.id}</p>
        </div>
      ` : ''}

      ${config.showFooter ? `
        <footer style="
          margin-top: ${config.sectionSpacing}px; 
          padding-top: ${config.contentSpacing}px; 
          border-top: 1px solid #e0e0e0; 
          text-align: center; 
          color: ${config.primaryColor} !important; 
          font-size: ${config.fontSize * 0.8}px;
        ">
          <p>${config.footerText} • Generated on ${new Date().toLocaleDateString('en-US', { 
            year: 'numeric', 
            month: 'long', 
            day: 'numeric' 
          })}</p>
          ${config.showPageNumbers ? '<p style="margin-top: 5px;">Page 1</p>' : ''}
        </footer>
      ` : ''}
    </div>
  `;

  console.log('📄 Generating PDF with config:', { format: config.format, orientation: config.orientation, margin: config.margin });
  console.log('🎨 HTML content preview (first 500 chars):', htmlContent.substring(0, 500));
  console.log('🔍 HTML contains logo img tags:', htmlContent.includes('<img'));
  console.log('🖼️ Logo URL in final HTML:', processedLogoUrl ? 'YES' : 'NO');
  
  return await generatePDFFromHTML(htmlContent, ndaFilename, {
    format: config.format,
    orientation: config.orientation,
    margin: config.margin
  });
}

/**
 * Fallback HTML download with improved styling
 */
export function downloadHTMLFallback(content: string, filename: string): void {
  const styledHTML = `
    <!DOCTYPE html>
    <html>
    <head>
      <meta charset="utf-8">
      <title>${filename}</title>
      <style>
        @media print {
          body { margin: 0; }
          @page { margin: 0.5in; }
          .no-print { display: none; }
        }
        body { 
          font-family: Arial, sans-serif; 
          margin: 20px; 
          line-height: 1.6; 
          font-size: 14px; 
          color: #000;
          background: white;
          max-width: 800px;
          margin: 0 auto;
          padding: 20px;
        }
        .print-instructions {
          background: #e3f2fd;
          border: 1px solid #2196f3;
          border-radius: 4px;
          padding: 15px;
          margin-bottom: 20px;
        }
        h1, h2, h3 { color: #333; }
        .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #333; padding-bottom: 20px; }
        .content { white-space: pre-wrap; }
      </style>
    </head>
    <body>
      <div class="print-instructions no-print">
        <h3>📄 How to Save as PDF</h3>
        <p><strong>Chrome/Edge:</strong> Press Ctrl+P (Cmd+P on Mac) → Choose "Save as PDF" → Click Save</p>
        <p><strong>Firefox:</strong> Press Ctrl+P (Cmd+P on Mac) → Choose "Microsoft Print to PDF" → Click Print</p>
        <p><strong>Safari:</strong> Press Cmd+P → Click "PDF" dropdown → Choose "Save as PDF"</p>
      </div>
      ${content}
    </body>
    </html>
  `;

  const blob = new Blob([styledHTML], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  
  const link = document.createElement('a');
  link.href = url;
  link.download = `${filename}.html`;
  link.style.display = 'none';
  
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  
  setTimeout(() => URL.revokeObjectURL(url), 100);
}