-- Add tax rate and additional customization fields to company_settings
ALTER TABLE public.company_settings 
ADD COLUMN tax_rate numeric DEFAULT 0.0875,
ADD COLUMN primary_color text DEFAULT '#1e40af',
ADD COLUMN secondary_color text DEFAULT '#64748b', 
ADD COLUMN letter_head_text text DEFAULT 'Professional IT Services',
ADD COLUMN default_payment_terms text DEFAULT 'Net 30',
ADD COLUMN signature_required boolean DEFAULT true,
ADD COLUMN footer_text text DEFAULT 'Thank you for your business',
ADD COLUMN business_hours text DEFAULT 'Monday - Friday: 9:00 AM - 6:00 PM',
ADD COLUMN website_url text DEFAULT 'www.company.com',
ADD COLUMN social_media_links jsonb DEFAULT '{}',
ADD COLUMN default_contract_terms text DEFAULT 'Standard terms and conditions apply';