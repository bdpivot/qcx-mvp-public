-- Update company_settings with a proper PNG logo data URL  
UPDATE company_settings 
SET company_logo_url = '/src/assets/company-logo.png'
WHERE true;