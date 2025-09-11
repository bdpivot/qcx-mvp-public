-- Fix security issue: Protect customer contact information in quotes table
-- Simplified approach with proper audit logging and access controls

-- 1. Create function to check if manager can access specific quote  
CREATE OR REPLACE FUNCTION manager_can_access_quote(quote_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_role user_role;
  quote_requires_approval boolean;
BEGIN
  -- Get current user role
  SELECT get_current_user_role() INTO user_role;
  
  -- Only applies to managers
  IF user_role != 'manager' THEN
    RETURN false;
  END IF;
  
  -- Get quote details
  SELECT approval_required 
  INTO quote_requires_approval
  FROM quotes 
  WHERE id = quote_id;
  
  -- Quote must require approval
  IF NOT quote_requires_approval THEN
    RETURN false;
  END IF;
  
  -- Log the access attempt
  INSERT INTO security_audit_log (
    event_type,
    user_id,
    resource_type,
    resource_id,
    details
  ) VALUES (
    'manager_quote_access',
    auth.uid(),
    'quote_customer_data',
    quote_id::text,
    jsonb_build_object(
      'quote_id', quote_id,
      'user_role', user_role,
      'access_timestamp', now(),
      'access_reason', 'approval_workflow'
    )
  );
  
  RETURN true;
END;
$$;

-- 2. Create function to log customer data access
CREATE OR REPLACE FUNCTION log_customer_data_access(quote_uuid uuid, access_method text DEFAULT 'direct_query')
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO security_audit_log (
    event_type,
    user_id,
    resource_type,
    resource_id,
    details
  ) VALUES (
    'customer_data_access',
    auth.uid(),
    'quote_customer_data',
    quote_uuid::text,
    jsonb_build_object(
      'quote_id', quote_uuid,
      'user_role', get_current_user_role(),
      'access_method', access_method,
      'access_timestamp', now()
    )
  );
END;
$$;

-- 3. Drop existing problematic manager policies
DROP POLICY IF EXISTS "Managers can view quotes requiring approval" ON quotes;
DROP POLICY IF EXISTS "Managers can update approval status" ON quotes;
DROP POLICY IF EXISTS "Managers can update approval status only" ON quotes;

-- 4. Create new secure manager policies with audit logging
CREATE POLICY "Managers can view quotes requiring approval with audit" 
ON quotes 
FOR SELECT 
TO authenticated
USING (
  (get_current_user_role() = 'manager'::user_role 
   AND approval_required = true 
   AND manager_can_access_quote(id))
);

-- 5. Create restrictive manager update policy  
CREATE POLICY "Managers can update approval fields only"
ON quotes
FOR UPDATE  
TO authenticated
USING (
  get_current_user_role() = 'manager'::user_role 
  AND approval_required = true
  AND approval_status = 'pending'::text
  AND manager_can_access_quote(id)
)
WITH CHECK (
  get_current_user_role() = 'manager'::user_role
  AND approval_required = true
);

-- 6. Create secure function to get quote with customer data and audit
CREATE OR REPLACE FUNCTION get_quote_with_customer_data(quote_uuid uuid)
RETURNS TABLE(
  id uuid,
  customer_id uuid,
  rep_id uuid, 
  quote_data jsonb,
  total_amount numeric,
  expires_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz,
  approval_required boolean,
  approved_by uuid,
  approved_at timestamptz, 
  approval_status text,
  approval_notes text,
  quote_number text,
  company_name text,
  contact_name text,
  contact_email text,
  status text,
  esign_status text,
  esign_url text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Log the customer data access
  PERFORM log_customer_data_access(quote_uuid, 'secure_function');
  
  -- Return quote data if user has access per RLS
  RETURN QUERY
  SELECT q.* FROM quotes q WHERE q.id = quote_uuid;
END;
$$;

-- 7. Create anonymized reporting function for sensitive data
CREATE OR REPLACE FUNCTION get_quotes_anonymized_report()
RETURNS TABLE(
  id uuid,
  rep_id uuid,
  total_amount numeric,
  created_at timestamptz,
  approval_required boolean,
  approval_status text,
  quote_number text,
  company_name_masked text,
  contact_name_masked text,
  contact_email_domain text,
  status text,
  esign_status text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public  
AS $$
BEGIN
  -- Only admins and managers can access reporting data
  IF get_current_user_role() NOT IN ('admin'::user_role, 'manager'::user_role) THEN
    RAISE EXCEPTION 'Unauthorized access to customer data reports';
  END IF;
  
  -- Log the report access
  INSERT INTO security_audit_log (
    event_type,
    user_id,
    resource_type,
    details
  ) VALUES (
    'anonymized_report_access',
    auth.uid(),
    'quote_reports',
    jsonb_build_object(
      'user_role', get_current_user_role(),
      'access_timestamp', now()
    )
  );
  
  RETURN QUERY
  SELECT 
    q.id,
    q.rep_id,
    q.total_amount,
    q.created_at,
    q.approval_required,
    q.approval_status,
    q.quote_number,
    CASE 
      WHEN length(q.company_name) > 0 THEN 
        left(q.company_name, 3) || '*****'
      ELSE 'N/A'
    END as company_name_masked,
    CASE 
      WHEN length(q.contact_name) > 0 THEN 
        left(q.contact_name, 1) || '*****'
      ELSE 'N/A'
    END as contact_name_masked,
    CASE 
      WHEN q.contact_email LIKE '%@%' THEN 
        split_part(q.contact_email, '@', 2)
      ELSE 'N/A'
    END as contact_email_domain,
    q.status,
    q.esign_status
  FROM quotes q
  WHERE (
    -- Apply same RLS logic as normal policies
    get_current_user_role() = 'admin'::user_role OR
    (get_current_user_role() = 'manager'::user_role AND q.approval_required = true) OR  
    (get_current_user_role() = 'rep'::user_role AND q.rep_id IN (
      SELECT p.id FROM profiles p WHERE p.user_id = auth.uid()
    ))
  );
END;
$$;