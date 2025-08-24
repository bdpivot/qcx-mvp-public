-- Clean up encoding issues in existing content
UPDATE ndas 
SET content = REPLACE(
  REPLACE(
    REPLACE(
      REPLACE(
        REPLACE(content, 'ï¿½', ''),
        'â€™', ''''),
      'â€œ', '"'),
    'â€', '"'),
  'â€¢', '•')
WHERE content LIKE '%ï¿½%' OR content LIKE '%â€%';

-- Update company logo to fix truncated base64 - remove it for now so fallback works
UPDATE company_settings 
SET company_logo_url = NULL 
WHERE company_logo_url LIKE 'data:image%' AND LENGTH(company_logo_url) < 1000;