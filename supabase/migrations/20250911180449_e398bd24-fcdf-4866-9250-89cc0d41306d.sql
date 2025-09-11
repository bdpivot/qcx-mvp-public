-- Phase 1: Critical Database Security Fixes

-- 1. Fix exposed system tables by restricting access to admin users only
-- Drop the existing policies that allow all users to view system configuration
DROP POLICY IF EXISTS "Users can view roles" ON public.roles;
DROP POLICY IF EXISTS "Users can view permissions" ON public.permissions;  
DROP POLICY IF EXISTS "Users can view role permissions" ON public.role_permissions;

-- Create new restricted policies for system tables
CREATE POLICY "Only admins can view roles" ON public.roles
FOR SELECT USING (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Only admins can view permissions" ON public.permissions
FOR SELECT USING (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Only admins can view role permissions" ON public.role_permissions  
FOR SELECT USING (get_current_user_role() = 'admin'::user_role);

-- 2. Add role change auditing functionality
-- Create function to log role changes
CREATE OR REPLACE FUNCTION public.log_role_change()
RETURNS TRIGGER AS $$
BEGIN
  -- Log role assignments
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.security_audit_log (
      event_type,
      user_id,
      resource_type,
      resource_id,
      details
    ) VALUES (
      'role_assigned',
      auth.uid(),
      'user_role',
      NEW.user_id::text,
      jsonb_build_object(
        'new_role', NEW.role,
        'assigned_by', auth.uid(),
        'assigned_at', NEW.updated_at
      )
    );
    RETURN NEW;
  END IF;

  -- Log role changes  
  IF TG_OP = 'UPDATE' AND OLD.role IS DISTINCT FROM NEW.role THEN
    INSERT INTO public.security_audit_log (
      event_type,
      user_id, 
      resource_type,
      resource_id,
      details
    ) VALUES (
      'role_changed',
      auth.uid(),
      'user_role', 
      NEW.user_id::text,
      jsonb_build_object(
        'old_role', OLD.role,
        'new_role', NEW.role,
        'changed_by', auth.uid(),
        'changed_at', NEW.updated_at
      )
    );
    RETURN NEW;
  END IF;

  -- Log role removal
  IF TG_OP = 'DELETE' THEN
    INSERT INTO public.security_audit_log (
      event_type,
      user_id,
      resource_type, 
      resource_id,
      details
    ) VALUES (
      'role_removed',
      auth.uid(),
      'user_role',
      OLD.user_id::text,
      jsonb_build_object(
        'removed_role', OLD.role,
        'removed_by', auth.uid(),
        'removed_at', now()
      )
    );
    RETURN OLD;
  END IF;

  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Create trigger for role change auditing on profiles table
DROP TRIGGER IF EXISTS audit_role_changes ON public.profiles;
CREATE TRIGGER audit_role_changes
  AFTER INSERT OR UPDATE OR DELETE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.log_role_change();

-- 3. Add password complexity validation function
CREATE OR REPLACE FUNCTION public.validate_password_complexity(password text)
RETURNS boolean AS $$
BEGIN
  -- Check minimum length (8 characters)
  IF length(password) < 8 THEN
    RETURN false;
  END IF;
  
  -- Check for at least one lowercase letter
  IF NOT password ~ '[a-z]' THEN
    RETURN false;
  END IF;
  
  -- Check for at least one uppercase letter  
  IF NOT password ~ '[A-Z]' THEN
    RETURN false;
  END IF;
  
  -- Check for at least one digit
  IF NOT password ~ '[0-9]' THEN
    RETURN false;
  END IF;
  
  -- Check for at least one special character
  IF NOT password ~ '[!@#$%^&*(),.?":{}|<>]' THEN
    RETURN false;
  END IF;
  
  RETURN true;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 4. Create failed login attempts tracking table
CREATE TABLE IF NOT EXISTS public.failed_login_attempts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email text NOT NULL,
  ip_address inet,
  attempt_count integer NOT NULL DEFAULT 1,
  locked_until timestamp with time zone,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

-- Enable RLS on failed_login_attempts
ALTER TABLE public.failed_login_attempts ENABLE ROW LEVEL SECURITY;

-- Create policies for failed_login_attempts (admin only access)
CREATE POLICY "Admins can manage failed login attempts" ON public.failed_login_attempts
FOR ALL USING (get_current_user_role() = 'admin'::user_role)
WITH CHECK (get_current_user_role() = 'admin'::user_role);

-- Add updated_at trigger for failed_login_attempts
CREATE TRIGGER update_failed_login_attempts_updated_at
  BEFORE UPDATE ON public.failed_login_attempts
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- 5. Create function to check and manage account lockouts
CREATE OR REPLACE FUNCTION public.check_account_lockout(user_email text, user_ip inet DEFAULT NULL)
RETURNS jsonb AS $$
DECLARE
  max_attempts integer := 5;
  lockout_duration interval := '15 minutes';
  current_attempts integer := 0;
  locked_until timestamp with time zone;
  result jsonb;
BEGIN
  -- Get current attempt count and lock status
  SELECT attempt_count, failed_login_attempts.locked_until
  INTO current_attempts, locked_until
  FROM public.failed_login_attempts
  WHERE email = user_email
  ORDER BY created_at DESC
  LIMIT 1;

  -- Check if account is currently locked
  IF locked_until IS NOT NULL AND locked_until > now() THEN
    RETURN jsonb_build_object(
      'is_locked', true,
      'locked_until', locked_until,
      'message', 'Account is temporarily locked due to multiple failed login attempts'
    );
  END IF;

  -- If we have attempts but lock has expired, reset
  IF locked_until IS NOT NULL AND locked_until <= now() THEN
    DELETE FROM public.failed_login_attempts WHERE email = user_email;
    current_attempts := 0;
  END IF;

  RETURN jsonb_build_object(
    'is_locked', false,
    'attempts_remaining', max_attempts - COALESCE(current_attempts, 0),
    'max_attempts', max_attempts
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 6. Create function to record failed login attempt
CREATE OR REPLACE FUNCTION public.record_failed_login(user_email text, user_ip inet DEFAULT NULL)
RETURNS jsonb AS $$
DECLARE
  max_attempts integer := 5;
  lockout_duration interval := '15 minutes';
  current_attempts integer := 0;
  new_lockout_time timestamp with time zone;
BEGIN
  -- Get current attempt count
  SELECT attempt_count INTO current_attempts
  FROM public.failed_login_attempts
  WHERE email = user_email
  ORDER BY created_at DESC
  LIMIT 1;

  current_attempts := COALESCE(current_attempts, 0) + 1;

  -- If this puts us over the limit, calculate lockout time
  IF current_attempts >= max_attempts THEN
    new_lockout_time := now() + lockout_duration;
  END IF;

  -- Insert or update the failed attempt record
  INSERT INTO public.failed_login_attempts (email, ip_address, attempt_count, locked_until)
  VALUES (user_email, user_ip, current_attempts, new_lockout_time)
  ON CONFLICT (email) DO UPDATE SET
    attempt_count = current_attempts,
    locked_until = new_lockout_time,
    updated_at = now();

  -- Log the security event
  INSERT INTO public.security_audit_log (
    event_type,
    resource_type,
    details
  ) VALUES (
    'failed_login_attempt',
    'authentication',
    jsonb_build_object(
      'email', user_email,
      'ip_address', user_ip,
      'attempt_count', current_attempts,
      'locked_until', new_lockout_time
    )
  );

  RETURN jsonb_build_object(
    'attempts_remaining', max_attempts - current_attempts,
    'is_locked', current_attempts >= max_attempts,
    'locked_until', new_lockout_time
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 7. Create function to clear failed login attempts on successful login
CREATE OR REPLACE FUNCTION public.clear_failed_login_attempts(user_email text)
RETURNS void AS $$
BEGIN
  DELETE FROM public.failed_login_attempts WHERE email = user_email;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;