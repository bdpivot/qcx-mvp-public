-- Fix critical role privilege escalation vulnerability
-- Update the profile update policy to prevent users from changing their own role
DROP POLICY IF EXISTS "Users can update their own profile" ON public.profiles;

-- Create a restricted policy that prevents role changes by regular users
CREATE POLICY "Users can update their own profile (except role)" 
ON public.profiles 
FOR UPDATE 
USING (auth.uid() = user_id)
WITH CHECK (
  auth.uid() = user_id 
  AND (
    -- Allow role change only if user is already admin or new role is same as old role
    get_current_user_role() = 'admin' 
    OR role = (SELECT role FROM public.profiles WHERE user_id = auth.uid())
  )
);

-- Create admin-only policy for role management
CREATE POLICY "Admins can update any profile role" 
ON public.profiles 
FOR UPDATE 
USING (get_current_user_role() = 'admin')
WITH CHECK (get_current_user_role() = 'admin');

-- Create secure token system for customer portal access
CREATE TABLE public.nda_access_tokens (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  nda_id UUID NOT NULL REFERENCES public.ndas(id) ON DELETE CASCADE,
  token TEXT NOT NULL UNIQUE,
  expires_at TIMESTAMP WITH TIME ZONE NOT NULL,
  accessed_at TIMESTAMP WITH TIME ZONE,
  access_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on the tokens table
ALTER TABLE public.nda_access_tokens ENABLE ROW LEVEL SECURITY;

-- Create policy for token access (no authentication required for public access)
CREATE POLICY "Anyone can read valid tokens" 
ON public.nda_access_tokens 
FOR SELECT 
USING (expires_at > now());

-- Admins and reps can manage tokens
CREATE POLICY "Reps and admins can manage tokens" 
ON public.nda_access_tokens 
FOR ALL 
USING (
  EXISTS (
    SELECT 1 FROM public.profiles 
    WHERE user_id = auth.uid() 
    AND role IN ('admin', 'rep')
  )
);

-- Add trigger for updated_at
CREATE TRIGGER update_nda_access_tokens_updated_at
BEFORE UPDATE ON public.nda_access_tokens
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Function to generate secure access tokens
CREATE OR REPLACE FUNCTION public.generate_nda_access_token(nda_uuid UUID, expiry_hours INTEGER DEFAULT 48)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  new_token TEXT;
  token_exists BOOLEAN;
BEGIN
  -- Generate a cryptographically secure token
  LOOP
    new_token := encode(gen_random_bytes(32), 'base64url');
    
    -- Check if token already exists (very unlikely but possible)
    SELECT EXISTS(SELECT 1 FROM public.nda_access_tokens WHERE token = new_token) INTO token_exists;
    
    IF NOT token_exists THEN
      EXIT;
    END IF;
  END LOOP;
  
  -- Insert the token
  INSERT INTO public.nda_access_tokens (nda_id, token, expires_at)
  VALUES (nda_uuid, new_token, now() + (expiry_hours || ' hours')::INTERVAL);
  
  RETURN new_token;
END;
$$;

-- Create audit log table for security events
CREATE TABLE public.security_audit_log (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  event_type TEXT NOT NULL,
  user_id UUID REFERENCES auth.users(id),
  resource_type TEXT,
  resource_id TEXT,
  details JSONB,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on audit log
ALTER TABLE public.security_audit_log ENABLE ROW LEVEL SECURITY;

-- Only admins can view audit logs
CREATE POLICY "Admins can view audit logs" 
ON public.security_audit_log 
FOR SELECT 
USING (get_current_user_role() = 'admin');

-- System can insert audit logs (for functions)
CREATE POLICY "System can insert audit logs" 
ON public.security_audit_log 
FOR INSERT 
WITH CHECK (true);