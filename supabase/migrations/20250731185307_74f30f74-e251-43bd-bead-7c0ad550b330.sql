-- Fix the generate_nda_access_token function to use the correct PostgreSQL function
CREATE OR REPLACE FUNCTION public.generate_nda_access_token(nda_uuid uuid, expiry_hours integer DEFAULT 48)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  new_token TEXT;
  token_exists BOOLEAN;
BEGIN
  -- Generate a cryptographically secure token using gen_random_uuid() instead of gen_random_bytes()
  LOOP
    new_token := encode(digest(gen_random_uuid()::text || extract(epoch from now())::text, 'sha256'), 'base64url');
    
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
$function$;