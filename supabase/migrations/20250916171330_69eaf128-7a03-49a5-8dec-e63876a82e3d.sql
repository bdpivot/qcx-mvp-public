-- Fix RLS policies to address security scan findings

-- 1. Fix profiles table RLS policies
-- Drop existing policies that might be too permissive
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Users can view only their own profile" ON public.profiles;

-- Create secure profiles policies
CREATE POLICY "Users can view only their own profile" 
ON public.profiles 
FOR SELECT 
USING (auth.uid() = user_id);

CREATE POLICY "Admins can view all profiles" 
ON public.profiles 
FOR SELECT 
USING (get_current_user_role() = 'admin'::user_role);

-- 2. Fix quotes table RLS policies to protect customer data
-- Drop existing policies that might be too permissive
DROP POLICY IF EXISTS "Admins can view all quotes" ON public.quotes;
DROP POLICY IF EXISTS "Reps can view only their assigned quotes" ON public.quotes;
DROP POLICY IF EXISTS "Managers can view quotes requiring approval only" ON public.quotes;
DROP POLICY IF EXISTS "Authenticated managers can view quotes requiring approval with" ON public.quotes;

-- Create secure quotes policies with proper customer data protection
CREATE POLICY "Admins can view all quotes" 
ON public.quotes 
FOR SELECT 
USING (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Reps can view only their own assigned quotes" 
ON public.quotes 
FOR SELECT 
USING (
  get_current_user_role() = 'rep'::user_role AND 
  rep_id IN (SELECT p.id FROM profiles p WHERE p.user_id = auth.uid())
);

CREATE POLICY "Managers can view quotes requiring approval only" 
ON public.quotes 
FOR SELECT 
USING (
  get_current_user_role() = 'manager'::user_role AND 
  approval_required = true
);

-- 3. Fix ndas table RLS policies to protect client emails
-- Drop existing policies that might be too permissive
DROP POLICY IF EXISTS "Admins can view all NDAs" ON public.ndas;
DROP POLICY IF EXISTS "Reps can view only their assigned NDAs" ON public.ndas;

-- Create secure NDAs policies
CREATE POLICY "Admins can view all NDAs" 
ON public.ndas 
FOR SELECT 
USING (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Reps can view only their own assigned NDAs" 
ON public.ndas 
FOR SELECT 
USING (
  get_current_user_role() = 'rep'::user_role AND 
  rep_id IN (SELECT p.id FROM profiles p WHERE p.user_id = auth.uid())
);

-- 4. Ensure security_audit_log is admin-only
-- Drop existing policies
DROP POLICY IF EXISTS "Only admins can view security audit logs" ON public.security_audit_log;
DROP POLICY IF EXISTS "Authenticated admins can view failed login attempts" ON public.security_audit_log;

-- Create strict admin-only policy for security logs
CREATE POLICY "Only admins can view security audit logs" 
ON public.security_audit_log 
FOR SELECT 
USING (get_current_user_role() = 'admin'::user_role);

-- 5. Ensure failed_login_attempts is admin-only
-- Drop existing policies
DROP POLICY IF EXISTS "Only admins can manage failed login attempts" ON public.failed_login_attempts;

-- Create strict admin-only policy for failed login attempts
CREATE POLICY "Only admins can view failed login attempts" 
ON public.failed_login_attempts 
FOR SELECT 
USING (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Only admins can manage failed login attempts" 
ON public.failed_login_attempts 
FOR ALL
USING (get_current_user_role() = 'admin'::user_role);