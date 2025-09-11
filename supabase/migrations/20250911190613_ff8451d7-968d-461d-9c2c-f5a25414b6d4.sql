-- Create time tracking table for managed services
CREATE TABLE IF NOT EXISTS public.service_time_tracking (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES public.products(id) ON DELETE CASCADE,
  month_year DATE NOT NULL, -- First day of the month for time tracking
  hours_spent DECIMAL(10,2) NOT NULL DEFAULT 0,
  labor_cost_per_hour DECIMAL(10,2) NOT NULL DEFAULT 75.00, -- Default hourly rate
  total_labor_cost DECIMAL(10,2) GENERATED ALWAYS AS (hours_spent * labor_cost_per_hour) STORED,
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT now(),
  
  -- Ensure one record per product per month
  UNIQUE(product_id, month_year)
);

-- Enable RLS
ALTER TABLE public.service_time_tracking ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Admins can manage all time tracking" 
ON public.service_time_tracking 
FOR ALL 
TO authenticated
USING (get_current_user_role() = 'admin'::user_role)
WITH CHECK (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Reps can view time tracking" 
ON public.service_time_tracking 
FOR SELECT 
TO authenticated
USING (get_current_user_role() = ANY (ARRAY['admin'::user_role, 'rep'::user_role]));

-- Add trigger for updating timestamps
CREATE TRIGGER update_service_time_tracking_updated_at
BEFORE UPDATE ON public.service_time_tracking
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create indexes for performance
CREATE INDEX idx_service_time_tracking_product_id ON public.service_time_tracking(product_id);
CREATE INDEX idx_service_time_tracking_month_year ON public.service_time_tracking(month_year);
CREATE INDEX idx_service_time_tracking_created_by ON public.service_time_tracking(created_by);