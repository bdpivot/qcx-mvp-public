-- Security Fix: Strengthen company_settings table protection
-- Ensure RLS is enabled (should already be, but double-check)
ALTER TABLE public.company_settings ENABLE ROW LEVEL SECURITY;

-- Drop existing policies to recreate them with enhanced security
DROP POLICY IF EXISTS "Only admins can insert company settings" ON public.company_settings;
DROP POLICY IF EXISTS "Only admins can update company settings" ON public.company_settings;
DROP POLICY IF EXISTS "Only admins can view company settings" ON public.company_settings;

-- Create enhanced RLS policies with additional logging
CREATE POLICY "Strict admin-only INSERT for company settings"
ON public.company_settings
FOR INSERT
TO authenticated
WITH CHECK (
  get_current_user_role() = 'admin'::user_role
);

CREATE POLICY "Strict admin-only UPDATE for company settings"
ON public.company_settings
FOR UPDATE
TO authenticated
USING (get_current_user_role() = 'admin'::user_role)
WITH CHECK (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Strict admin-only SELECT for company settings"
ON public.company_settings
FOR SELECT
TO authenticated
USING (get_current_user_role() = 'admin'::user_role);

-- Explicitly deny DELETE operations (not needed for company settings)
CREATE POLICY "Deny ALL DELETE on company settings"
ON public.company_settings
FOR DELETE
TO authenticated
USING (false);

-- Create secure function for accessing company settings with audit logging
CREATE OR REPLACE FUNCTION public.get_company_settings_secure()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  user_role user_role;
  settings_record record;
  sanitized_settings jsonb;
BEGIN
  -- Verify user is admin
  SELECT get_current_user_role() INTO user_role;
  
  IF user_role != 'admin'::user_role THEN
    -- Log unauthorized access attempt
    INSERT INTO security_audit_log (
      event_type, user_id, resource_type, details, severity
    ) VALUES (
      'unauthorized_company_settings_access',
      auth.uid(),
      'company_settings',
      jsonb_build_object(
        'user_role', user_role,
        'access_denied', true,
        'reason', 'insufficient_permissions'
      ),
      'high'::security_severity
    );
    RAISE EXCEPTION 'Access denied: Only administrators can access company settings';
  END IF;

  -- Get company settings
  SELECT * INTO settings_record FROM company_settings LIMIT 1;
  
  IF settings_record IS NULL THEN
    RAISE EXCEPTION 'Company settings not found';
  END IF;

  -- Log authorized access
  INSERT INTO security_audit_log (
    event_type, user_id, resource_type, resource_id, details, severity
  ) VALUES (
    'company_settings_accessed',
    auth.uid(),
    'company_settings',
    settings_record.id::text,
    jsonb_build_object(
      'user_role', user_role,
      'access_timestamp', now(),
      'settings_accessed', true
    ),
    'medium'::security_severity
  );

  -- Return settings (no need to sanitize since user is admin)
  RETURN row_to_json(settings_record)::jsonb;
END;
$$;

-- Create function for public/customer-safe company info (minimal data only)
CREATE OR REPLACE FUNCTION public.get_public_company_info()
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  settings_record record;
  public_info jsonb;
BEGIN
  -- Get minimal company settings for public use
  SELECT 
    company_name,
    phone_number,
    general_email,
    website_url,
    business_hours,
    physical_address,
    company_logo_url
  INTO settings_record 
  FROM company_settings 
  LIMIT 1;
  
  IF settings_record IS NULL THEN
    RETURN jsonb_build_object(
      'company_name', 'IT Services Company',
      'phone_number', '(555) 123-4567',
      'general_email', 'info@company.com',
      'website_url', 'www.company.com',
      'business_hours', 'Monday - Friday: 9:00 AM - 6:00 PM',
      'physical_address', '123 Business St, City, State 12345'
    );
  END IF;

  -- Build public-safe response (no sensitive business data)
  public_info := jsonb_build_object(
    'company_name', COALESCE(settings_record.company_name, 'IT Services Company'),
    'phone_number', COALESCE(settings_record.phone_number, '(555) 123-4567'),
    'general_email', COALESCE(settings_record.general_email, 'info@company.com'),
    'website_url', COALESCE(settings_record.website_url, 'www.company.com'),
    'business_hours', COALESCE(settings_record.business_hours, 'Monday - Friday: 9:00 AM - 6:00 PM'),
    'physical_address', COALESCE(settings_record.physical_address, '123 Business St, City, State 12345'),
    'company_logo_url', settings_record.company_logo_url
  );

  -- Log public info access (low severity since it's public data)
  INSERT INTO security_audit_log (
    event_type, user_id, resource_type, details, severity
  ) VALUES (
    'public_company_info_accessed',
    auth.uid(),
    'company_info_public',
    jsonb_build_object(
      'access_timestamp', now(),
      'info_type', 'public_only'
    ),
    'low'::security_severity
  );

  RETURN public_info;
END;
$$;

-- Create trigger to log all company_settings access attempts
CREATE OR REPLACE FUNCTION public.log_company_settings_access()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
BEGIN
  -- Log any direct table access (should be rare since we use functions)
  INSERT INTO security_audit_log (
    event_type, user_id, resource_type, resource_id, details, severity
  ) VALUES (
    'direct_company_settings_access',
    auth.uid(),
    'company_settings_direct',
    COALESCE(NEW.id, OLD.id)::text,
    jsonb_build_object(
      'operation', TG_OP,
      'user_role', get_current_user_role(),
      'access_timestamp', now(),
      'table_access', 'direct'
    ),
    'high'::security_severity
  );
  
  RETURN COALESCE(NEW, OLD);
END;
$$;

-- Add trigger for company settings access logging
DROP TRIGGER IF EXISTS log_company_settings_access_trigger ON public.company_settings;
CREATE TRIGGER log_company_settings_access_trigger
  AFTER SELECT OR INSERT OR UPDATE OR DELETE ON public.company_settings
  FOR EACH ROW EXECUTE FUNCTION log_company_settings_access();

-- Revoke any public access that might exist
REVOKE ALL ON public.company_settings FROM public;
REVOKE ALL ON public.company_settings FROM anon;

-- Grant only necessary permissions to authenticated users (RLS will still apply)
GRANT SELECT ON public.company_settings TO authenticated;
GRANT INSERT, UPDATE ON public.company_settings TO authenticated;