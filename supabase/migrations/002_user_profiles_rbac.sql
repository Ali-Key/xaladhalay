-- Xaladhalay Institute: Extended User Accounts, Profiles & Fine-Grained RBAC
-- Mirrors the active server-side SQLite schema for PostgreSQL / Supabase deployments.

CREATE TABLE IF NOT EXISTS public.roles (
  slug TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  is_admin_tier BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS public.permissions (
  slug TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  category TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS public.role_permissions (
  role_slug TEXT NOT NULL REFERENCES public.roles(slug) ON DELETE CASCADE,
  permission_slug TEXT NOT NULL REFERENCES public.permissions(slug) ON DELETE CASCADE,
  PRIMARY KEY (role_slug, permission_slug)
);

-- Extend profiles with individual user account metadata (no privilege escalation allowed)
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS username TEXT UNIQUE,
  ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS country TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS city TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS organization TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS position TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS avatar_url TEXT,
  ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'deactivated')),
  ADD COLUMN IF NOT EXISTS email_verified BOOLEAN NOT NULL DEFAULT FALSE,
  ADD COLUMN IF NOT EXISTS pending_email TEXT;

ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;

-- Enforce least-privilege read access on role metadata
CREATE POLICY "staff_read_roles" ON public.roles
  FOR SELECT USING (public.is_staff(auth.uid()));

CREATE POLICY "staff_read_permissions" ON public.permissions
  FOR SELECT USING (public.is_staff(auth.uid()));

CREATE POLICY "super_admin_manage_role_permissions" ON public.role_permissions
  FOR ALL USING (public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'));

-- Keep own-profile updates strictly separate from roles and status columns
CREATE OR REPLACE FUNCTION public.guard_profile_immutable_columns()
RETURNS TRIGGER AS $$
BEGIN
  IF NOT public.has_role(auth.uid(), 'super_admin') THEN
    IF NEW.status IS DISTINCT FROM OLD.status
       OR NEW.email_verified IS DISTINCT FROM OLD.email_verified THEN
      RAISE EXCEPTION 'Only Super Administrators may change account status or verification flags.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, pg_temp;

DROP TRIGGER IF EXISTS trg_guard_profile_immutable_columns ON public.profiles;
CREATE TRIGGER trg_guard_profile_immutable_columns
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.guard_profile_immutable_columns();
