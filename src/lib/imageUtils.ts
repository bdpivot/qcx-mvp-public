/**
 * Image utilities for PDF generation and CORS handling
 */

export interface ImagePreloadResult {
  success: boolean;
  base64?: string;
  error?: string;
  originalUrl?: string;
}

/**
 * Convert image URL to base64 to bypass CORS issues in html2canvas
 */
export async function imageUrlToBase64(url: string): Promise<ImagePreloadResult> {
  try {
    console.log('🔍 Converting image to base64:', url.substring(0, 100) + '...');
    
    // If URL is already base64, return it immediately
    if (url.startsWith('data:')) {
      console.log('✅ URL is already base64, returning as-is');
      console.log('📏 Base64 length:', url.length);
      console.log('🎯 Base64 preview:', url.substring(0, 100) + '...');
      return {
        success: true,
        base64: url,
        originalUrl: url
      };
    }
    
    // Handle relative URLs
    const absoluteUrl = url.startsWith('http') ? url : new URL(url, window.location.origin).href;
    
    return new Promise((resolve) => {
      const img = new Image();
      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      
      img.onload = () => {
        try {
          canvas.width = img.naturalWidth;
          canvas.height = img.naturalHeight;
          
          if (!ctx) {
            throw new Error('Canvas context not available');
          }
          
          ctx.drawImage(img, 0, 0);
          const base64 = canvas.toDataURL('image/png');
          
          console.log('Successfully converted image to base64');
          resolve({
            success: true,
            base64,
            originalUrl: url
          });
        } catch (error) {
          console.error('Canvas conversion error:', error);
          resolve({
            success: false,
            error: `Canvas conversion failed: ${error instanceof Error ? error.message : 'Unknown error'}`,
            originalUrl: url
          });
        }
      };
      
      img.onerror = (error) => {
        console.error('Image load error:', error);
        resolve({
          success: false,
          error: `Failed to load image: ${url}`,
          originalUrl: url
        });
      };
      
      // Set CORS attributes and load
      img.crossOrigin = 'anonymous';
      img.src = absoluteUrl;
      
      // Timeout after 10 seconds
      setTimeout(() => {
        resolve({
          success: false,
          error: `Image load timeout: ${url}`,
          originalUrl: url
        });
      }, 10000);
    });
  } catch (error) {
    return {
      success: false,
      error: `Image processing error: ${error instanceof Error ? error.message : 'Unknown error'}`,
      originalUrl: url
    };
  }
}

/**
 * Preload and convert multiple images to base64
 */
export async function preloadImages(urls: string[]): Promise<Map<string, ImagePreloadResult>> {
  const results = new Map<string, ImagePreloadResult>();
  
  const promises = urls.map(async (url) => {
    const result = await imageUrlToBase64(url);
    results.set(url, result);
    return result;
  });
  
  await Promise.all(promises);
  return results;
}

/**
 * Replace image URLs in HTML content with base64 data URLs
 */
export function replaceImageUrlsWithBase64(htmlContent: string, imageMap: Map<string, ImagePreloadResult>): string {
  let updatedContent = htmlContent;
  
  imageMap.forEach((result, originalUrl) => {
    if (result.success && result.base64) {
      // Replace all occurrences of the original URL with base64
      const urlRegex = new RegExp(originalUrl.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'g');
      updatedContent = updatedContent.replace(urlRegex, result.base64);
      console.log(`Replaced ${originalUrl} with base64 data`);
    } else {
      console.warn(`Failed to convert image ${originalUrl}:`, result.error);
    }
  });
  
  return updatedContent;
}

/**
 * Extract image URLs from HTML content
 */
export function extractImageUrls(htmlContent: string): string[] {
  const imgTagRegex = /<img[^>]+src=["']([^"']+)["'][^>]*>/gi;
  const urls: string[] = [];
  let match;
  
  while ((match = imgTagRegex.exec(htmlContent)) !== null) {
    const url = match[1];
    if (url && !url.startsWith('data:')) {
      urls.push(url);
    }
  }
  
  return [...new Set(urls)]; // Remove duplicates
}

/**
 * Test if an image URL is accessible
 */
export async function testImageAccess(url: string): Promise<boolean> {
  try {
    const response = await fetch(url, { method: 'HEAD', mode: 'no-cors' });
    return true;
  } catch {
    return false;
  }
}