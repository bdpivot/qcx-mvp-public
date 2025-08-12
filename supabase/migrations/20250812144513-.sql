-- Tighten security on nda_access_tokens by removing public SELECT access
-- This drops the overly permissive policy that allowed anyone to read valid tokens
DROP POLICY IF EXISTS "Anyone can read valid tokens" ON public.nda_access_tokens;