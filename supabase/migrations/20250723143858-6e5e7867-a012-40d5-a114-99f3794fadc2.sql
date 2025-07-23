-- Create company_settings table for MSP configuration
CREATE TABLE public.company_settings (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  company_name text NOT NULL DEFAULT 'IT Services Company',
  company_logo_url text,
  rep_name text NOT NULL DEFAULT 'Sales Representative',
  rep_title text NOT NULL DEFAULT 'Account Manager',
  physical_address text NOT NULL DEFAULT '123 Business St, City, State 12345',
  general_email text NOT NULL DEFAULT 'info@company.com',
  phone_number text NOT NULL DEFAULT '(555) 123-4567',
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;

-- Only admins can view and modify company settings
CREATE POLICY "Only admins can view company settings" 
ON public.company_settings 
FOR SELECT 
USING (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Only admins can insert company settings" 
ON public.company_settings 
FOR INSERT 
WITH CHECK (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Only admins can update company settings" 
ON public.company_settings 
FOR UPDATE 
USING (get_current_user_role() = 'admin'::user_role);

-- Create trigger for updating updated_at
CREATE TRIGGER update_company_settings_updated_at
BEFORE UPDATE ON public.company_settings
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default company settings
INSERT INTO public.company_settings (
  company_name,
  rep_name,
  rep_title,
  physical_address,
  general_email,
  phone_number
) VALUES (
  'IT Services Company',
  'Sales Representative',
  'Account Manager',
  '123 Business St, City, State 12345',
  'info@company.com',
  '(555) 123-4567'
);