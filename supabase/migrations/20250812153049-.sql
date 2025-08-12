-- Tighten RLS on nda_access_tokens and harden token generation

-- Ensure RLS is enabled
ALTER TABLE public.nda_access_tokens ENABLE ROW LEVEL SECURITY;

-- Drop broad policy if it exists
DROP POLICY IF EXISTS "Reps and admins can manage tokens" ON public.nda_access_tokens;

-- Admin SELECT
CREATE POLICY "Admins can view all tokens"
ON public.nda_access_tokens
FOR SELECT
USING (public.get_current_user_role() = 'admin'::user_role);

-- Rep SELECT limited to own NDAs
CREATE POLICY "Reps can view tokens for their NDAs"
ON public.nda_access_tokens
FOR SELECT
USING (
  EXISTS (
    SELECT 1
    FROM public.ndas n
    JOIN public.profiles p ON p.user_id = auth.uid()
    WHERE n.id = public.nda_access_tokens.nda_id
      AND n.rep_id = p.id
      AND p.role = 'rep'::user_role
  )
);

-- Admin INSERT
CREATE POLICY "Admins can create tokens"
ON public.nda_access_tokens
FOR INSERT
WITH CHECK (public.get_current_user_role() = 'admin'::user_role);

-- Rep INSERT limited to own NDAs
CREATE POLICY "Reps can create tokens for their NDAs"
ON public.nda_access_tokens
FOR INSERT
WITH CHECK (
  EXISTS (
    SELECT 1
    FROM public.ndas n
    JOIN public.profiles p ON p.user_id = auth.uid()
    WHERE n.id = public.nda_access_tokens.nda_id
      AND n.rep_id = p.id
      AND p.role = 'rep'::user_role
  )
);

-- Admin UPDATE
CREATE POLICY "Admins can update tokens"
ON public.nda_access_tokens
FOR UPDATE
USING (public.get_current_user_role() = 'admin'::user_role);

-- Rep UPDATE limited to own NDAs
CREATE POLICY "Reps can update tokens for their NDAs"
ON public.nda_access_tokens
FOR UPDATE
USING (
  EXISTS (
    SELECT 1
    FROM public.ndas n
    JOIN public.profiles p ON p.user_id = auth.uid()
    WHERE n.id = public.nda_access_tokens.nda_id
      AND n.rep_id = p.id
      AND p.role = 'rep'::user_role
  )
);

-- Admin DELETE
CREATE POLICY "Admins can delete tokens"
ON public.nda_access_tokens
FOR DELETE
USING (public.get_current_user_role() = 'admin'::user_role);

-- Rep DELETE limited to own NDAs
CREATE POLICY "Reps can delete tokens for their NDAs"
ON public.nda_access_tokens
FOR DELETE
USING (
  EXISTS (
    SELECT 1
    FROM public.ndas n
    JOIN public.profiles p ON p.user_id = auth.uid()
    WHERE n.id = public.nda_access_tokens.nda_id
      AND n.rep_id = p.id
      AND p.role = 'rep'::user_role
  )
);

-- Harden the token generation function to enforce ownership
CREATE OR REPLACE FUNCTION public.generate_nda_access_token(nda_uuid uuid, expiry_hours integer DEFAULT 48)
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $function$
DECLARE
  new_token TEXT;
  token_exists BOOLEAN;
  user_role user_role;
  current_profile_id uuid;
  owns_nda BOOLEAN;
BEGIN
  -- Determine caller role
  SELECT public.get_current_user_role() INTO user_role;

  -- Only admins and reps may generate tokens
  IF user_role IS DISTINCT FROM 'admin'::user_role AND user_role IS DISTINCT FROM 'rep'::user_role THEN
    RAISE EXCEPTION 'Not authorized';
  END IF;

  -- Reps may only generate tokens for NDAs they own
  IF user_role = 'rep'::user_role THEN
    SELECT id INTO current_profile_id FROM public.profiles WHERE user_id = auth.uid() LIMIT 1;
    IF current_profile_id IS NULL THEN
      RAISE EXCEPTION 'Not authorized';
    END IF;

    SELECT EXISTS(
      SELECT 1 FROM public.ndas WHERE id = nda_uuid AND rep_id = current_profile_id
    ) INTO owns_nda;

    IF NOT owns_nda THEN
      RAISE EXCEPTION 'Not authorized to generate token for this NDA';
    END IF;
  END IF;

  -- Generate a cryptographically secure token using gen_random_uuid() and encode it
  LOOP
    new_token := encode(sha256((gen_random_uuid()::text || extract(epoch from now())::text)::bytea), 'base64');
    -- Remove padding and make URL safe
    new_token := replace(replace(replace(new_token, '+', '-'), '/', '_'), '=', '');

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