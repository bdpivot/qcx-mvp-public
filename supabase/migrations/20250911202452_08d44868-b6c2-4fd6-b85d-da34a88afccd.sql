-- Add audit logging trigger for quotes table to automatically log when customer data is accessed
CREATE OR REPLACE FUNCTION public.log_quote_access()
RETURNS TRIGGER AS $$
BEGIN
  -- Only log SELECT operations that access customer data
  IF TG_OP = 'SELECT' THEN
    -- Log the access attempt with customer data details
    INSERT INTO public.security_audit_log (
      event_type,
      user_id,
      resource_type,
      resource_id,
      details
    ) VALUES (
      'customer_data_access',
      auth.uid(),
      'quote',
      NEW.id::text,
      jsonb_build_object(
        'quote_id', NEW.id,
        'company_name_accessed', (NEW.company_name IS NOT NULL),
        'contact_email_accessed', (NEW.contact_email IS NOT NULL),
        'contact_name_accessed', (NEW.contact_name IS NOT NULL),
        'access_timestamp', now(),
        'user_role', get_current_user_role()
      )
    );
  END IF;
  
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- Apply the audit trigger to the quotes table
-- Note: We use AFTER SELECT triggers are not supported in PostgreSQL
-- Instead, we'll enhance the RLS policies to include audit logging

-- Create a more secure RLS policy that includes audit logging for customer data access
DROP POLICY IF EXISTS "Reps can view their own quotes with audit" ON public.quotes;
CREATE POLICY "Reps can view their own quotes with audit" 
ON public.quotes 
FOR SELECT 
USING (
  (rep_id IN (
    SELECT profiles.id FROM profiles WHERE profiles.user_id = auth.uid() AND profiles.role = 'rep'
  ))
  AND 
  -- Log customer data access when reps view quotes
  (SELECT log_customer_data_access(id, 'quote_list_view')) IS NOT NULL
);

-- Update admin policy to include audit logging
DROP POLICY IF EXISTS "Admins can view all quotes with audit" ON public.quotes;
CREATE POLICY "Admins can view all quotes with audit"
ON public.quotes
FOR SELECT
USING (
  (get_current_user_role() = 'admin'::user_role)
  AND
  -- Log customer data access when admins view quotes  
  (SELECT log_customer_data_access(id, 'admin_quote_view')) IS NOT NULL
);