-- Create secure function for quote list view with minimal customer data exposure
CREATE OR REPLACE FUNCTION public.get_quotes_list()
RETURNS TABLE(
  id uuid,
  quote_number text,
  company_name_masked text,
  contact_name_masked text,
  total_amount numeric,
  status text,
  created_at timestamp with time zone,
  quote_data jsonb,
  rep_id uuid,
  approval_required boolean,
  approval_status text,
  esign_status text
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Log access attempt for audit purposes
  INSERT INTO security_audit_log (
    event_type,
    user_id,
    resource_type,
    details
  ) VALUES (
    'quotes_list_access',
    auth.uid(),
    'quote_data',
    jsonb_build_object(
      'user_role', get_current_user_role(),
      'access_type', 'list_view',
      'timestamp', now()
    )
  );

  -- Return quotes with masked customer data based on role
  RETURN QUERY
  SELECT 
    q.id,
    q.quote_number,
    CASE 
      WHEN get_current_user_role() = 'admin'::user_role THEN q.company_name
      WHEN get_current_user_role() = 'manager'::user_role AND q.approval_required = true THEN q.company_name
      WHEN get_current_user_role() = 'rep'::user_role AND q.rep_id IN (
        SELECT p.id FROM profiles p WHERE p.user_id = auth.uid()
      ) THEN q.company_name
      ELSE CASE 
        WHEN length(q.company_name) > 0 THEN 
          left(q.company_name, 3) || '****'
        ELSE 'Protected'
      END
    END as company_name_masked,
    CASE 
      WHEN get_current_user_role() = 'admin'::user_role THEN q.contact_name
      WHEN get_current_user_role() = 'manager'::user_role AND q.approval_required = true THEN q.contact_name
      WHEN get_current_user_role() = 'rep'::user_role AND q.rep_id IN (
        SELECT p.id FROM profiles p WHERE p.user_id = auth.uid()
      ) THEN q.contact_name
      ELSE CASE 
        WHEN length(q.contact_name) > 0 THEN 
          left(q.contact_name, 1) || '****'
        ELSE 'Protected'
      END
    END as contact_name_masked,
    q.total_amount,
    q.status,
    q.created_at,
    q.quote_data,
    q.rep_id,
    q.approval_required,
    q.approval_status,
    q.esign_status
  FROM quotes q
  WHERE (
    -- Apply same access control as RLS policies
    get_current_user_role() = 'admin'::user_role OR
    (get_current_user_role() = 'manager'::user_role AND q.approval_required = true) OR  
    (get_current_user_role() = 'rep'::user_role AND q.rep_id IN (
      SELECT p.id FROM profiles p WHERE p.user_id = auth.uid()
    ))
  )
  ORDER BY q.created_at DESC;
END;
$$;

-- Create secure function for getting recent quotes with limited data
CREATE OR REPLACE FUNCTION public.get_recent_quotes_summary(limit_count integer DEFAULT 5)
RETURNS TABLE(
  id uuid,
  quote_number text,
  company_name_masked text,
  total_amount numeric,
  status text,
  created_at timestamp with time zone,
  quote_data jsonb
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  -- Log access attempt
  INSERT INTO security_audit_log (
    event_type,
    user_id,
    resource_type,
    details
  ) VALUES (
    'recent_quotes_access',
    auth.uid(),
    'quote_data',
    jsonb_build_object(
      'user_role', get_current_user_role(),
      'limit_requested', limit_count,
      'timestamp', now()
    )
  );

  -- Return recent quotes with masked data
  RETURN QUERY
  SELECT 
    q.id,
    q.quote_number,
    CASE 
      WHEN get_current_user_role() = 'admin'::user_role THEN q.company_name
      WHEN get_current_user_role() = 'rep'::user_role AND q.rep_id IN (
        SELECT p.id FROM profiles p WHERE p.user_id = auth.uid()
      ) THEN q.company_name
      ELSE left(q.company_name, 3) || '****'
    END as company_name_masked,
    q.total_amount,
    q.status,
    q.created_at,
    q.quote_data
  FROM quotes q
  WHERE (
    get_current_user_role() = 'admin'::user_role OR
    (get_current_user_role() = 'rep'::user_role AND q.rep_id IN (
      SELECT p.id FROM profiles p WHERE p.user_id = auth.uid()
    ))
  )
  ORDER BY q.created_at DESC
  LIMIT limit_count;
END;
$$;