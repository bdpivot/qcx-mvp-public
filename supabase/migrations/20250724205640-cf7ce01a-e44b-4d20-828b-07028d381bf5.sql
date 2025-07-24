-- Create quote templates table
CREATE TABLE public.quote_templates (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT,
  category TEXT NOT NULL DEFAULT 'general',
  is_active BOOLEAN NOT NULL DEFAULT true,
  default_values JSONB NOT NULL DEFAULT '{}',
  template_items JSONB NOT NULL DEFAULT '[]',
  created_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS
ALTER TABLE public.quote_templates ENABLE ROW LEVEL SECURITY;

-- Create policies
CREATE POLICY "Admins can manage all quote templates" 
ON public.quote_templates 
FOR ALL 
USING (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Reps can view active templates" 
ON public.quote_templates 
FOR SELECT 
USING (is_active = true AND get_current_user_role() = ANY (ARRAY['admin'::user_role, 'rep'::user_role]));

-- Create trigger for automatic timestamp updates
CREATE TRIGGER update_quote_templates_updated_at
BEFORE UPDATE ON public.quote_templates
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Create product categories table for better organization
CREATE TABLE public.product_categories (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  sort_order INTEGER DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on product categories
ALTER TABLE public.product_categories ENABLE ROW LEVEL SECURITY;

-- Create policies for product categories
CREATE POLICY "Admins can manage product categories" 
ON public.product_categories 
FOR ALL 
USING (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Reps can view active categories" 
ON public.product_categories 
FOR SELECT 
USING (is_active = true AND get_current_user_role() = ANY (ARRAY['admin'::user_role, 'rep'::user_role]));

-- Create products table for better product management
CREATE TABLE public.products (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  category_id UUID REFERENCES public.product_categories(id),
  name TEXT NOT NULL,
  description TEXT,
  unit_price NUMERIC(10,2),
  unit_cost NUMERIC(10,2),
  margin_percent NUMERIC(5,2),
  microsoft_name TEXT,
  primary_vendor TEXT,
  pricing_model TEXT,
  is_managed BOOLEAN DEFAULT false,
  is_product BOOLEAN DEFAULT true,
  is_active BOOLEAN NOT NULL DEFAULT true,
  sort_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Enable RLS on products
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;

-- Create policies for products
CREATE POLICY "Admins can manage all products" 
ON public.products 
FOR ALL 
USING (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Reps can view active products" 
ON public.products 
FOR SELECT 
USING (is_active = true AND get_current_user_role() = ANY (ARRAY['admin'::user_role, 'rep'::user_role]));

-- Add triggers for timestamp updates
CREATE TRIGGER update_product_categories_updated_at
BEFORE UPDATE ON public.product_categories
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

CREATE TRIGGER update_products_updated_at
BEFORE UPDATE ON public.products
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- Insert default product categories
INSERT INTO public.product_categories (name, description, sort_order) VALUES
('NOAH Complete Care', 'Comprehensive managed services', 1),
('NOAH Products', 'NOAH proprietary products and services', 2),
('Microsoft', 'Microsoft licensing and products', 3),
('Hardware', 'Physical hardware and devices', 4),
('Professional Services', 'One-time professional services', 5),
('Other', 'Miscellaneous products and services', 99);

-- Insert some default products for each category
INSERT INTO public.products (category_id, name, description, unit_price, unit_cost, margin_percent, is_managed, is_product) 
SELECT 
  c.id,
  p.name,
  p.description,
  p.unit_price,
  p.unit_cost,
  p.margin_percent,
  p.is_managed,
  p.is_product
FROM public.product_categories c
CROSS JOIN (
  VALUES 
    ('NOAH Complete Care', 'NOAH Complete Care - Per User', 'Comprehensive managed services per user', 150.00, 100.00, 33.33, true, false),
    ('NOAH Products', 'NOAH Backup Solution', 'Enterprise backup solution', 25.00, 15.00, 40.00, false, true),
    ('NOAH Products', 'NOAH Security Suite', 'Advanced security package', 45.00, 25.00, 44.44, false, true),
    ('Microsoft', 'Microsoft 365 Business Premium', 'Microsoft 365 Business Premium license', 22.00, 17.60, 20.00, false, true),
    ('Microsoft', 'Microsoft 365 E3', 'Microsoft 365 E3 license', 36.00, 28.80, 20.00, false, true),
    ('Hardware', 'Dell OptiPlex Desktop', 'Standard business desktop', 800.00, 600.00, 25.00, false, true),
    ('Professional Services', 'Network Assessment', 'Comprehensive network evaluation', 2500.00, 1500.00, 40.00, false, false)
) AS p(category_name, name, description, unit_price, unit_cost, margin_percent, is_managed, is_product)
WHERE c.name = p.category_name;