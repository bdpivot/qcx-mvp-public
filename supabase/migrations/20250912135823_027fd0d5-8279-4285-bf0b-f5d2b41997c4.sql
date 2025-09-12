-- Comprehensive Security Fix: Remove all public policies and ensure authenticated-only access

-- 1. Drop ALL existing conflicting policies on sensitive tables
DROP POLICY IF EXISTS "Admins can manage all tokens" ON public.nda_access_tokens;
DROP POLICY IF EXISTS "Reps can manage their NDA tokens" ON public.nda_access_tokens;
DROP POLICY IF EXISTS "Admins can create tokens" ON public.nda_access_tokens;
DROP POLICY IF EXISTS "Admins can view all tokens" ON public.nda_access_tokens;
DROP POLICY IF EXISTS "Admins can update tokens" ON public.nda_access_tokens;
DROP POLICY IF EXISTS "Admins can delete tokens" ON public.nda_access_tokens;
DROP POLICY IF EXISTS "Reps can create tokens for their NDAs" ON public.nda_access_tokens;
DROP POLICY IF EXISTS "Reps can view tokens for their NDAs" ON public.nda_access_tokens;
DROP POLICY IF EXISTS "Reps can update tokens for their NDAs" ON public.nda_access_tokens;
DROP POLICY IF EXISTS "Reps can delete tokens for their NDAs" ON public.nda_access_tokens;

-- Drop all existing policies on profiles to avoid conflicts
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can create their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile (except role)" ON public.profiles;
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins can update all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Admins can update any profile role" ON public.profiles;
DROP POLICY IF EXISTS "Only admins can update user roles" ON public.profiles;

-- Drop existing policies on security_audit_log
DROP POLICY IF EXISTS "Admins can view audit logs" ON public.security_audit_log;
DROP POLICY IF EXISTS "Admins and reps can insert audit logs" ON public.security_audit_log;

-- Drop existing policies on failed_login_attempts
DROP POLICY IF EXISTS "Admins can view failed login attempts" ON public.failed_login_attempts;
DROP POLICY IF EXISTS "Admins can insert failed login attempts" ON public.failed_login_attempts;
DROP POLICY IF EXISTS "Admins can update failed login attempts" ON public.failed_login_attempts;
DROP POLICY IF EXISTS "Admins can delete failed login attempts" ON public.failed_login_attempts;

-- 2. Create new comprehensive authenticated-only policies

-- NDA Access Tokens - Admin and Rep access only
CREATE POLICY "Authenticated admins can view all nda tokens"
ON public.nda_access_tokens
FOR SELECT
TO authenticated
USING (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Authenticated admins can manage all nda tokens"
ON public.nda_access_tokens
FOR ALL
TO authenticated
USING (get_current_user_role() = 'admin'::user_role)
WITH CHECK (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Authenticated reps can view their nda tokens"
ON public.nda_access_tokens
FOR SELECT
TO authenticated
USING (EXISTS (
  SELECT 1 FROM ndas n
  JOIN profiles p ON p.user_id = auth.uid()
  WHERE n.id = nda_access_tokens.nda_id 
  AND n.rep_id = p.id 
  AND p.role = 'rep'::user_role
));

CREATE POLICY "Authenticated reps can manage their nda tokens"
ON public.nda_access_tokens
FOR ALL
TO authenticated
USING (EXISTS (
  SELECT 1 FROM ndas n
  JOIN profiles p ON p.user_id = auth.uid()
  WHERE n.id = nda_access_tokens.nda_id 
  AND n.rep_id = p.id 
  AND p.role = 'rep'::user_role
))
WITH CHECK (EXISTS (
  SELECT 1 FROM ndas n
  JOIN profiles p ON p.user_id = auth.uid()
  WHERE n.id = nda_access_tokens.nda_id 
  AND n.rep_id = p.id 
  AND p.role = 'rep'::user_role
));

-- Profiles - User and Admin access only
CREATE POLICY "Authenticated users can view their own profile"
ON public.profiles
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

CREATE POLICY "Authenticated users can create their own profile"
ON public.profiles
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Authenticated users can update their own profile (except role)"
ON public.profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (
  auth.uid() = user_id 
  AND role = (SELECT profiles.role FROM profiles WHERE profiles.user_id = auth.uid())
);

CREATE POLICY "Authenticated admins can view all profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Authenticated admins can update all profiles"
ON public.profiles
FOR UPDATE
TO authenticated
USING (get_current_user_role() = 'admin'::user_role)
WITH CHECK (get_current_user_role() = 'admin'::user_role);

-- Security Audit Log - Admin only access, system can insert
CREATE POLICY "Authenticated admins can view audit logs"
ON public.security_audit_log
FOR SELECT
TO authenticated
USING (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Authenticated system can insert audit logs"
ON public.security_audit_log
FOR INSERT
TO authenticated
WITH CHECK (true); -- Allow system logging from authenticated contexts

-- Failed Login Attempts - Admin only
CREATE POLICY "Authenticated admins can view failed login attempts"
ON public.security_audit_log
FOR SELECT
TO authenticated
USING (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Authenticated admins can manage failed login attempts"
ON public.failed_login_attempts
FOR ALL
TO authenticated
USING (get_current_user_role() = 'admin'::user_role)
WITH CHECK (get_current_user_role() = 'admin'::user_role);

-- 3. Ensure all other sensitive tables use authenticated role

-- Update any remaining public policies on quotes
DROP POLICY IF EXISTS "Reps can view their own quotes with audit" ON public.quotes;
DROP POLICY IF EXISTS "Admins can view all quotes with audit" ON public.quotes;
DROP POLICY IF EXISTS "Managers can view quotes requiring approval with audit" ON public.quotes;

CREATE POLICY "Authenticated reps can view their own quotes with audit"
ON public.quotes
FOR SELECT
TO authenticated
USING (
  rep_id IN (
    SELECT profiles.id FROM profiles 
    WHERE profiles.user_id = auth.uid() AND profiles.role = 'rep'::user_role
  ) 
  AND (SELECT log_customer_data_access(quotes.id, 'quote_list_view'::text)) IS NOT NULL
);

CREATE POLICY "Authenticated admins can view all quotes with audit"
ON public.quotes
FOR SELECT
TO authenticated
USING (
  get_current_user_role() = 'admin'::user_role 
  AND (SELECT log_customer_data_access(quotes.id, 'admin_quote_view'::text)) IS NOT NULL
);

CREATE POLICY "Authenticated managers can view quotes requiring approval with audit"
ON public.quotes
FOR SELECT
TO authenticated
USING (
  get_current_user_role() = 'manager'::user_role 
  AND approval_required = true 
  AND manager_can_access_quote(id)
);

-- Update NDAs policies
DROP POLICY IF EXISTS "Reps can view only their assigned NDAs" ON public.ndas;
DROP POLICY IF EXISTS "Admins can view all NDAs" ON public.ndas;

CREATE POLICY "Authenticated reps can view their assigned NDAs"
ON public.ndas
FOR SELECT
TO authenticated
USING (
  rep_id IN (
    SELECT profiles.id FROM profiles 
    WHERE profiles.user_id = auth.uid() AND profiles.role = 'rep'::user_role
  )
);

CREATE POLICY "Authenticated admins can view all NDAs"
ON public.ndas
FOR SELECT
TO authenticated
USING (get_current_user_role() = 'admin'::user_role);