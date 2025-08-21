-- Security hardening: Tighten RLS policies

-- 1) Fix quotes table RLS - separate admin and rep access
DROP POLICY IF EXISTS "Reps and admins can view all quotes" ON public.quotes;

-- Add specific policies for quotes
CREATE POLICY "Admins can view all quotes"
  ON public.quotes
  FOR SELECT
  USING (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Reps can view their own quotes"
  ON public.quotes
  FOR SELECT
  USING (rep_id IN (
    SELECT id FROM public.profiles WHERE user_id = auth.uid()
  ));

-- 2) Tighten nda_access_tokens policies - remove overly permissive access
DROP POLICY IF EXISTS "Anyone can read valid tokens" ON public.nda_access_tokens;
DROP POLICY IF EXISTS "Service can manage all tokens" ON public.nda_access_tokens;

-- Add scoped admin policies for nda_access_tokens
CREATE POLICY "Admins can manage all tokens"
  ON public.nda_access_tokens
  FOR ALL
  USING (get_current_user_role() = 'admin'::user_role)
  WITH CHECK (get_current_user_role() = 'admin'::user_role);

-- Add scoped rep policies for nda_access_tokens  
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