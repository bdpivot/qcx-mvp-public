-- 1) Client Types for targeting packages (e.g., Fully Managed, Co-Managed)
CREATE TABLE IF NOT EXISTS public.client_types (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.client_types ENABLE ROW LEVEL SECURITY;

-- Admins manage, reps can view active
DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'client_types' AND policyname = 'Admins can manage client types'
  ) THEN
    CREATE POLICY "Admins can manage client types"
    ON public.client_types
    FOR ALL
    USING (get_current_user_role() = 'admin'::user_role)
    WITH CHECK (get_current_user_role() = 'admin'::user_role);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'client_types' AND policyname = 'Reps can view active client types'
  ) THEN
    CREATE POLICY "Reps can view active client types"
    ON public.client_types
    FOR SELECT
    USING (is_active = true AND get_current_user_role() = ANY (ARRAY['admin'::user_role, 'rep'::user_role]));
  END IF;
END $$;

DROP TRIGGER IF EXISTS update_client_types_updated_at ON public.client_types;
CREATE TRIGGER update_client_types_updated_at
BEFORE UPDATE ON public.client_types
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- 2) Packages table
CREATE TABLE IF NOT EXISTS public.packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  description text,
  client_type_id uuid NOT NULL REFERENCES public.client_types(id) ON DELETE RESTRICT,
  is_active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_packages_client_type_id ON public.packages(client_type_id);

ALTER TABLE public.packages ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'packages' AND policyname = 'Admins can manage packages'
  ) THEN
    CREATE POLICY "Admins can manage packages"
    ON public.packages
    FOR ALL
    USING (get_current_user_role() = 'admin'::user_role)
    WITH CHECK (get_current_user_role() = 'admin'::user_role);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'packages' AND policyname = 'Reps can view active packages'
  ) THEN
    CREATE POLICY "Reps can view active packages"
    ON public.packages
    FOR SELECT
    USING (is_active = true AND get_current_user_role() = ANY (ARRAY['admin'::user_role, 'rep'::user_role]));
  END IF;
END $$;

DROP TRIGGER IF EXISTS update_packages_updated_at ON public.packages;
CREATE TRIGGER update_packages_updated_at
BEFORE UPDATE ON public.packages
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();

-- 3) Package Items: define which products are required/optional and how quantities are derived
-- quantity_source: users, servers, sites, devices, mailboxes, fixed
CREATE TABLE IF NOT EXISTS public.package_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  package_id uuid NOT NULL REFERENCES public.packages(id) ON DELETE CASCADE,
  product_id uuid NOT NULL REFERENCES public.products(id) ON DELETE RESTRICT,
  is_required boolean NOT NULL DEFAULT true,
  quantity_source text NOT NULL DEFAULT 'users',
  quantity_multiplier numeric NOT NULL DEFAULT 1,
  fixed_quantity integer,
  setup_fee numeric,
  sort_order integer DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT package_items_quantity_source_check CHECK (quantity_source IN ('users','servers','sites','devices','mailboxes','fixed')),
  UNIQUE (package_id, product_id)
);

CREATE INDEX IF NOT EXISTS idx_package_items_package_id ON public.package_items(package_id);
CREATE INDEX IF NOT EXISTS idx_package_items_product_id ON public.package_items(product_id);

ALTER TABLE public.package_items ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'package_items' AND policyname = 'Admins can manage package items'
  ) THEN
    CREATE POLICY "Admins can manage package items"
    ON public.package_items
    FOR ALL
    USING (get_current_user_role() = 'admin'::user_role)
    WITH CHECK (get_current_user_role() = 'admin'::user_role);
  END IF;
END $$;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE schemaname = 'public' AND tablename = 'package_items' AND policyname = 'Reps can view items for active packages'
  ) THEN
    CREATE POLICY "Reps can view items for active packages"
    ON public.package_items
    FOR SELECT
    USING (
      EXISTS (
        SELECT 1 FROM public.packages p
        WHERE p.id = package_items.package_id
          AND p.is_active = true
          AND get_current_user_role() = ANY (ARRAY['admin'::user_role, 'rep'::user_role])
      )
    );
  END IF;
END $$;

DROP TRIGGER IF EXISTS update_package_items_updated_at ON public.package_items;
CREATE TRIGGER update_package_items_updated_at
BEFORE UPDATE ON public.package_items
FOR EACH ROW
EXECUTE FUNCTION public.update_updated_at_column();
