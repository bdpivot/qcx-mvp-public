-- Update company_settings to use the fallback system (empty logo to trigger fallback)
UPDATE company_settings 
SET company_logo_url = ''
WHERE true;