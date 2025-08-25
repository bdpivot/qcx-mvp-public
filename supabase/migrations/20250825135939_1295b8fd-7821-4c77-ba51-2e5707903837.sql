-- Allow managers to view and manage active quote templates
CREATE POLICY "Managers can view active templates"
ON public.quote_templates
FOR SELECT
TO authenticated
USING ((is_active = true) AND (get_current_user_role() = 'manager'::user_role));

CREATE POLICY "Managers can create quote templates"
ON public.quote_templates
FOR INSERT
TO authenticated
WITH CHECK (get_current_user_role() = 'manager'::user_role);

CREATE POLICY "Managers can update quote templates"
ON public.quote_templates
FOR UPDATE
TO authenticated
USING (get_current_user_role() = 'manager'::user_role)
WITH CHECK (get_current_user_role() = 'manager'::user_role);

CREATE POLICY "Managers can delete quote templates"
ON public.quote_templates
FOR DELETE
TO authenticated
USING (get_current_user_role() = 'manager'::user_role);