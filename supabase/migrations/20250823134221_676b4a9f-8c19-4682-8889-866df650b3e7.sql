-- Create roles and permissions tables for enhanced role management
CREATE TABLE public.roles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  is_default BOOLEAN NOT NULL DEFAULT false,
  is_system BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  updated_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create permissions table
CREATE TABLE public.permissions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  resource TEXT NOT NULL,
  action TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now()
);

-- Create role permissions junction table
CREATE TABLE public.role_permissions (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  permission_id UUID NOT NULL REFERENCES public.permissions(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(role_id, permission_id)
);

-- Create user roles table to replace the enum in profiles
CREATE TABLE public.user_roles (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_id UUID NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  assigned_by UUID REFERENCES public.profiles(id),
  assigned_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
  UNIQUE(user_id, role_id)
);

-- Enable RLS
ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

-- RLS Policies for roles
CREATE POLICY "Admins can manage all roles" ON public.roles
  FOR ALL USING (get_current_user_role() = 'admin'::user_role)
  WITH CHECK (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Users can view roles" ON public.roles
  FOR SELECT USING (true);

-- RLS Policies for permissions
CREATE POLICY "Admins can manage all permissions" ON public.permissions
  FOR ALL USING (get_current_user_role() = 'admin'::user_role)
  WITH CHECK (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Users can view permissions" ON public.permissions
  FOR SELECT USING (true);

-- RLS Policies for role_permissions
CREATE POLICY "Admins can manage role permissions" ON public.role_permissions
  FOR ALL USING (get_current_user_role() = 'admin'::user_role)
  WITH CHECK (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Users can view role permissions" ON public.role_permissions
  FOR SELECT USING (true);

-- RLS Policies for user_roles
CREATE POLICY "Admins can manage user roles" ON public.user_roles
  FOR ALL USING (get_current_user_role() = 'admin'::user_role)
  WITH CHECK (get_current_user_role() = 'admin'::user_role);

CREATE POLICY "Users can view their own roles" ON public.user_roles
  FOR SELECT USING (user_id IN (SELECT id FROM public.profiles WHERE user_id = auth.uid()));

-- Insert default roles
INSERT INTO public.roles (name, description, is_default, is_system) VALUES
  ('admin', 'Full system administrator with all permissions', false, true),
  ('rep', 'Sales representative with quote and NDA management access', true, true),
  ('customer', 'Basic customer access', false, true);

-- Insert default permissions
INSERT INTO public.permissions (name, description, resource, action) VALUES
  ('users.view', 'View user profiles', 'users', 'view'),
  ('users.create', 'Create new users', 'users', 'create'),
  ('users.update', 'Update user profiles', 'users', 'update'),
  ('users.delete', 'Delete users', 'users', 'delete'),
  ('roles.view', 'View roles', 'roles', 'view'),
  ('roles.create', 'Create new roles', 'roles', 'create'),
  ('roles.update', 'Update roles', 'roles', 'update'),
  ('roles.delete', 'Delete roles', 'roles', 'delete'),
  ('quotes.view', 'View quotes', 'quotes', 'view'),
  ('quotes.create', 'Create quotes', 'quotes', 'create'),
  ('quotes.update', 'Update quotes', 'quotes', 'update'),
  ('quotes.send', 'Send quotes for signature', 'quotes', 'send'),
  ('ndas.view', 'View NDAs', 'ndas', 'view'),
  ('ndas.create', 'Create NDAs', 'ndas', 'create'),
  ('ndas.update', 'Update NDAs', 'ndas', 'update'),
  ('ndas.send', 'Send NDAs for signature', 'ndas', 'send'),
  ('audit.view', 'View audit logs', 'audit', 'view'),
  ('settings.view', 'View company settings', 'settings', 'view'),
  ('settings.update', 'Update company settings', 'settings', 'update');

-- Assign permissions to roles
INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r, public.permissions p
WHERE r.name = 'admin'; -- Admin gets all permissions

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r, public.permissions p
WHERE r.name = 'rep' AND p.name IN (
  'quotes.view', 'quotes.create', 'quotes.update', 'quotes.send',
  'ndas.view', 'ndas.create', 'ndas.update', 'ndas.send',
  'users.view'
);

INSERT INTO public.role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM public.roles r, public.permissions p
WHERE r.name = 'customer' AND p.name IN (
  'quotes.view', 'ndas.view'
);

-- Migrate existing user roles from profiles to user_roles table
INSERT INTO public.user_roles (user_id, role_id)
SELECT p.id, r.id
FROM public.profiles p
JOIN public.roles r ON r.name = p.role::text
WHERE NOT EXISTS (
  SELECT 1 FROM public.user_roles ur 
  WHERE ur.user_id = p.id AND ur.role_id = r.id
);

-- Create function to check user permissions
CREATE OR REPLACE FUNCTION public.has_permission(_user_id UUID, _permission TEXT)
RETURNS BOOLEAN
LANGUAGE SQL
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM user_roles ur
    JOIN role_permissions rp ON rp.role_id = ur.role_id
    JOIN permissions p ON p.id = rp.permission_id
    WHERE ur.user_id = _user_id AND p.name = _permission
  );
$$;

-- Add triggers for updated_at
CREATE TRIGGER update_roles_updated_at
  BEFORE UPDATE ON public.roles
  FOR EACH ROW
  EXECUTE FUNCTION public.update_updated_at_column();

-- Add indexes for performance
CREATE INDEX idx_user_roles_user_id ON public.user_roles(user_id);
CREATE INDEX idx_user_roles_role_id ON public.user_roles(role_id);
CREATE INDEX idx_role_permissions_role_id ON public.role_permissions(role_id);
CREATE INDEX idx_role_permissions_permission_id ON public.role_permissions(permission_id);