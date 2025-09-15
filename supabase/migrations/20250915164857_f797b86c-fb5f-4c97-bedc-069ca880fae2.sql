-- Fix critical RLS policy issues for data security

-- 1. Fix quotes table - ensure only authorized users can access customer data
DROP POLICY IF EXISTS "Authenticated reps can view their own quotes with audit" ON public.quotes;
DROP POLICY IF EXISTS "Authenticated admins can view all quotes with audit" ON public.quotes;
DROP POLICY IF EXISTS "Authenticated managers can view quotes requiring approval with" ON public.quotes;

-- Create secure quotes policies with proper customer data protection
CREATE POLICY "Reps can view only their assigned quotes"
ON public.quotes
FOR SELECT
TO authenticated
USING (
  rep_id IN (
    SELECT p.id FROM profiles p 
    WHERE p.user_id = auth.uid() AND p.role = 'rep'::user_role
  )
);

CREATE POLICY "Admins can view all quotes"
ON public.quotes  
FOR SELECT
TO authenticated
USING (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Managers can view quotes requiring approval only"
ON public.quotes
FOR SELECT  
TO authenticated
USING (
  get_current_user_role() = 'manager'::user_role 
  AND approval_required = true
);

-- 2. Fix NDAs table - ensure only authorized users can access NDA data  
DROP POLICY IF EXISTS "Authenticated reps can view their assigned NDAs" ON public.ndas;
DROP POLICY IF EXISTS "Authenticated admins can view all NDAs" ON public.ndas;

-- Create secure NDA policies
CREATE POLICY "Reps can view only their assigned NDAs"
ON public.ndas
FOR SELECT
TO authenticated  
USING (
  rep_id IN (
    SELECT p.id FROM profiles p
    WHERE p.user_id = auth.uid() AND p.role = 'rep'::user_role  
  )
);

CREATE POLICY "Admins can view all NDAs"
ON public.ndas
FOR SELECT
TO authenticated
USING (get_current_user_role() = 'admin'::user_role);

-- 3. Fix profiles table - ensure users can only see appropriate profiles
DROP POLICY IF EXISTS "Authenticated admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Authenticated users can view their own profile" ON public.profiles;

-- Create secure profile policies
CREATE POLICY "Users can view only their own profile"  
ON public.profiles
FOR SELECT
TO authenticated
USING (user_id = auth.uid());

CREATE POLICY "Admins can view all profiles"
ON public.profiles  
FOR SELECT
TO authenticated
USING (get_current_user_role() = 'admin'::user_role);

-- 4. Add additional security - restrict security audit log access
DROP POLICY IF EXISTS "Authenticated admins can view audit logs" ON public.security_audit_log;

CREATE POLICY "Only admins can view security audit logs"
ON public.security_audit_log
FOR SELECT  
TO authenticated
USING (get_current_user_role() = 'admin'::user_role);

-- 5. Restrict failed login attempts access
DROP POLICY IF EXISTS "Authenticated admins can manage failed login attempts" ON public.failed_login_attempts;

CREATE POLICY "Only admins can manage failed login attempts"
ON public.failed_login_attempts
FOR ALL
TO authenticated  
USING (get_current_user_role() = 'admin'::user_role)
WITH CHECK (get_current_user_role() = 'admin'::user_role);