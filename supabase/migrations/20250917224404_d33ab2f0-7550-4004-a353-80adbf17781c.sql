-- Secure the profiles table to prevent unauthorized access to user personal information

-- Ensure RLS is enabled on profiles table
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

-- Drop existing policies to recreate them with stricter controls
DROP POLICY IF EXISTS "Admins can view all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Authenticated admins can update all profiles" ON public.profiles;
DROP POLICY IF EXISTS "Authenticated users can create their own profile" ON public.profiles;
DROP POLICY IF EXISTS "Users can update their own profile (except role - strict)" ON public.profiles;
DROP POLICY IF EXISTS "Users can view only their own profile" ON public.profiles;

-- Deny all access by default (explicit security)
CREATE POLICY "Deny all anonymous access to profiles"
ON public.profiles
FOR ALL
TO anon
USING (false)
WITH CHECK (false);

-- Allow users to view only their own profile with audit logging
CREATE POLICY "Users can view only their own profile"
ON public.profiles
FOR SELECT
TO authenticated
USING (
  auth.uid() = user_id AND
  -- Log the profile access
  (SELECT log_profile_access(id, 'self_access') IS NOT NULL)
);

-- Allow users to create their own profile during signup
CREATE POLICY "Users can create their own profile"
ON public.profiles
FOR INSERT
TO authenticated
WITH CHECK (auth.uid() = user_id);

-- Allow users to update their own profile (excluding role changes)
CREATE POLICY "Users can update their own profile excluding role"
ON public.profiles
FOR UPDATE
TO authenticated
USING (auth.uid() = user_id)
WITH CHECK (
  auth.uid() = user_id AND
  role = (SELECT role FROM public.profiles WHERE user_id = auth.uid())
);

-- Secure admin access with strict controls and audit logging
CREATE POLICY "Strict admin access to all profiles with audit"
ON public.profiles
FOR SELECT
TO authenticated
USING (
  get_current_user_role() = 'admin'::user_role AND
  -- Log the admin profile access
  (SELECT log_profile_access(id, 'admin_access') IS NOT NULL)
);

-- Admin update with audit logging
CREATE POLICY "Strict admin update with audit"
ON public.profiles
FOR UPDATE
TO authenticated
USING (get_current_user_role() = 'admin'::user_role)
WITH CHECK (get_current_user_role() = 'admin'::user_role);

-- Deny DELETE operations completely for data protection
CREATE POLICY "Deny all DELETE operations on profiles"
ON public.profiles
FOR DELETE
TO authenticated
USING (false);

-- Create secure function for logging profile access
CREATE OR REPLACE FUNCTION public.log_profile_access(profile_uuid uuid, access_type text DEFAULT 'general_access'::text)
RETURNS boolean
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  -- Log the profile access for audit purposes
  INSERT INTO public.security_audit_log (
    event_type,
    user_id,
    resource_type,
    resource_id,
    details,
    severity
  ) VALUES (
    'profile_data_access',
    auth.uid(),
    'user_profile',
    profile_uuid::text,
    jsonb_build_object(
      'profile_id', profile_uuid,
      'access_type', access_type,
      'user_role', get_current_user_role(),
      'access_timestamp', now()
    ),
    CASE 
      WHEN access_type = 'admin_access' THEN 'high'::security_severity
      ELSE 'medium'::security_severity
    END
  );
  
  RETURN true;
END;
$$;

-- Create secure function for admin to get user profiles with proper audit
CREATE OR REPLACE FUNCTION public.get_user_profiles_secure(search_term text DEFAULT ''::text)
RETURNS TABLE(
  id uuid,
  user_id uuid,
  email text,
  full_name text,
  company_name text,
  role user_role,
  created_at timestamp with time zone,
  updated_at timestamp with time zone
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
DECLARE
  current_user_role user_role;
BEGIN
  -- Verify current user is admin
  SELECT get_current_user_role() INTO current_user_role;
  
  IF current_user_role != 'admin'::user_role THEN
    -- Log unauthorized access attempt
    INSERT INTO public.security_audit_log (
      event_type,
      user_id,
      resource_type,
      details,
      severity
    ) VALUES (
      'unauthorized_profile_list_access',
      auth.uid(),
      'user_profiles',
      jsonb_build_object(
        'user_role', current_user_role,
        'access_denied', true,
        'search_term', search_term
      ),
      'high'::security_severity
    );
    RAISE EXCEPTION 'Access denied: Only administrators can access user profiles';
  END IF;

  -- Log authorized admin access
  INSERT INTO public.security_audit_log (
    event_type,
    user_id,
    resource_type,
    details,
    severity
  ) VALUES (
    'admin_profile_list_access',
    auth.uid(),
    'user_profiles',
    jsonb_build_object(
      'user_role', current_user_role,
      'search_term', search_term,
      'access_timestamp', now()
    ),
    'high'::security_severity
  );

  -- Return filtered profiles
  RETURN QUERY
  SELECT 
    p.id,
    p.user_id,
    p.email,
    p.full_name,
    p.company_name,
    p.role,
    p.created_at,
    p.updated_at
  FROM public.profiles p
  WHERE (
    search_term = '' OR
    lower(p.email) LIKE '%' || lower(search_term) || '%' OR
    lower(COALESCE(p.full_name, '')) LIKE '%' || lower(search_term) || '%' OR
    lower(COALESCE(p.company_name, '')) LIKE '%' || lower(search_term) || '%'
  )
  ORDER BY p.created_at DESC;
END;
$$;

-- Create trigger for profile modifications audit
CREATE OR REPLACE FUNCTION public.log_profile_changes()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = 'public'
AS $$
BEGIN
  -- Log profile modifications
  INSERT INTO public.security_audit_log (
    event_type,
    user_id,
    resource_type,
    resource_id,
    details,
    severity
  ) VALUES (
    'profile_modified',
    auth.uid(),
    'user_profile',
    COALESCE(NEW.id, OLD.id)::text,
    jsonb_build_object(
      'operation', TG_OP,
      'user_role', get_current_user_role(),
      'modified_user_id', COALESCE(NEW.user_id, OLD.user_id),
      'old_values', CASE WHEN TG_OP = 'DELETE' THEN row_to_json(OLD) ELSE NULL END,
      'new_values', CASE WHEN TG_OP != 'DELETE' THEN row_to_json(NEW) ELSE NULL END,
      'timestamp', now()
    ),
    'high'::security_severity
  );
  
  RETURN COALESCE(NEW, OLD);
END;
$$;

-- Create trigger for profile changes
CREATE TRIGGER log_profile_changes_trigger
  AFTER INSERT OR UPDATE OR DELETE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.log_profile_changes();