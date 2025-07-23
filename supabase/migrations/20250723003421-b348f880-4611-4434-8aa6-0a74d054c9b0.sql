-- Create legal templates table for managing NDAs, MSAs, etc.
CREATE TABLE public.legal_templates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  template_type TEXT NOT NULL CHECK (template_type IN ('nda', 'msa', 'microsoft_terms', 'service_agreement', 'privacy_policy', 'custom')),
  content TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create NDAs table for discovery process
CREATE TABLE public.ndas (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  client_name TEXT NOT NULL,
  client_email TEXT NOT NULL,
  client_company TEXT,
  rep_id UUID REFERENCES profiles(id) NOT NULL,
  template_id UUID REFERENCES legal_templates(id),
  status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent', 'signed', 'expired')),
  content TEXT NOT NULL,
  esign_url TEXT,
  esign_status TEXT DEFAULT 'pending' CHECK (esign_status IN ('pending', 'sent', 'signed', 'failed', 'expired')),
  signed_at TIMESTAMP WITH TIME ZONE,
  expires_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.legal_templates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ndas ENABLE ROW LEVEL SECURITY;

-- RLS policies for legal_templates
CREATE POLICY "Admins can view all legal templates" 
ON public.legal_templates 
FOR SELECT 
USING (public.get_current_user_role() = 'admin');

CREATE POLICY "Admins can create legal templates" 
ON public.legal_templates 
FOR INSERT 
WITH CHECK (public.get_current_user_role() = 'admin');

CREATE POLICY "Admins can update legal templates" 
ON public.legal_templates 
FOR UPDATE 
USING (public.get_current_user_role() = 'admin');

CREATE POLICY "Reps and admins can view active templates" 
ON public.legal_templates 
FOR SELECT 
USING (is_active = true AND public.get_current_user_role() IN ('admin', 'rep'));

-- RLS policies for ndas
CREATE POLICY "Reps can view their own NDAs" 
ON public.ndas 
FOR SELECT 
USING (rep_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "Reps can create NDAs" 
ON public.ndas 
FOR INSERT 
WITH CHECK (rep_id IN (SELECT id FROM profiles WHERE user_id = auth.uid() AND role IN ('admin', 'rep')));

CREATE POLICY "Reps can update their own NDAs" 
ON public.ndas 
FOR UPDATE 
USING (rep_id IN (SELECT id FROM profiles WHERE user_id = auth.uid()));

CREATE POLICY "Admins can view all NDAs" 
ON public.ndas 
FOR SELECT 
USING (public.get_current_user_role() = 'admin');

CREATE POLICY "Admins can update all NDAs" 
ON public.ndas 
FOR UPDATE 
USING (public.get_current_user_role() = 'admin');

-- Add triggers for updated_at
CREATE TRIGGER update_legal_templates_updated_at
BEFORE UPDATE ON public.legal_templates
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_ndas_updated_at
BEFORE UPDATE ON public.ndas
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default NDA template
INSERT INTO public.legal_templates (name, description, template_type, content) VALUES 
('Standard NDA', 'Standard Non-Disclosure Agreement for initial discovery meetings', 'nda', 
'NON-DISCLOSURE AGREEMENT

This Non-Disclosure Agreement ("Agreement") is entered into on [DATE] between [COMPANY_NAME] ("Company") and [CLIENT_COMPANY] ("Client").

1. CONFIDENTIAL INFORMATION
Both parties acknowledge that they may disclose confidential information during the discovery process including but not limited to business processes, technical requirements, financial information, and strategic plans.

2. OBLIGATIONS
Each party agrees to:
- Keep all confidential information strictly confidential
- Use the information solely for evaluation purposes
- Not disclose to any third parties without written consent
- Return all materials upon request

3. TERM
This agreement shall remain in effect for a period of two (2) years from the date of signing.

4. GOVERNING LAW
This agreement shall be governed by the laws of [STATE/PROVINCE].

IN WITNESS WHEREOF, the parties have executed this Agreement as of the date first written above.

[COMPANY_NAME]                    [CLIENT_COMPANY]

_____________________            _____________________
Signature                        Signature

_____________________            _____________________
Print Name                       Print Name

_____________________            _____________________
Title                           Title

_____________________            _____________________
Date                            Date');