-- Add manager role to the user_role enum
ALTER TYPE user_role ADD VALUE 'manager';

-- Add approval-related fields to quotes table
ALTER TABLE quotes 
ADD COLUMN approval_required boolean DEFAULT false,
ADD COLUMN approval_status text DEFAULT 'pending',
ADD COLUMN approved_by uuid REFERENCES profiles(id),
ADD COLUMN approved_at timestamp with time zone,
ADD COLUMN approval_notes text;

-- Add order form graphic and approval settings to company_settings
ALTER TABLE company_settings 
ADD COLUMN order_form_graphic_url text,
ADD COLUMN approval_threshold numeric DEFAULT 5000,
ADD COLUMN enable_approval_workflow boolean DEFAULT true;

-- Create storage bucket for order form graphics
INSERT INTO storage.buckets (id, name, public) VALUES ('order-graphics', 'order-graphics', true);

-- Create storage policies for order form graphics
CREATE POLICY "Order form graphics are publicly viewable"
ON storage.objects FOR SELECT
USING (bucket_id = 'order-graphics');

CREATE POLICY "Admins can upload order form graphics"
ON storage.objects FOR INSERT
WITH CHECK (bucket_id = 'order-graphics' AND get_current_user_role() = 'admin');

CREATE POLICY "Admins can update order form graphics"
ON storage.objects FOR UPDATE
USING (bucket_id = 'order-graphics' AND get_current_user_role() = 'admin');

CREATE POLICY "Admins can delete order form graphics"
ON storage.objects FOR DELETE
USING (bucket_id = 'order-graphics' AND get_current_user_role() = 'admin');

-- Update quotes RLS policies to handle manager approval
CREATE POLICY "Managers can view quotes requiring approval"
ON quotes FOR SELECT
USING (get_current_user_role() = 'manager' AND approval_required = true);

CREATE POLICY "Managers can update approval status"
ON quotes FOR UPDATE
USING (
  get_current_user_role() = 'manager' 
  AND approval_required = true 
  AND approval_status = 'pending'
);