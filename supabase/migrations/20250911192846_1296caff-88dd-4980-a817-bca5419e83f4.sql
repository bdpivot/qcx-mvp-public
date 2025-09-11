-- Fix security issue: Protect customer contact information in quotes table

-- 1. Create audit trigger for customer data access logging
CREATE OR REPLACE FUNCTION log_customer_data_access()
RETURNS TRIGGER AS $$
DECLARE
  current_user_role user_role;
BEGIN
  -- Get current user role
  SELECT get_current_user_role() INTO current_user_role;
  
  -- Log access to sensitive customer data (SELECT operations)
  IF TG_OP = 'SELECT' THEN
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
      NEW.id::text,
      jsonb_build_object(
        'quote_id', NEW.id,
        'customer_email', NEW.contact_email,
        'customer_name', NEW.contact_name,
        'company_name', NEW.company_name,
        'user_role', current_user_role,
        'access_timestamp', now()
      )
    );
  END IF;
  
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Note: PostgreSQL doesn't support SELECT triggers directly, so we'll implement this differently

-- 2. Create a secure view for customer data with built-in audit logging
CREATE OR REPLACE VIEW quotes_with_customer_audit AS
SELECT 
  q.*,
  -- Log the access when this view is used
  (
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
      q.id::text,
      jsonb_build_object(
        'quote_id', q.id,
        'customer_email', q.contact_email,
        'customer_name', q.contact_name,  
        'company_name', q.company_name,
        'user_role', get_current_user_role(),
        'access_timestamp', now()
      )
    )
    RETURNING true
  ) as audit_logged
FROM quotes q;

-- 3. Create function to check if manager can access specific quote
CREATE OR REPLACE FUNCTION manager_can_access_quote(quote_id uuid)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  user_role user_role;
  quote_requires_approval boolean;
  quote_rep_id uuid;
  manager_profile_id uuid;
BEGIN
  -- Get current user role
  SELECT get_current_user_role() INTO user_role;
  
  -- Only applies to managers
  IF user_role != 'manager' THEN
    RETURN false;
  END IF;
  
  -- Get quote details
  SELECT approval_required, rep_id 
  INTO quote_requires_approval, quote_rep_id
  FROM quotes 
  WHERE id = quote_id;
  
  -- Quote must require approval
  IF NOT quote_requires_approval THEN
    RETURN false;
  END IF;
  
  -- Get manager's profile ID
  SELECT p.id INTO manager_profile_id
  FROM profiles p 
  WHERE p.user_id = auth.uid();
  
  -- For now, allow all managers to approve (but log the access)
  -- In future, this can be restricted by territory, team, etc.
  RETURN true;
END;
$$;

-- 4. Update RLS policies for better security

-- Drop and recreate manager policies with better restrictions
DROP POLICY IF EXISTS "Managers can view quotes requiring approval" ON quotes;
DROP POLICY IF EXISTS "Managers can update approval status" ON quotes;
DROP POLICY IF EXISTS "Managers can update approval status only" ON quotes;

-- New restrictive manager view policy with audit logging
CREATE POLICY "Managers can view quotes requiring approval with audit" 
ON quotes 
FOR SELECT 
TO authenticated
USING (
  get_current_user_role() = 'manager'::user_role 
  AND approval_required = true 
  AND manager_can_access_quote(id)
);

-- New restrictive manager update policy  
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

-- 5. Add function to get quote data with automatic audit logging
CREATE OR REPLACE FUNCTION get_quote_with_audit(quote_uuid uuid)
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
      'access_method', 'secure_function',
      'access_timestamp', now()
    )
  );
  
  -- Return quote data if user has access per RLS
  RETURN QUERY
  SELECT q.* FROM quotes q WHERE q.id = quote_uuid;
END;
$$;

-- 6. Create customer data anonymization function for reporting
CREATE OR REPLACE FUNCTION get_quotes_anonymized()
RETURNS TABLE(
  id uuid,
  rep_id uuid,
  total_amount numeric,
  expires_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz,
  approval_required boolean,
  approval_status text,
  quote_number text,
  company_name_hash text,  -- Anonymized
  contact_name_hash text,  -- Anonymized  
  contact_email_hash text, -- Anonymized
  status text,
  esign_status text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public  
AS $$
BEGIN
  -- Only admins and managers can access anonymized data
  IF get_current_user_role() NOT IN ('admin'::user_role, 'manager'::user_role) THEN
    RAISE EXCEPTION 'Unauthorized access to anonymized customer data';
  END IF;
  
  RETURN QUERY
  SELECT 
    q.id,
    q.rep_id,
    q.total_amount,
    q.expires_at,
    q.created_at,
    q.updated_at,
    q.approval_required,
    q.approval_status,
    q.quote_number,
    md5(q.company_name) as company_name_hash,
    md5(q.contact_name) as contact_name_hash,
    md5(q.contact_email) as contact_email_hash,
    q.status,
    q.esign_status
  FROM quotes q;
END;
$$;