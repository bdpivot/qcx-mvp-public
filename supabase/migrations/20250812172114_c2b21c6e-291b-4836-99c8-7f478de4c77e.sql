
-- 1) Reduce exposure on quotes: remove customer SELECT policy
DROP POLICY IF EXISTS "Customers can view their own quotes" ON public.quotes;

-- Ensure RLS remains enabled (no-op if already enabled)
ALTER TABLE public.quotes ENABLE ROW LEVEL SECURITY;

-- Existing policies (kept):
-- "Admins can view all quotes" (SELECT)
-- "Reps can view their own quotes" (SELECT)
-- "Reps and admins can insert quotes" (INSERT)
-- "Reps and admins can update quotes" (UPDATE)

-- 2) Tighten security_audit_log INSERT policy
-- Remove permissive insert policy
DROP POLICY IF EXISTS "System can insert audit logs" ON public.security_audit_log;

-- Create restricted insert policy for authenticated admins/reps (client inserts only)
CREATE POLICY "Admins and reps can insert audit logs"
  ON public.security_audit_log
  FOR INSERT
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.profiles
      WHERE profiles.user_id = auth.uid()
        AND profiles.role IN ('admin'::user_role, 'rep'::user_role)
    )
  );

-- Keep existing admin-only read policy (no change required):
-- "Admins can view audit logs" (SELECT)
