-- Restrict quotes exposure: reps see only their own, admins see all, customers see their own (existing)
DROP POLICY IF EXISTS "Reps and admins can view all quotes" ON public.quotes;

-- Admins can view all quotes
CREATE POLICY "Admins can view all quotes"
ON public.quotes
FOR SELECT
USING (get_current_user_role() = 'admin'::user_role);

-- Reps can view their own quotes
CREATE POLICY "Reps can view their own quotes"
ON public.quotes
FOR SELECT
USING (
  rep_id IN (
    SELECT profiles.id FROM public.profiles WHERE profiles.user_id = auth.uid()
  )
);
