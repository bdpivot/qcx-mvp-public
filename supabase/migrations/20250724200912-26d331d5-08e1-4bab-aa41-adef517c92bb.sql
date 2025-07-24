-- Fix function search path mutable issue
-- Update the existing function to have a proper search_path
DROP FUNCTION IF EXISTS public.generate_nda_access_token(UUID, INTEGER);

CREATE OR REPLACE FUNCTION public.generate_nda_access_token(nda_uuid UUID, expiry_hours INTEGER DEFAULT 48)
RETURNS TEXT
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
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