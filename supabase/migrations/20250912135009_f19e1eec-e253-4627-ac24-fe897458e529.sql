-- Complete comprehensive security fix for all remaining RLS policies

-- Fix NDA access tokens table policies
DROP POLICY IF EXISTS "Reps can view tokens for their NDAs" ON public.nda_access_tokens;
CREATE POLICY "Reps can view tokens for their NDAs"
ON public.nda_access_tokens
FOR SELECT
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM ndas n 
    JOIN profiles p ON p.user_id = auth.uid() 
    WHERE n.id = nda_access_tokens.nda_id 
    AND n.rep_id = p.id 
    AND p.role = 'rep'::user_role
  )
);

DROP POLICY IF EXISTS "Admins can view all tokens" ON public.nda_access_tokens;
CREATE POLICY "Admins can view all tokens"
ON public.nda_access_tokens
FOR SELECT
TO authenticated
USING (get_current_user_role() = 'admin'::user_role);

DROP POLICY IF EXISTS "Reps can create tokens for their NDAs" ON public.nda_access_tokens;
CREATE POLICY "Reps can create tokens for their NDAs"
ON public.nda_access_tokens
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM ndas n 
    JOIN profiles p ON p.user_id = auth.uid() 
    WHERE n.id = nda_access_tokens.nda_id 
    AND n.rep_id = p.id 
    AND p.role = 'rep'::user_role
  )
);

DROP POLICY IF EXISTS "Admins can create tokens" ON public.nda_access_tokens;
CREATE POLICY "Admins can create tokens"
ON public.nda_access_tokens
FOR INSERT
TO authenticated
WITH CHECK (get_current_user_role() = 'admin'::user_role);

-- Fix security audit log policies - should be admin only for viewing, but reps/admins can insert
DROP POLICY IF EXISTS "Admins can view audit logs" ON public.security_audit_log;
CREATE POLICY "Admins can view audit logs"
ON public.security_audit_log
FOR SELECT
TO authenticated
USING (get_current_user_role() = 'admin'::user_role);

DROP POLICY IF EXISTS "Admins and reps can insert audit logs" ON public.security_audit_log;
CREATE POLICY "Admins and reps can insert audit logs"
ON public.security_audit_log
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE profiles.user_id = auth.uid() 
    AND profiles.role = ANY (ARRAY['admin'::user_role, 'rep'::user_role])
  )
);

-- Fix failed login attempts policies - should be admin only
DROP POLICY IF EXISTS "Admins can manage failed login attempts" ON public.failed_login_attempts;
CREATE POLICY "Admins can view failed login attempts"
ON public.failed_login_attempts
FOR SELECT
TO authenticated
USING (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Admins can insert failed login attempts"
ON public.failed_login_attempts
FOR INSERT
TO authenticated
WITH CHECK (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Admins can update failed login attempts"
ON public.failed_login_attempts
FOR UPDATE
TO authenticated
USING (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Admins can delete failed login attempts"
ON public.failed_login_attempts
FOR DELETE
TO authenticated
USING (get_current_user_role() = 'admin'::user_role);

-- Fix remaining NDA policies for update/insert/delete
DROP POLICY IF EXISTS "Reps can create NDAs with proper assignment" ON public.ndas;
CREATE POLICY "Reps can create NDAs with proper assignment"
ON public.ndas
FOR INSERT
TO authenticated
WITH CHECK (
  rep_id IN (
    SELECT profiles.id FROM profiles 
    WHERE profiles.user_id = auth.uid() 
    AND profiles.role = ANY (ARRAY['admin'::user_role, 'rep'::user_role])
  )
);

DROP POLICY IF EXISTS "Reps can update only their assigned NDAs" ON public.ndas;
CREATE POLICY "Reps can update only their assigned NDAs"
ON public.ndas
FOR UPDATE
TO authenticated
USING (
  rep_id IN (
    SELECT profiles.id FROM profiles 
    WHERE profiles.user_id = auth.uid() AND profiles.role = 'rep'::user_role
  )
);

DROP POLICY IF EXISTS "Admins can update all NDAs" ON public.ndas;
CREATE POLICY "Admins can update all NDAs"
ON public.ndas
FOR UPDATE
TO authenticated
USING (get_current_user_role() = 'admin'::user_role);

-- Fix remaining profile policies
DROP POLICY IF EXISTS "Users can create their own profile" ON public.profiles;
CREATE POLICY "Users can create their own profile"
ON public.profiles
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can update their own profile (except role)" ON public.profiles;
CREATE POLICY "Users can update their own profile (except role)"
ON public.profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (
  (auth.uid() = user_id) 
  AND (role = (SELECT profiles.role FROM profiles WHERE profiles.user_id = auth.uid()))
);

DROP POLICY IF EXISTS "Admins can update all profiles" ON public.profiles;
CREATE POLICY "Admins can update all profiles"
ON public.profiles
FOR UPDATE
TO authenticated
USING (get_current_user_role() = 'admin'::user_role);

-- Fix remaining nda_access_tokens policies for update/delete
DROP POLICY IF EXISTS "Reps can update tokens for their NDAs" ON public.nda_access_tokens;
CREATE POLICY "Reps can update tokens for their NDAs"
ON public.nda_access_tokens
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM ndas n 
    JOIN profiles p ON p.user_id = auth.uid() 
    WHERE n.id = nda_access_tokens.nda_id 
    AND n.rep_id = p.id 
    AND p.role = 'rep'::user_role
  )
);

DROP POLICY IF EXISTS "Admins can update tokens" ON public.nda_access_tokens;
CREATE POLICY "Admins can update tokens"
ON public.nda_access_tokens
FOR UPDATE
TO authenticated
USING (get_current_user_role() = 'admin'::user_role);

DROP POLICY IF EXISTS "Reps can delete tokens for their NDAs" ON public.nda_access_tokens;
CREATE POLICY "Reps can delete tokens for their NDAs"
ON public.nda_access_tokens
FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM ndas n 
    JOIN profiles p ON p.user_id = auth.uid() 
    WHERE n.id = nda_access_tokens.nda_id 
    AND n.rep_id = p.id 
    AND p.role = 'rep'::user_role
  )
);

DROP POLICY IF EXISTS "Admins can delete tokens" ON public.nda_access_tokens;
CREATE POLICY "Admins can delete tokens"
ON public.nda_access_tokens
FOR DELETE
TO authenticated
USING (get_current_user_role() = 'admin'::user_role);