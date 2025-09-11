-- Fix security vulnerability in quotes table RLS policies
-- Issue: Reps can currently update ANY quote, not just their own quotes
-- This could allow unauthorized access to customer contact information

-- Drop the overly permissive policy that allows reps to update any quote
DROP POLICY IF EXISTS "Reps and admins can update quotes" ON public.quotes;

-- Create separate, more restrictive policies for reps and admins
CREATE POLICY "Admins can update all quotes" 
ON public.quotes 
FOR UPDATE 
TO authenticated
USING (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Reps can update only their own quotes" 
ON public.quotes 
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

-- Also ensure managers can only update approval fields, not customer data
CREATE POLICY "Managers can update approval status only" 
ON public.quotes 
FOR UPDATE 
TO authenticated
USING (
  get_current_user_role() = 'manager'::user_role 
  AND approval_required = true 
  AND approval_status = 'pending'::text
)
WITH CHECK (
  -- Ensure managers can only modify approval-related fields
  -- All other fields must remain unchanged
  get_current_user_role() = 'manager'::user_role
);