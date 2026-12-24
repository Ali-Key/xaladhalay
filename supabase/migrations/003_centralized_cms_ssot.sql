-- Xaladhalay Institute of Peace Studies and Reconciliation
-- Migration 003: Complete Single Source of Truth (SSOT) CMS Tables
-- Extends 001_initial_schema.sql & 002_user_profiles_rbac.sql so every dynamic
-- website collection (focus areas, FAQs, navigation menus, notifications, and
-- soft-delete columns) is managed strictly from one centralized database.

-- 1. Core Focus Areas (Areas of Focus / Our Work)
CREATE TABLE IF NOT EXISTS public.work_areas (
  slug TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  tagline TEXT NOT NULL,
  overview TEXT NOT NULL,
  mandate_points TEXT[] NOT NULL DEFAULT '{}',
  related_research_category TEXT NOT NULL DEFAULT '',
  icon_name TEXT NOT NULL DEFAULT 'BookOpen',
  display_order INTEGER NOT NULL DEFAULT 0,
  status public.publish_status NOT NULL DEFAULT 'published',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

-- 2. Frequently Asked Questions (FAQ)
CREATE TABLE IF NOT EXISTS public.faqs (
  id TEXT PRIMARY KEY,
  question TEXT NOT NULL,
  answer TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'General',
  sort_order INTEGER NOT NULL DEFAULT 0,
  status public.publish_status NOT NULL DEFAULT 'published',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  deleted_at TIMESTAMPTZ
);

-- 3. Navigation Menus (Header Dropdowns & Footer Columns)
CREATE TABLE IF NOT EXISTS public.navigation_items (
  id TEXT PRIMARY KEY,
  menu_location TEXT NOT NULL CHECK (menu_location IN ('header', 'footer_institution', 'footer_research')),
  parent_id TEXT REFERENCES public.navigation_items(id) ON DELETE CASCADE,
  label TEXT NOT NULL,
  to_path TEXT NOT NULL,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Administrative Notifications
CREATE TABLE IF NOT EXISTS public.notifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  body TEXT NOT NULL DEFAULT '',
  type TEXT NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'submission', 'system', 'security')),
  entity_type TEXT NOT NULL DEFAULT '',
  entity_id TEXT,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Add Soft-Delete Columns Across Core Content Tables
DO $$
DECLARE tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'pages','research_projects','publications','programs','news_articles',
    'events','gallery_items','team_members','media_assets','contact_messages','partnership_inquiries'
  ] LOOP
    EXECUTE format('ALTER TABLE public.%I ADD COLUMN IF NOT EXISTS deleted_at TIMESTAMPTZ', tbl);
  END LOOP;
END $$;

-- 6. Performance Indexes
CREATE INDEX IF NOT EXISTS idx_work_areas_order ON public.work_areas(display_order ASC) WHERE deleted_at IS NULL AND status = 'published';
CREATE INDEX IF NOT EXISTS idx_faqs_order ON public.faqs(sort_order ASC) WHERE deleted_at IS NULL AND status = 'published';
CREATE INDEX IF NOT EXISTS idx_nav_location_order ON public.navigation_items(menu_location, sort_order ASC) WHERE is_active = TRUE;
CREATE INDEX IF NOT EXISTS idx_notifications_unread ON public.notifications(user_id, created_at DESC) WHERE is_read = FALSE;

-- 7. Row Level Security
ALTER TABLE public.work_areas ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.faqs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.navigation_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;

CREATE POLICY "public_read_published_work_areas" ON public.work_areas
  FOR SELECT USING ((status = 'published' AND deleted_at IS NULL) OR public.is_staff(auth.uid()));
CREATE POLICY "editors_manage_work_areas" ON public.work_areas
  FOR ALL USING (public.has_role(auth.uid(), 'super_admin') OR public.has_role(auth.uid(), 'editor'))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin') OR public.has_role(auth.uid(), 'editor'));

CREATE POLICY "public_read_published_faqs" ON public.faqs
  FOR SELECT USING ((status = 'published' AND deleted_at IS NULL) OR public.is_staff(auth.uid()));
CREATE POLICY "editors_manage_faqs" ON public.faqs
  FOR ALL USING (public.has_role(auth.uid(), 'super_admin') OR public.has_role(auth.uid(), 'editor'))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin') OR public.has_role(auth.uid(), 'editor'));

CREATE POLICY "public_read_active_navigation" ON public.navigation_items
  FOR SELECT USING (is_active = TRUE OR public.is_staff(auth.uid()));
CREATE POLICY "admins_manage_navigation" ON public.navigation_items
  FOR ALL USING (public.has_role(auth.uid(), 'super_admin'))
  WITH CHECK (public.has_role(auth.uid(), 'super_admin'));

CREATE POLICY "staff_read_notifications" ON public.notifications
  FOR SELECT USING (user_id = auth.uid() OR (user_id IS NULL AND public.is_staff(auth.uid())));
CREATE POLICY "staff_update_own_notifications" ON public.notifications
  FOR UPDATE USING (user_id = auth.uid() OR (user_id IS NULL AND public.is_staff(auth.uid())))
  WITH CHECK (user_id = auth.uid() OR (user_id IS NULL AND public.is_staff(auth.uid())));
CREATE POLICY "admins_delete_notifications" ON public.notifications
  FOR DELETE USING (public.has_role(auth.uid(), 'super_admin'));

-- 8. Updated-at Maintenance Triggers
DO $$
DECLARE tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY['work_areas','faqs','navigation_items'] LOOP
    EXECUTE format('DROP TRIGGER IF EXISTS trg_%I_updated_at ON public.%I', tbl, tbl);
    EXECUTE format('CREATE TRIGGER trg_%I_updated_at BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.set_updated_at()', tbl, tbl);
  END LOOP;
END $$;
