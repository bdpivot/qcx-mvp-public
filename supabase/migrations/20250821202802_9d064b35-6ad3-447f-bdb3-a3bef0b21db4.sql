-- Security hardening: Tighten RLS policies (safe version)

-- 1) Only drop the overly broad policy if it exists
DROP POLICY IF EXISTS "Reps and admins can view all quotes" ON public.quotes;

-- Only create the rep-specific policy (admin policy seems to already exist)
DROP POLICY IF EXISTS "Reps can view their own quotes" ON public.quotes;
CREATE POLICY "Reps can view their own quotes"
  ON public.quotes
  FOR SELECT
  USING (rep_id IN (
    SELECT id FROM public.profiles WHERE user_id = auth.uid()
  ));

-- 2) Tighten nda_access_tokens policies
DROP POLICY IF EXISTS "Anyone can read valid tokens" ON public.nda_access_tokens;
DROP POLICY IF EXISTS "Service can manage all tokens" ON public.nda_access_tokens;

-- Replace with scoped policies
DROP POLICY IF EXISTS "Admins can manage all tokens" ON public.nda_access_tokens;
CREATE POLICY "Admins can manage all tokens"
  ON public.nda_access_tokens
  FOR ALL
  USING (get_current_user_role() = 'admin'::user_role)
  WITH CHECK (get_current_user_role() = 'admin'::user_role);

DROP POLICY IF EXISTS "Reps can manage their NDA tokens" ON public.nda_access_tokens;  
CREATE POLICY "Reps can manage their NDA tokens"
  ON public.nda_access_tokens
  FOR ALL
  USING (EXISTS (
    SELECT 1 FROM public.ndas 
    WHERE ndas.id = nda_access_tokens.nda_id 
      AND ndas.rep_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
  ))
  WITH CHECK (EXISTS (
    SELECT 1 FROM public.ndas 
    WHERE ndas.id = nda_access_tokens.nda_id 
      AND ndas.rep_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid())
  ));