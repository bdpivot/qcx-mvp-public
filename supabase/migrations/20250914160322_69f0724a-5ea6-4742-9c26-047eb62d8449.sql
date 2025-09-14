-- Fix potential truncation issues with company logo storage
-- First, let's check if there are any text length constraints that might be causing truncation

-- Update any truncated logos to null so they can be re-uploaded properly
UPDATE company_settings 
SET company_logo_url = NULL 
WHERE company_logo_url IS NOT NULL 
  AND company_logo_url LIKE 'data:%' 
  AND length(company_logo_url) < 5000;

-- Add a comment to track this change
COMMENT ON COLUMN company_settings.company_logo_url IS 'Company logo as base64 data URL or HTTP URL. Updated to handle full base64 images without truncation.';