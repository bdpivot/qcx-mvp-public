/**
 * Centralized logo utilities for all document types
 */
import { supabase } from '@/integrations/supabase/client';
import { imageUrlToBase64, type ImagePreloadResult } from './imageUtils';
import companyLogoPng from '@/assets/company-logo.png';

export interface LogoResult {
  success: boolean;
  logoUrl?: string;
  error?: string;
  fallbackUsed?: boolean;
}

/**
 * Fallback PNG logo (imported asset)
 */
const FALLBACK_LOGO = companyLogoPng;

/**
 * Get company logo with processing and fallback handling
 */
export async function getCompanyLogo(options: {
  convertToBase64?: boolean;
  useFallback?: boolean;
} = {}): Promise<LogoResult> {
  const { convertToBase64 = true, useFallback = true } = options;
  
  try {
    console.log('🏢 Fetching company logo...');
    
    const { data: companySettings, error } = await supabase
      .from('company_settings')
      .select('company_logo_url')
      .maybeSingle();
    
    if (error) {
      console.error('❌ Error fetching company settings:', error);
      return useFallback 
        ? { success: true, logoUrl: FALLBACK_LOGO, fallbackUsed: true }
        : { success: false, error: error.message };
    }
    
    const logoUrl = companySettings?.company_logo_url;
    
    if (!logoUrl || typeof logoUrl !== 'string' || logoUrl.trim() === '') {
      console.log('⚠️ No valid logo URL found in company settings');
      return useFallback 
        ? { success: true, logoUrl: FALLBACK_LOGO, fallbackUsed: true }
        : { success: false, error: 'No logo configured' };
    }
    
    console.log('🎯 Raw logo URL length:', logoUrl.length);
    console.log('📝 Logo URL preview:', logoUrl.substring(0, Math.min(100, logoUrl.length)) + (logoUrl.length > 100 ? '...' : ''));
    
    // Check if logo data is complete (should be much longer than 1000 chars for a real image)
    if (logoUrl.startsWith('data:') && logoUrl.length < 5000) {
      console.warn('⚠️ Logo appears to be truncated (too short)');
      return useFallback 
        ? { success: true, logoUrl: FALLBACK_LOGO, fallbackUsed: true }
        : { success: false, error: 'Logo data appears truncated' };
    }
    
    // Special handling for local asset files
    if (logoUrl.startsWith('/src/assets/')) {
      console.log('🔄 Converting local asset to base64...');
      try {
        // Import the asset dynamically
        const assetPath = logoUrl.replace('/src/assets/', '../assets/');
        const response = await fetch(new URL(assetPath, import.meta.url));
        const blob = await response.blob();
        const reader = new FileReader();
        
        return new Promise<LogoResult>((resolve) => {
          reader.onload = () => {
            const base64 = reader.result as string;
            console.log('✅ Local asset conversion successful');
            resolve({ success: true, logoUrl: base64 });
          };
          reader.onerror = () => {
            console.warn('⚠️ Local asset conversion failed');
            resolve(useFallback 
              ? { success: true, logoUrl: FALLBACK_LOGO, fallbackUsed: true }
              : { success: false, error: 'Failed to convert local asset' });
          };
          reader.readAsDataURL(blob);
        });
      } catch (error) {
        console.warn('⚠️ Local asset loading failed:', error);
        return useFallback 
          ? { success: true, logoUrl: FALLBACK_LOGO, fallbackUsed: true }
          : { success: false, error: 'Failed to load local asset' };
      }
    }
    
    // If we need to convert to base64 and it's not already base64
    if (convertToBase64 && !logoUrl.startsWith('data:')) {
      console.log('🔄 Converting logo to base64...');
      const conversionResult = await imageUrlToBase64(logoUrl);
      
      if (conversionResult.success && conversionResult.base64) {
        console.log('✅ Logo conversion successful');
        return { success: true, logoUrl: conversionResult.base64 };
      } else {
        console.warn('⚠️ Logo conversion failed:', conversionResult.error);
        return useFallback 
          ? { success: true, logoUrl: FALLBACK_LOGO, fallbackUsed: true }
          : { success: false, error: conversionResult.error };
      }
    }
    
    // Return logo as-is
    console.log('✅ Using logo as-is');
    return { success: true, logoUrl };
    
  } catch (error) {
    console.error('❌ Exception in getCompanyLogo:', error);
    return useFallback 
      ? { success: true, logoUrl: FALLBACK_LOGO, fallbackUsed: true }
      : { success: false, error: error instanceof Error ? error.message : 'Unknown error' };
  }
}

/**
 * Validate if logo data is complete and valid
 */
export function validateLogoData(logoUrl: string): { isValid: boolean; reason?: string } {
  if (!logoUrl) {
    return { isValid: false, reason: 'No logo URL provided' };
  }
  
  if (logoUrl.startsWith('data:')) {
    // For base64 data URLs, check minimum length
    if (logoUrl.length < 100) {
      return { isValid: false, reason: 'Base64 data too short' };
    }
    
    // Check if it ends properly (base64 should not end with incomplete padding)
    if (logoUrl.length < 5000) {
      return { isValid: false, reason: 'Base64 data appears truncated' };
    }
    
    return { isValid: true };
  }
  
  // For HTTP URLs, basic validation
  if (logoUrl.startsWith('http')) {
    try {
      new URL(logoUrl);
      return { isValid: true };
    } catch {
      return { isValid: false, reason: 'Invalid URL format' };
    }
  }
  
  return { isValid: false, reason: 'Unsupported logo format' };
}

/**
 * Generate logo HTML with error handling
 */
export function generateLogoHTML(logoUrl: string, options: {
  maxWidth?: number;
  maxHeight?: number;
  style?: string;
  className?: string;
  alt?: string;
} = {}): string {
  const {
    maxWidth = 60,
    maxHeight = 60,
    style = '',
    className = '',
    alt = 'Company Logo'
  } = options;
  
  const validation = validateLogoData(logoUrl);
  const finalLogoUrl = validation.isValid ? logoUrl : FALLBACK_LOGO;
  
  return `
    <img 
      src="${finalLogoUrl}" 
      alt="${alt}" 
      style="
        max-width: ${maxWidth}px; 
        max-height: ${maxHeight}px; 
        object-fit: contain;
        display: block;
        ${style}
      "
      ${className ? `class="${className}"` : ''}
    />
  `;
}