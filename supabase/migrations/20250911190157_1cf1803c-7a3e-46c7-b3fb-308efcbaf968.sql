-- Fix security vulnerability in NDAs table RLS policies
-- Issue: Client email addresses and contact information could be harvested
-- Current policies are not restrictive enough for sensitive client data

-- Drop existing permissive policies and create more restrictive ones
DROP POLICY IF EXISTS "Reps can view their own NDAs" ON public.ndas;
DROP POLICY IF EXISTS "Reps can update their own NDAs" ON public.ndas;
DROP POLICY IF EXISTS "Reps can create NDAs" ON public.ndas;

-- Create new restrictive policies with explicit role checks
CREATE POLICY "Reps can view only their assigned NDAs" 
ON public.ndas 
FOR SELECT 
TO authenticated
USING (
  rep_id IN (
    SELECT profiles.id 
    FROM profiles 
    WHERE profiles.user_id = auth.uid() 
    AND profiles.role = 'rep'::user_role
  )
);

CREATE POLICY "Reps can update only their assigned NDAs" 
ON public.ndas 
FOR UPDATE 
TO authenticated
USING (
  rep_id IN (
    SELECT profiles.id 
    FROM profiles 
    WHERE profiles.user_id = auth.uid() 
    AND profiles.role = 'rep'::user_role
  )
);

CREATE POLICY "Reps can create NDAs with proper assignment" 
ON public.ndas 
FOR INSERT 
TO authenticated
WITH CHECK (
  rep_id IN (
    SELECT profiles.id 
    FROM profiles 
    WHERE profiles.user_id = auth.uid() 
    AND profiles.role = ANY (ARRAY['admin'::user_role, 'rep'::user_role])
  )
);

-- Ensure no one can delete NDAs for audit trail purposes
-- (No DELETE policy = no one can delete)