-- Phase 1: Critical Role Security Fixes
-- Drop the existing policy that allows users to update their own profile
DROP POLICY IF EXISTS "Authenticated users can update their own profile (except role)" ON public.profiles;

-- Create a new policy that completely blocks users from changing their own role
CREATE POLICY "Users can update their own profile (except role - strict)" 
ON public.profiles 
FOR UPDATE 
USING (auth.uid() = user_id)
WITH CHECK (
  auth.uid() = user_id 
  AND role = (SELECT role FROM public.profiles WHERE user_id = auth.uid())
);

-- Create a secure function for admin role changes with enhanced logging
CREATE OR REPLACE FUNCTION public.admin_update_user_role(
  target_user_id uuid,
  new_role user_role,
  change_reason text DEFAULT 'Administrative change'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  current_user_role user_role;
  old_role user_role;
  target_profile_id uuid;
BEGIN
  -- Verify current user is admin
  SELECT get_current_user_role() INTO current_user_role;
  IF current_user_role != 'admin'::user_role THEN
    -- Log unauthorized attempt
    INSERT INTO security_audit_log (
      event_type, user_id, resource_type, details
    ) VALUES (
      'unauthorized_role_change_attempt',
      auth.uid(),
      'user_role_change',
      jsonb_build_object(
        'target_user_id', target_user_id,
        'attempted_new_role', new_role,
        'reason', 'insufficient_permissions'
      )
    );
    RAISE EXCEPTION 'Unauthorized: Only admins can change user roles';
  END IF;

  -- Get current role and profile ID
  SELECT role, id INTO old_role, target_profile_id 
  FROM profiles 
  WHERE user_id = target_user_id;
  
  IF target_profile_id IS NULL THEN
    RAISE EXCEPTION 'User profile not found';
  END IF;

  -- Prevent admins from demoting themselves (last admin protection)
  IF target_user_id = auth.uid() AND old_role = 'admin'::user_role AND new_role != 'admin'::user_role THEN
    -- Check if this is the last admin
    IF (SELECT COUNT(*) FROM profiles WHERE role = 'admin'::user_role) <= 1 THEN
      RAISE EXCEPTION 'Cannot demote the last admin user';
    END IF;
  END IF;

  -- Update the role
  UPDATE profiles 
  SET role = new_role, updated_at = now() 
  WHERE user_id = target_user_id;

  -- Enhanced logging
  INSERT INTO security_audit_log (
    event_type, user_id, resource_type, resource_id, details
  ) VALUES (
    'admin_role_change',
    auth.uid(),
    'user_role_change',
    target_user_id::text,
    jsonb_build_object(
      'target_user_id', target_user_id,
      'old_role', old_role,
      'new_role', new_role,
      'changed_by', auth.uid(),
      'change_reason', change_reason,
      'timestamp', now()
    )
  );

  RETURN jsonb_build_object(
    'success', true,
    'old_role', old_role,
    'new_role', new_role,
    'message', 'Role updated successfully'
  );
END;
$$;

-- Phase 2: Enhanced Customer Data Protection
-- Create secure function for quote access with enhanced logging
CREATE OR REPLACE FUNCTION public.secure_get_quote_customer_data(
  quote_uuid uuid,
  access_reason text DEFAULT 'standard_access'
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  user_role user_role;
  quote_record record;
  user_profile_id uuid;
  can_access boolean := false;
BEGIN
  -- Get current user info
  SELECT get_current_user_role() INTO user_role;
  SELECT id INTO user_profile_id FROM profiles WHERE user_id = auth.uid();

  -- Check access permissions
  SELECT * INTO quote_record FROM quotes WHERE id = quote_uuid;
  
  IF quote_record IS NULL THEN
    RAISE EXCEPTION 'Quote not found';
  END IF;

  -- Determine access rights
  IF user_role = 'admin'::user_role THEN
    can_access := true;
  ELSIF user_role = 'manager'::user_role AND quote_record.approval_required = true THEN
    can_access := true;
  ELSIF user_role = 'rep'::user_role AND quote_record.rep_id = user_profile_id THEN
    can_access := true;
  END IF;

  IF NOT can_access THEN
    -- Log unauthorized access attempt
    INSERT INTO security_audit_log (
      event_type, user_id, resource_type, resource_id, details
    ) VALUES (
      'unauthorized_customer_data_access',
      auth.uid(),
      'quote_customer_data',
      quote_uuid::text,
      jsonb_build_object(
        'user_role', user_role,
        'quote_id', quote_uuid,
        'access_reason', access_reason,
        'access_denied', true
      )
    );
    RAISE EXCEPTION 'Access denied to customer data';
  END IF;

  -- Log authorized access
  INSERT INTO security_audit_log (
    event_type, user_id, resource_type, resource_id, details
  ) VALUES (
    'customer_data_access_authorized',
    auth.uid(),
    'quote_customer_data',
    quote_uuid::text,
    jsonb_build_object(
      'user_role', user_role,
      'quote_id', quote_uuid,
      'access_reason', access_reason,
      'customer_data_accessed', jsonb_build_object(
        'company_name_length', length(quote_record.company_name),
        'contact_name_length', length(quote_record.contact_name),
        'has_email', quote_record.contact_email IS NOT NULL
      )
    )
  );

  -- Return customer data based on access level
  RETURN jsonb_build_object(
    'id', quote_record.id,
    'company_name', quote_record.company_name,
    'contact_name', quote_record.contact_name,
    'contact_email', quote_record.contact_email,
    'quote_data', quote_record.quote_data,
    'access_level', user_role,
    'access_timestamp', now()
  );
END;
$$;

-- Enhanced NDA access logging
CREATE OR REPLACE FUNCTION public.log_nda_customer_access(
  nda_uuid uuid,
  access_method text DEFAULT 'direct_query'
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  nda_record record;
  user_role user_role;
BEGIN
  SELECT * INTO nda_record FROM ndas WHERE id = nda_uuid;
  SELECT get_current_user_role() INTO user_role;
  
  INSERT INTO security_audit_log (
    event_type, user_id, resource_type, resource_id, details
  ) VALUES (
    'nda_customer_data_access',
    auth.uid(),
    'nda_customer_data',
    nda_uuid::text,
    jsonb_build_object(
      'nda_id', nda_uuid,
      'user_role', user_role,
      'access_method', access_method,
      'customer_data_accessed', jsonb_build_object(
        'client_name_length', length(nda_record.client_name),
        'client_company_length', length(COALESCE(nda_record.client_company, '')),
        'has_email', nda_record.client_email IS NOT NULL
      ),
      'access_timestamp', now()
    )
  );
END;
$$;

-- Create trigger for NDA access logging
CREATE OR REPLACE FUNCTION public.trigger_log_nda_access()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Only log SELECT operations that access customer data
  IF TG_OP = 'SELECT' THEN
    PERFORM log_nda_customer_access(NEW.id, 'trigger_access');
  END IF;
  
  RETURN COALESCE(NEW, OLD);
END;
$$;

-- Phase 3: Security Monitoring Enhancements
-- Create security event severity levels
CREATE TYPE security_severity AS ENUM ('low', 'medium', 'high', 'critical');

-- Add severity column to security audit log
ALTER TABLE security_audit_log ADD COLUMN IF NOT EXISTS severity security_severity DEFAULT 'medium';

-- Create function to detect suspicious patterns
CREATE OR REPLACE FUNCTION public.detect_security_threats()
RETURNS TABLE(
  threat_type text,
  severity security_severity,
  user_id uuid,
  event_count bigint,
  last_occurrence timestamp with time zone,
  details jsonb
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Detect multiple failed login attempts
  RETURN QUERY
  SELECT 
    'multiple_failed_logins'::text,
    CASE 
      WHEN COUNT(*) >= 10 THEN 'critical'::security_severity
      WHEN COUNT(*) >= 5 THEN 'high'::security_severity
      ELSE 'medium'::security_severity
    END,
    sal.user_id,
    COUNT(*),
    MAX(sal.created_at),
    jsonb_build_object(
      'event_type', 'failed_login_pattern',
      'attempts_in_last_hour', COUNT(*),
      'ip_addresses', array_agg(DISTINCT sal.ip_address::text)
    )
  FROM security_audit_log sal
  WHERE sal.event_type = 'failed_login_attempt'
    AND sal.created_at >= now() - interval '1 hour'
  GROUP BY sal.user_id
  HAVING COUNT(*) >= 3;

  -- Detect role escalation attempts
  RETURN QUERY
  SELECT 
    'unauthorized_role_attempts'::text,
    'high'::security_severity,
    sal.user_id,
    COUNT(*),
    MAX(sal.created_at),
    jsonb_build_object(
      'event_type', 'role_escalation_attempt',
      'attempts_in_last_day', COUNT(*)
    )
  FROM security_audit_log sal
  WHERE sal.event_type IN ('unauthorized_role_change_attempt', 'insufficient_permissions')
    AND sal.created_at >= now() - interval '24 hours'
  GROUP BY sal.user_id
  HAVING COUNT(*) >= 2;

  -- Detect excessive customer data access
  RETURN QUERY
  SELECT 
    'excessive_data_access'::text,
    'medium'::security_severity,
    sal.user_id,
    COUNT(*),
    MAX(sal.created_at),
    jsonb_build_object(
      'event_type', 'suspicious_data_access',
      'customer_data_accesses', COUNT(*)
    )
  FROM security_audit_log sal
  WHERE sal.event_type IN ('customer_data_access', 'nda_customer_data_access')
    AND sal.created_at >= now() - interval '1 hour'
  GROUP BY sal.user_id
  HAVING COUNT(*) >= 20;
END;
$$;