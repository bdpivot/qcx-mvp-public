-- Fix security vulnerability: Remove public access and consolidate RLS policies for quotes table

-- Drop duplicate and insecure policies
DROP POLICY IF EXISTS "Admins can view all quotes" ON public.quotes;
DROP POLICY IF EXISTS "Reps can view their own quotes" ON public.quotes;

-- Update remaining policies to use authenticated role instead of public
-- This prevents unauthenticated access attempts

-- Recreate admin policy with proper role restriction
DROP POLICY IF EXISTS "Admins can view all quotes with audit" ON public.quotes;
CREATE POLICY "Admins can view all quotes with audit"
ON public.quotes
FOR SELECT
TO authenticated
USING (
  (get_current_user_role() = 'admin'::user_role)
  AND
  (SELECT log_customer_data_access(id, 'admin_quote_view')) IS NOT NULL
);

-- Recreate rep policy with proper role restriction
DROP POLICY IF EXISTS "Reps can view their own quotes with audit" ON public.quotes;
CREATE POLICY "Reps can view their own quotes with audit" 
ON public.quotes 
FOR SELECT 
TO authenticated
USING (
  (rep_id IN (
    SELECT profiles.id FROM profiles WHERE profiles.user_id = auth.uid() AND profiles.role = 'rep'
  ))
  AND 
  (SELECT log_customer_data_access(id, 'quote_list_view')) IS NOT NULL
);

-- Fix manager policy to ensure proper authentication
DROP POLICY IF EXISTS "Managers can view quotes requiring approval with audit" ON public.quotes;
CREATE POLICY "Managers can view quotes requiring approval with audit"
ON public.quotes
FOR SELECT
TO authenticated
USING (
  (get_current_user_role() = 'manager'::user_role)
  AND (approval_required = true) 
  AND manager_can_access_quote(id)
);

-- Fix insert policy to use authenticated role
DROP POLICY IF EXISTS "Reps and admins can insert quotes" ON public.quotes;
CREATE POLICY "Reps and admins can insert quotes"
ON public.quotes
FOR INSERT
TO authenticated
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE profiles.user_id = auth.uid() 
    AND profiles.role = ANY (ARRAY['admin'::user_role, 'rep'::user_role])
  )
);

-- Ensure update policies are also properly restricted
DROP POLICY IF EXISTS "Reps can update only their own quotes" ON public.quotes;
CREATE POLICY "Reps can update only their own quotes"
ON public.quotes
FOR UPDATE
TO authenticated
USING (
  rep_id IN (
    SELECT profiles.id FROM profiles 
    WHERE profiles.user_id = auth.uid() AND profiles.role = 'rep'::user_role
  )
);

DROP POLICY IF EXISTS "Admins can update all quotes" ON public.quotes;
CREATE POLICY "Admins can update all quotes"
ON public.quotes
FOR UPDATE
TO authenticated
USING (get_current_user_role() = 'admin'::user_role);

-- Also fix similar issues in other sensitive tables

-- Fix NDAs table policies
DROP POLICY IF EXISTS "Reps can view only their assigned NDAs" ON public.ndas;
CREATE POLICY "Reps can view only their assigned NDAs"
ON public.ndas
FOR SELECT
TO authenticated
USING (
  rep_id IN (
    SELECT profiles.id FROM profiles 
    WHERE profiles.user_id = auth.uid() AND profiles.role = 'rep'::user_role
  )
);

DROP POLICY IF EXISTS "Admins can view all NDAs" ON public.ndas;
CREATE POLICY "Admins can view all NDAs"
ON public.ndas
FOR SELECT
TO authenticated
USING (get_current_user_role() = 'admin'::user_role);

-- Fix profiles table policies  
DROP POLICY IF EXISTS "Users can view their own profile" ON public.profiles;
CREATE POLICY "Users can view their own profile"
ON public.profiles
FOR SELECT
TO authenticated
USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
CREATE POLICY "Admins can view all profiles"
ON public.profiles
FOR SELECT
TO authenticated
USING (get_current_user_role() = 'admin'::user_role);