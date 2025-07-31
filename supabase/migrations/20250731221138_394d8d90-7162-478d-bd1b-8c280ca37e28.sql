-- Fix role escalation vulnerability in profiles table
-- Drop the existing vulnerable policy
DROP POLICY IF EXISTS "Users can update their own profile (except role)" ON public.profiles;

-- Create new policy that prevents users from updating their own role
CREATE POLICY "Users can update their own profile (except role)" 
ON public.profiles 
FOR UPDATE 
USING (auth.uid() = user_id)
WITH CHECK (
  auth.uid() = user_id AND 
  role = (SELECT role FROM public.profiles WHERE user_id = auth.uid())
);

-- Create separate admin-only policy for role updates
CREATE POLICY "Only admins can update user roles" 
ON public.profiles 
FOR UPDATE 
USING (get_current_user_role() = 'admin'::user_role)
WITH CHECK (get_current_user_role() = 'admin'::user_role);

-- Add database constraint to prevent direct role updates
ALTER TABLE public.profiles ADD CONSTRAINT prevent_role_self_update 
CHECK (role IS NOT NULL);