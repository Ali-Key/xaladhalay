-- ============================================================================
-- Xaladhalay Institute — ALL-IN-ONE Supabase PostgreSQL Setup + Complete Seed
-- Paste this entire file into Supabase Dashboard -> SQL Editor -> Run.
-- Combines 001_initial_schema.sql + 002_user_profiles_rbac.sql
--        + 003_centralized_cms_ssot.sql + 004_seed_all_data.sql
-- ============================================================================

-- Xaladhalay Institute of Peace Studies and Reconciliation
-- Production PostgreSQL / Supabase Migration (001_initial_schema.sql)
-- Covers all 17 core tables, foreign keys, unique slugs, indexes, and RLS policies.

create extension if not exists "pgcrypto";

-- 1. Enums
do $$ begin
  create type app_role as enum ('super_admin', 'editor', 'contributor');
exception when duplicate_object then null; end $$;

do $$ begin
  create type publish_status as enum ('draft', 'in_review', 'published', 'archived');
exception when duplicate_object then null; end $$;

do $$ begin
  create type research_status as enum ('ongoing', 'completed');
exception when duplicate_object then null; end $$;

-- 2. Profiles & User Roles
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  full_name text not null,
  title text,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  role app_role not null,
  assigned_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  unique (user_id, role)
);

-- Security-definer role helpers (fixed search_path & active-user check)
create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer
set search_path = public, pg_temp as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.profiles p on p.id = ur.user_id
    where ur.user_id = _user_id
      and ur.role = _role
      and p.active = true
  );
$$;

create or replace function public.is_staff(_user_id uuid)
returns boolean language sql stable security definer
set search_path = public, pg_temp as $$
  select exists (
    select 1
    from public.user_roles ur
    join public.profiles p on p.id = ur.user_id
    where ur.user_id = _user_id
      and p.active = true
  );
$$;

-- 3. Website Pages
create table if not exists public.pages (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  short_description text not null default '',
  content text not null default '',
  featured_image text,
  seo_title text,
  meta_description text,
  status publish_status not null default 'draft',
  updated_by uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Research Categories & Projects
create table if not exists public.research_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.research_projects (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  category_id uuid references public.research_categories(id) on delete set null,
  project_status research_status not null default 'ongoing',
  publish_status publish_status not null default 'draft',
  region text not null default '',
  phase_label text not null default '',
  summary text not null default '',
  description text not null default '',
  objectives text[] not null default '{}',
  methodology text not null default '',
  lead_unit text not null default '',
  start_year text not null,
  image_url text,
  image_alt text,
  document_url text,
  document_name text,
  featured boolean not null default false,
  author_id uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 5. Publication Categories & Publications
create table if not exists public.publication_categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  slug text not null unique,
  created_at timestamptz not null default now()
);

create table if not exists public.publications (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  author text not null,
  abstract text not null default '',
  publication_date date not null default current_date,
  category_id uuid references public.publication_categories(id) on delete set null,
  cover_image text,
  pdf_url text,
  pdf_file_name text,
  pages integer,
  status publish_status not null default 'draft',
  featured boolean not null default false,
  author_id uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. Programs
create table if not exists public.programs (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  summary text not null default '',
  description text not null default '',
  objectives text[] not null default '{}',
  activities text[] not null default '{}',
  image_url text,
  image_alt text,
  start_date date,
  end_date date,
  program_status text not null default 'active' check (program_status in ('active', 'planned', 'completed')),
  publish_status publish_status not null default 'draft',
  featured boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 7. News Articles
create table if not exists public.news_articles (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  summary text not null default '',
  content text not null default '',
  featured_image text,
  featured_image_alt text,
  author text not null,
  category text not null,
  tags text[] not null default '{}',
  publication_date date not null default current_date,
  status publish_status not null default 'draft',
  seo_title text,
  meta_description text,
  author_id uuid references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 8. Events
create table if not exists public.events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  description text not null default '',
  venue text not null default '',
  event_date date not null,
  event_time text not null default '',
  featured_image text,
  registration_info text not null default '',
  event_status text not null default 'upcoming' check (event_status in ('upcoming', 'past', 'cancelled')),
  publish_status publish_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 9. Gallery & Media Assets
create table if not exists public.gallery_items (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  media_type text not null check (media_type in ('image', 'video')),
  url text not null check (url ~ '^(https://|/|data:image/)'),
  caption text not null default '',
  alt_text text not null default '',
  category text not null default 'General',
  sort_order integer not null default 0,
  status publish_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.media_assets (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  file_name text not null,
  mime_type text not null check (mime_type in ('image/jpeg', 'image/png', 'image/webp', 'application/pdf')),
  size_bytes bigint not null check (size_bytes > 0 and size_bytes <= 5242880),
  url text not null check (url ~ '^(https://|/)'),
  category text not null default 'General',
  alt_text text not null default '',
  caption text not null default '',
  uploaded_by uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

-- 10. Team Members
create table if not exists public.team_members (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  position text not null,
  unit text not null default '',
  biography text not null default '',
  photo_url text,
  profile_notes text not null default '',
  display_order integer not null default 0,
  status publish_status not null default 'draft',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 11. Contact Messages & Partnership Inquiries (bounded lengths mitigate DoS)
create table if not exists public.contact_messages (
  id uuid primary key default gen_random_uuid(),
  sender_name text not null check (char_length(sender_name) between 2 and 120),
  email text not null check (char_length(email) between 5 and 254),
  subject text not null check (char_length(subject) between 3 and 200),
  message text not null check (char_length(message) between 10 and 5000),
  is_read boolean not null default false,
  is_archived boolean not null default false,
  submitted_at timestamptz not null default now()
);

create table if not exists public.partnership_inquiries (
  id uuid primary key default gen_random_uuid(),
  organization text not null check (char_length(organization) between 2 and 160),
  contact_person text not null check (char_length(contact_person) between 2 and 120),
  email text not null check (char_length(email) between 5 and 254),
  inquiry_type text not null check (inquiry_type in ('Academic Partnership', 'Policy Collaboration', 'Community Dialogue', 'Research Grant', 'Media & Press')),
  message text not null check (char_length(message) between 10 and 5000),
  status text not null default 'new' check (status in ('new', 'in_review', 'responded', 'archived')),
  internal_notes text not null default '' check (char_length(internal_notes) <= 5000),
  submitted_at timestamptz not null default now()
);

-- 12. Site Settings & Audit Logs
create table if not exists public.site_settings (
  id integer primary key check (id = 1),
  institution_name text not null,
  short_name text not null,
  tagline text not null default '',
  logo_url text,
  location text not null default 'Mogadishu, Somalia',
  email text not null,
  phone text not null,
  website text not null,
  footer_description text not null default '',
  default_seo_title text,
  default_meta_description text,
  social_links jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  actor_name text not null,
  actor_role text not null,
  action text not null,
  entity_type text not null,
  entity_id text,
  summary text not null,
  created_at timestamptz not null default now()
);

-- Performance Indexes (FKs, partial published indexes, sort orders, & full-text search)
create index if not exists idx_user_roles_user on public.user_roles(user_id);

create index if not exists idx_pages_published on public.pages(slug) where status = 'published';

create index if not exists idx_research_slug on public.research_projects(slug);
create index if not exists idx_research_category on public.research_projects(category_id);
create index if not exists idx_research_published_featured
  on public.research_projects(featured desc, created_at desc)
  where publish_status = 'published';
create index if not exists idx_research_status_pub
  on public.research_projects(project_status, publish_status);
create index if not exists idx_research_search_gin
  on public.research_projects
  using gin (to_tsvector('english', coalesce(title, '') || ' ' || coalesce(summary, '') || ' ' || coalesce(region, '')));

create index if not exists idx_publications_slug on public.publications(slug);
create index if not exists idx_publications_category on public.publications(category_id);
create index if not exists idx_publications_published_date
  on public.publications(publication_date desc)
  where status = 'published';
create index if not exists idx_publications_search_gin
  on public.publications
  using gin (to_tsvector('english', coalesce(title, '') || ' ' || coalesce(abstract, '') || ' ' || coalesce(author, '')));

create index if not exists idx_programs_published_featured
  on public.programs(featured desc, updated_at desc)
  where publish_status = 'published';

create index if not exists idx_news_slug on public.news_articles(slug);
create index if not exists idx_news_published_date
  on public.news_articles(publication_date desc)
  where status = 'published';

create index if not exists idx_events_date on public.events(event_date);
create index if not exists idx_events_upcoming_published
  on public.events(event_date asc)
  where publish_status = 'published' and event_status = 'upcoming';

create index if not exists idx_gallery_published_order
  on public.gallery_items(sort_order asc)
  where status = 'published';
create index if not exists idx_team_published_order
  on public.team_members(display_order asc)
  where status = 'published';
create index if not exists idx_media_created on public.media_assets(created_at desc);

create index if not exists idx_contact_unread
  on public.contact_messages(submitted_at desc)
  where is_read = false and is_archived = false;
create index if not exists idx_inquiries_status on public.partnership_inquiries(status, submitted_at desc);
create index if not exists idx_audit_created on public.audit_logs(created_at desc);

-- Enable Row Level Security across all tables
alter table public.profiles enable row level security;
alter table public.user_roles enable row level security;
alter table public.pages enable row level security;
alter table public.research_categories enable row level security;
alter table public.research_projects enable row level security;
alter table public.publication_categories enable row level security;
alter table public.publications enable row level security;
alter table public.programs enable row level security;
alter table public.news_articles enable row level security;
alter table public.events enable row level security;
alter table public.gallery_items enable row level security;
alter table public.media_assets enable row level security;
alter table public.team_members enable row level security;
alter table public.contact_messages enable row level security;
alter table public.partnership_inquiries enable row level security;
alter table public.site_settings enable row level security;
alter table public.audit_logs enable row level security;

-- Public Read Policies (published records only)
create policy "public_read_published_pages" on public.pages for select using (status = 'published' or public.is_staff(auth.uid()));
create policy "public_read_research_cats" on public.research_categories for select using (true);
create policy "public_read_published_research" on public.research_projects for select using (publish_status = 'published' or public.is_staff(auth.uid()));
create policy "public_read_pub_cats" on public.publication_categories for select using (true);
create policy "public_read_published_pubs" on public.publications for select using (status = 'published' or public.is_staff(auth.uid()));
create policy "public_read_published_programs" on public.programs for select using (publish_status = 'published' or public.is_staff(auth.uid()));
create policy "public_read_published_news" on public.news_articles for select using (status = 'published' or public.is_staff(auth.uid()));
create policy "public_read_published_events" on public.events for select using (publish_status = 'published' or public.is_staff(auth.uid()));
create policy "public_read_published_gallery" on public.gallery_items for select using (status = 'published' or public.is_staff(auth.uid()));
create policy "public_read_published_team" on public.team_members for select using (status = 'published' or public.is_staff(auth.uid()));
create policy "public_read_settings" on public.site_settings for select using (true);

-- Public Form Insert Policies
create policy "public_submit_contact" on public.contact_messages for insert with check (true);
create policy "public_submit_inquiry" on public.partnership_inquiries for insert with check (true);

-- Profiles Policies (missing previously: locked users out under RLS)
create policy "users_read_own_profile" on public.profiles
  for select using (id = auth.uid() or public.has_role(auth.uid(), 'super_admin'));
create policy "users_update_own_profile" on public.profiles
  for update using (id = auth.uid()) with check (id = auth.uid());
create policy "super_admin_manage_profiles" on public.profiles
  for all using (public.has_role(auth.uid(), 'super_admin'))
  with check (public.has_role(auth.uid(), 'super_admin'));

-- Privileged Admin / Editor / Contributor Policies (least-privilege RBAC)
create policy "super_admin_manage_roles" on public.user_roles
  for all using (public.has_role(auth.uid(), 'super_admin'))
  with check (public.has_role(auth.uid(), 'super_admin'));

create policy "editors_manage_pages" on public.pages
  for all using (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor'))
  with check (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor'));

-- Research: contributors can insert/update drafts only; editors/admins publish & delete
create policy "contributors_insert_research_draft" on public.research_projects
  for insert with check (public.is_staff(auth.uid()) and (publish_status <> 'published' or public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor')));
create policy "contributors_update_research_draft" on public.research_projects
  for update using (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor') or (author_id = auth.uid() and publish_status <> 'published'))
  with check (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor') or (author_id = auth.uid() and publish_status <> 'published'));
create policy "editors_delete_research" on public.research_projects
  for delete using (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor'));

-- Publications: contributors cannot delete or self-publish
create policy "contributors_insert_pub_draft" on public.publications
  for insert with check (public.is_staff(auth.uid()) and (status <> 'published' or public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor')));
create policy "contributors_update_pub_draft" on public.publications
  for update using (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor') or (author_id = auth.uid() and status <> 'published'))
  with check (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor') or (author_id = auth.uid() and status <> 'published'));
create policy "editors_delete_publications" on public.publications
  for delete using (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor'));

create policy "editors_manage_programs" on public.programs
  for all using (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor'))
  with check (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor'));

-- News: contributors cannot delete or self-publish
create policy "contributors_insert_news_draft" on public.news_articles
  for insert with check (public.is_staff(auth.uid()) and (status <> 'published' or public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor')));
create policy "contributors_update_news_draft" on public.news_articles
  for update using (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor') or (author_id = auth.uid() and status <> 'published'))
  with check (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor') or (author_id = auth.uid() and status <> 'published'));
create policy "editors_delete_news" on public.news_articles
  for delete using (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor'));

create policy "editors_manage_events" on public.events
  for all using (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor'))
  with check (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor'));
create policy "editors_manage_gallery" on public.gallery_items
  for all using (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor'))
  with check (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor'));
create policy "staff_insert_media" on public.media_assets
  for insert with check (public.is_staff(auth.uid()) and uploaded_by = auth.uid());
create policy "editors_update_media" on public.media_assets
  for update using (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor'))
  with check (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor'));
create policy "editors_delete_media" on public.media_assets
  for delete using (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor'));
create policy "editors_manage_team" on public.team_members
  for all using (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor'))
  with check (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor'));

create policy "staff_read_messages" on public.contact_messages for select using (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor'));
create policy "staff_update_messages" on public.contact_messages for update using (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor'));
create policy "staff_delete_messages" on public.contact_messages for delete using (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor'));
create policy "staff_read_inquiries" on public.partnership_inquiries for select using (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor'));
create policy "staff_update_inquiries" on public.partnership_inquiries for update using (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor'));
create policy "staff_delete_inquiries" on public.partnership_inquiries for delete using (public.has_role(auth.uid(), 'super_admin') or public.has_role(auth.uid(), 'editor'));
create policy "super_admin_settings" on public.site_settings
  for update using (public.has_role(auth.uid(), 'super_admin'))
  with check (public.has_role(auth.uid(), 'super_admin'));
create policy "super_admin_audit_read" on public.audit_logs for select using (public.has_role(auth.uid(), 'super_admin'));
create policy "staff_audit_insert" on public.audit_logs
  for insert with check (public.is_staff(auth.uid()) and actor_id = auth.uid());

-- Prevent non-admin users from altering their own active flag or email
create or replace function public.prevent_self_privilege_change()
returns trigger language plpgsql
set search_path = public, pg_temp as $$
begin
  if not public.has_role(auth.uid(), 'super_admin') then
    if new.active is distinct from old.active or new.email is distinct from old.email then
      raise exception 'Only a Super Administrator can modify account active status or email.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_profiles_guard_self on public.profiles;
create trigger trg_profiles_guard_self
  before update on public.profiles
  for each row execute function public.prevent_self_privilege_change();

-- Automatic updated_at maintenance trigger (pinned search_path)
create or replace function public.set_updated_at()
returns trigger language plpgsql
set search_path = public, pg_temp as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

do $$
declare tbl text;
begin
  foreach tbl in array array[
    'profiles','pages','research_projects','publications','programs','news_articles','events','gallery_items','team_members','site_settings'
  ] loop
    execute format('drop trigger if exists trg_%I_updated_at on public.%I', tbl, tbl);
    execute format('create trigger trg_%I_updated_at before update on public.%I for each row execute function public.set_updated_at()', tbl, tbl);
  end loop;
end $$;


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


-- Xaladhalay Institute of Peace Studies and Reconciliation
-- Migration 004: Complete Centralized Data Seed (exported from SQLite SSOT)
-- Generated at: 2026-12-24T08:46:47.165Z
-- Idempotent: safe to re-run without duplicating records.
-- Security: does NOT export password hashes, salts, or session tokens.

BEGIN;

-- ==================== ROLES (5) ====================
INSERT INTO public.roles (slug, name, description, is_admin_tier) VALUES ('admin', 'Admin', 'Authorised administrative functions including user records, profiles, content, and reports.', TRUE) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description, is_admin_tier = EXCLUDED.is_admin_tier;
INSERT INTO public.roles (slug, name, description, is_admin_tier) VALUES ('contributor', 'Contributor', 'Draft and submit content records for editorial review without publishing or admin user access.', TRUE) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description, is_admin_tier = EXCLUDED.is_admin_tier;
INSERT INTO public.roles (slug, name, description, is_admin_tier) VALUES ('editor', 'Editor', 'Editorial review, publishing, and content management across institutional modules.', TRUE) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description, is_admin_tier = EXCLUDED.is_admin_tier;
INSERT INTO public.roles (slug, name, description, is_admin_tier) VALUES ('super_admin', 'Super Admin', 'Complete system administration, role management, institutional settings, and audit logs.', TRUE) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description, is_admin_tier = EXCLUDED.is_admin_tier;
INSERT INTO public.roles (slug, name, description, is_admin_tier) VALUES ('user', 'Client / User', 'Standard registered account with access strictly limited to own dashboard and profile.', FALSE) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description, is_admin_tier = EXCLUDED.is_admin_tier;

-- ==================== PERMISSIONS (11) ====================
INSERT INTO public.permissions (slug, label, category) VALUES ('delete_content', 'Delete Content', 'Content') ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, category = EXCLUDED.category;
INSERT INTO public.permissions (slug, label, category) VALUES ('manage_admins', 'Manage Administrators', 'Administration') ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, category = EXCLUDED.category;
INSERT INTO public.permissions (slug, label, category) VALUES ('manage_content', 'Create & Edit Content', 'Content') ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, category = EXCLUDED.category;
INSERT INTO public.permissions (slug, label, category) VALUES ('manage_inquiries', 'Manage Messages & Inquiries', 'Operations') ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, category = EXCLUDED.category;
INSERT INTO public.permissions (slug, label, category) VALUES ('manage_profiles', 'Manage User Profiles', 'Users & Profiles') ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, category = EXCLUDED.category;
INSERT INTO public.permissions (slug, label, category) VALUES ('manage_roles', 'Manage Roles & Permissions', 'Administration') ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, category = EXCLUDED.category;
INSERT INTO public.permissions (slug, label, category) VALUES ('manage_settings', 'Manage Site Settings', 'Administration') ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, category = EXCLUDED.category;
INSERT INTO public.permissions (slug, label, category) VALUES ('manage_users', 'Manage User Accounts', 'Users & Profiles') ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, category = EXCLUDED.category;
INSERT INTO public.permissions (slug, label, category) VALUES ('publish_content', 'Publish Content', 'Content') ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, category = EXCLUDED.category;
INSERT INTO public.permissions (slug, label, category) VALUES ('view_audit_logs', 'View Audit Logs', 'Administration') ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, category = EXCLUDED.category;
INSERT INTO public.permissions (slug, label, category) VALUES ('view_reports', 'View Reports & Analytics', 'Users & Profiles') ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, category = EXCLUDED.category;

-- ==================== ROLE PERMISSIONS (23) ====================
INSERT INTO public.role_permissions (role_slug, permission_slug) VALUES ('admin', 'delete_content') ON CONFLICT (role_slug, permission_slug) DO NOTHING;
INSERT INTO public.role_permissions (role_slug, permission_slug) VALUES ('admin', 'manage_content') ON CONFLICT (role_slug, permission_slug) DO NOTHING;
INSERT INTO public.role_permissions (role_slug, permission_slug) VALUES ('admin', 'manage_inquiries') ON CONFLICT (role_slug, permission_slug) DO NOTHING;
INSERT INTO public.role_permissions (role_slug, permission_slug) VALUES ('admin', 'manage_profiles') ON CONFLICT (role_slug, permission_slug) DO NOTHING;
INSERT INTO public.role_permissions (role_slug, permission_slug) VALUES ('admin', 'manage_users') ON CONFLICT (role_slug, permission_slug) DO NOTHING;
INSERT INTO public.role_permissions (role_slug, permission_slug) VALUES ('admin', 'publish_content') ON CONFLICT (role_slug, permission_slug) DO NOTHING;
INSERT INTO public.role_permissions (role_slug, permission_slug) VALUES ('admin', 'view_reports') ON CONFLICT (role_slug, permission_slug) DO NOTHING;
INSERT INTO public.role_permissions (role_slug, permission_slug) VALUES ('contributor', 'manage_content') ON CONFLICT (role_slug, permission_slug) DO NOTHING;
INSERT INTO public.role_permissions (role_slug, permission_slug) VALUES ('editor', 'delete_content') ON CONFLICT (role_slug, permission_slug) DO NOTHING;
INSERT INTO public.role_permissions (role_slug, permission_slug) VALUES ('editor', 'manage_content') ON CONFLICT (role_slug, permission_slug) DO NOTHING;
INSERT INTO public.role_permissions (role_slug, permission_slug) VALUES ('editor', 'manage_inquiries') ON CONFLICT (role_slug, permission_slug) DO NOTHING;
INSERT INTO public.role_permissions (role_slug, permission_slug) VALUES ('editor', 'publish_content') ON CONFLICT (role_slug, permission_slug) DO NOTHING;
INSERT INTO public.role_permissions (role_slug, permission_slug) VALUES ('super_admin', 'delete_content') ON CONFLICT (role_slug, permission_slug) DO NOTHING;
INSERT INTO public.role_permissions (role_slug, permission_slug) VALUES ('super_admin', 'manage_admins') ON CONFLICT (role_slug, permission_slug) DO NOTHING;
INSERT INTO public.role_permissions (role_slug, permission_slug) VALUES ('super_admin', 'manage_content') ON CONFLICT (role_slug, permission_slug) DO NOTHING;
INSERT INTO public.role_permissions (role_slug, permission_slug) VALUES ('super_admin', 'manage_inquiries') ON CONFLICT (role_slug, permission_slug) DO NOTHING;
INSERT INTO public.role_permissions (role_slug, permission_slug) VALUES ('super_admin', 'manage_profiles') ON CONFLICT (role_slug, permission_slug) DO NOTHING;
INSERT INTO public.role_permissions (role_slug, permission_slug) VALUES ('super_admin', 'manage_roles') ON CONFLICT (role_slug, permission_slug) DO NOTHING;
INSERT INTO public.role_permissions (role_slug, permission_slug) VALUES ('super_admin', 'manage_settings') ON CONFLICT (role_slug, permission_slug) DO NOTHING;
INSERT INTO public.role_permissions (role_slug, permission_slug) VALUES ('super_admin', 'manage_users') ON CONFLICT (role_slug, permission_slug) DO NOTHING;
INSERT INTO public.role_permissions (role_slug, permission_slug) VALUES ('super_admin', 'publish_content') ON CONFLICT (role_slug, permission_slug) DO NOTHING;
INSERT INTO public.role_permissions (role_slug, permission_slug) VALUES ('super_admin', 'view_audit_logs') ON CONFLICT (role_slug, permission_slug) DO NOTHING;
INSERT INTO public.role_permissions (role_slug, permission_slug) VALUES ('super_admin', 'view_reports') ON CONFLICT (role_slug, permission_slug) DO NOTHING;

-- ==================== SITE SETTINGS (1) ====================
INSERT INTO public.site_settings (id, institution_name, short_name, tagline, logo_url, location, email, phone, website, footer_description, default_seo_title, default_meta_description, social_links) VALUES (1, 'Xaladhalay Institute of Peace Studies and Reconciliation', 'Xaladhalay Institute', 'Peace Studies & Reconciliation', '/api/uploads/61e27260-4b2a-4c7d-8f84-677929289123.jpg', 'Mogadishu, Somalia', 'info@xaladhalay.so', '61 3454488', 'https://xaladhalay.so', 'Educational Research Centre advancing peacebuilding, conflict transformation, research, dialogue and reconciliation across Galmudug, Mogadishu, and wider Somalia.', 'Xaladhalay Institute of Peace Studies and Reconciliation | Somalia', 'Xaladhalay Institute of Peace Studies and Reconciliation in Mogadishu, Somalia advances research, dialogue, peacebuilding, and education.', '{"twitter":"","linkedin":"","facebook":"https://www.facebook.com/xaladhalay4peacestudies/","youtube":""}'::jsonb) ON CONFLICT (id) DO UPDATE SET institution_name = EXCLUDED.institution_name, short_name = EXCLUDED.short_name, tagline = EXCLUDED.tagline, logo_url = EXCLUDED.logo_url, location = EXCLUDED.location, email = EXCLUDED.email, phone = EXCLUDED.phone, website = EXCLUDED.website, footer_description = EXCLUDED.footer_description, default_seo_title = EXCLUDED.default_seo_title, default_meta_description = EXCLUDED.default_meta_description, social_links = EXCLUDED.social_links;

-- ==================== WORK AREAS (6) ====================
INSERT INTO public.work_areas (slug, title, tagline, overview, mandate_points, related_research_category, icon_name, display_order, status) VALUES ('peacebuilding', 'Peacebuilding', 'Strengthening institutional resilience and inclusive civic processes that sustain long-term peace.', 'Our peacebuilding mandate equips municipal actors, civic committees, and community coalitions with evidence-informed frameworks for preventing conflict relapse and reinforcing durable public trust.', ARRAY['Civic resilience assessments across federal member states', 'Analytical guidance for municipal peace committees', 'Long-term monitoring of social cohesion and trust indicators']::text[], 'peacebuilding', 'Handshake', 1, 'published'::public.publish_status) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, tagline = EXCLUDED.tagline, overview = EXCLUDED.overview, mandate_points = EXCLUDED.mandate_points, related_research_category = EXCLUDED.related_research_category, icon_name = EXCLUDED.icon_name, display_order = EXCLUDED.display_order, status = EXCLUDED.status, deleted_at = NULL;
INSERT INTO public.work_areas (slug, title, tagline, overview, mandate_points, related_research_category, icon_name, display_order, status) VALUES ('conflict-resolution', 'Conflict Resolution', 'Analysing root drivers of disputes and supporting evidence-informed mediation mechanisms.', 'By documenting resource, land, and local governance disputes systematically, Xaladhalay Institute bridges customary mediation norms with structured conflict analysis.', ARRAY['Documentation of customary mediation protocols and xeer mechanisms', 'Comparative case studies on local resource-sharing compacts', 'Impartial briefing notes for regional mediators and elders']::text[], 'conflict-resolution', 'Scale', 2, 'published'::public.publish_status) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, tagline = EXCLUDED.tagline, overview = EXCLUDED.overview, mandate_points = EXCLUDED.mandate_points, related_research_category = EXCLUDED.related_research_category, icon_name = EXCLUDED.icon_name, display_order = EXCLUDED.display_order, status = EXCLUDED.status, deleted_at = NULL;
INSERT INTO public.work_areas (slug, title, tagline, overview, mandate_points, related_research_category, icon_name, display_order, status) VALUES ('reconciliation', 'Reconciliation', 'Bridging historical grievances through truth-seeking, memory work, and restorative dialogue.', 'Grounded directly in the Xaladhalay heritage, this pillar examines collective memory, inter-generational narratives, and restorative practices that foster lasting mutual understanding.', ARRAY['Oral history archival initiatives documenting regional compacts', 'Restorative dialogue forums engaging elders, women, and youth', 'Critical historical examination of disputed memory narratives']::text[], 'historical-research', 'Users', 3, 'published'::public.publish_status) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, tagline = EXCLUDED.tagline, overview = EXCLUDED.overview, mandate_points = EXCLUDED.mandate_points, related_research_category = EXCLUDED.related_research_category, icon_name = EXCLUDED.icon_name, display_order = EXCLUDED.display_order, status = EXCLUDED.status, deleted_at = NULL;
INSERT INTO public.work_areas (slug, title, tagline, overview, mandate_points, related_research_category, icon_name, display_order, status) VALUES ('social-cohesion', 'Social Cohesion', 'Fostering trust and shared civic belonging across diverse communities and generations.', 'We examine everyday civic institutions—schools, markets, neighborhood associations, and cultural forums—to understand how mutual trust is nurtured or eroded over time.', ARRAY['Community trust baseline studies in urban and peri-urban districts', 'Inter-generational civic belonging dialogues in Mogadishu', 'Cross-community cultural heritage exchanges']::text[], 'peacebuilding', 'Users', 4, 'published'::public.publish_status) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, tagline = EXCLUDED.tagline, overview = EXCLUDED.overview, mandate_points = EXCLUDED.mandate_points, related_research_category = EXCLUDED.related_research_category, icon_name = EXCLUDED.icon_name, display_order = EXCLUDED.display_order, status = EXCLUDED.status, deleted_at = NULL;
INSERT INTO public.work_areas (slug, title, tagline, overview, mandate_points, related_research_category, icon_name, display_order, status) VALUES ('community-dialogue', 'Community Dialogue', 'Convening inclusive forums that elevate local voices in peace and governance decisions.', 'Structured facilitation enables communities to articulate concerns constructively, examine shared facts, and build actionable consensus before disputes escalate.', ARRAY['Moderated policy and community roundtables in Benadir and Galmudug', 'Facilitation protocols advancing women and youth participation', 'Documentation connecting grassroots forums to civic institutions']::text[], 'conflict-resolution', 'MessageSquare', 5, 'published'::public.publish_status) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, tagline = EXCLUDED.tagline, overview = EXCLUDED.overview, mandate_points = EXCLUDED.mandate_points, related_research_category = EXCLUDED.related_research_category, icon_name = EXCLUDED.icon_name, display_order = EXCLUDED.display_order, status = EXCLUDED.status, deleted_at = NULL;
INSERT INTO public.work_areas (slug, title, tagline, overview, mandate_points, related_research_category, icon_name, display_order, status) VALUES ('peace-education', 'Peace Education', 'Developing curricula, workshops, and educational resources for youth, educators, and practitioners.', 'Our educational unit transforms scholarly research into accessible classroom modules, facilitator handbooks, and university seminars preparing future Somali peacebuilders.', ARRAY['University seminar series on Somali peace traditions', 'Facilitator handbooks for educators and civic clubs', 'Annual Mogadishu peace education workshops']::text[], 'peace-education', 'GraduationCap', 6, 'published'::public.publish_status) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, tagline = EXCLUDED.tagline, overview = EXCLUDED.overview, mandate_points = EXCLUDED.mandate_points, related_research_category = EXCLUDED.related_research_category, icon_name = EXCLUDED.icon_name, display_order = EXCLUDED.display_order, status = EXCLUDED.status, deleted_at = NULL;

-- ==================== FAQS (5) ====================
INSERT INTO public.faqs (id, question, answer, category, sort_order, status) VALUES ('faq-what-is', 'What is Xaladhalay Institute of Peace Studies and Reconciliation?', 'Based in Mogadishu, Somalia, the institute is an educational research centre advancing peacebuilding, conflict resolution, inclusive dialogue, and reconciliation. Its name draws from the Somali xala-dhalay peace and reconciliation principle.', 'Institution', 1, 'published'::public.publish_status) ON CONFLICT (id) DO UPDATE SET question = EXCLUDED.question, answer = EXCLUDED.answer, category = EXCLUDED.category, sort_order = EXCLUDED.sort_order, status = EXCLUDED.status, deleted_at = NULL;
INSERT INTO public.faqs (id, question, answer, category, sort_order, status) VALUES ('faq-publications', 'How can I access published research papers and policy briefs?', 'All approved and published records are freely browsable in the Research Directory and Publications Library. When a full PDF file has been uploaded by the Editorial Desk, it can be downloaded directly from the publication record page.', 'Publications', 2, 'published'::public.publish_status) ON CONFLICT (id) DO UPDATE SET question = EXCLUDED.question, answer = EXCLUDED.answer, category = EXCLUDED.category, sort_order = EXCLUDED.sort_order, status = EXCLUDED.status, deleted_at = NULL;
INSERT INTO public.faqs (id, question, answer, category, sort_order, status) VALUES ('faq-partnerships', 'How do organizations propose a partnership or collaboration?', 'Universities, policy bodies, and civil society organizations can submit a formal inquiry through the Contact page by selecting the Partnership Inquiry tab. Submissions are routed directly to the institute administration queue.', 'Partnerships', 3, 'published'::public.publish_status) ON CONFLICT (id) DO UPDATE SET question = EXCLUDED.question, answer = EXCLUDED.answer, category = EXCLUDED.category, sort_order = EXCLUDED.sort_order, status = EXCLUDED.status, deleted_at = NULL;
INSERT INTO public.faqs (id, question, answer, category, sort_order, status) VALUES ('faq-editorial', 'How are staff profiles and institutional records reviewed before publishing?', 'Draft content created by contributors enters an editorial review workflow. Only Editors and Super Administrators can approve and publish research findings, announcements, events, and team profiles to the public website.', 'Governance', 4, 'published'::public.publish_status) ON CONFLICT (id) DO UPDATE SET question = EXCLUDED.question, answer = EXCLUDED.answer, category = EXCLUDED.category, sort_order = EXCLUDED.sort_order, status = EXCLUDED.status, deleted_at = NULL;
INSERT INTO public.faqs (id, question, answer, category, sort_order, status) VALUES ('faq-contact', 'Where can I find official contact details and updates?', 'You can reach the institute via email at info@xaladhalay.so, by telephone on 61 3454488, through the online contact form, or via the official Facebook page linked in the footer.', 'Contact', 5, 'published'::public.publish_status) ON CONFLICT (id) DO UPDATE SET question = EXCLUDED.question, answer = EXCLUDED.answer, category = EXCLUDED.category, sort_order = EXCLUDED.sort_order, status = EXCLUDED.status, deleted_at = NULL;

-- ==================== NAVIGATION ITEMS (37) ====================
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-fi-about', 'footer_institution', NULL, 'About Us', '/about', 1, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-fi-history', 'footer_institution', NULL, 'Origin & History', '/about/history', 2, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-fi-work', 'footer_institution', NULL, 'Our Work', '/our-work', 3, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-fi-programs', 'footer_institution', NULL, 'Programs', '/programs', 4, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-fi-team', 'footer_institution', NULL, 'Our Team', '/team', 5, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-fi-gallery', 'footer_institution', NULL, 'Gallery', '/gallery', 6, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-fr-research', 'footer_research', NULL, 'Research Directory', '/research', 1, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-fr-pubs', 'footer_research', NULL, 'Publications Library', '/publications', 2, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-fr-news', 'footer_research', NULL, 'News & Insights', '/news', 3, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-fr-events', 'footer_research', NULL, 'Events', '/events', 4, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-fr-search', 'footer_research', NULL, 'Search Archive', '/search', 5, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-fr-faq', 'footer_research', NULL, 'FAQ', '/faq', 6, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-hdr-home', 'header', NULL, 'Home', '/', 1, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-hdr-about', 'header', NULL, 'About Us', '/about', 2, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-hdr-research', 'header', NULL, 'Research', '/research', 3, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-hdr-pubs', 'header', NULL, 'Publications', '/publications', 4, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-hdr-programs', 'header', NULL, 'Programs', '/programs', 5, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-hdr-news', 'header', NULL, 'News & Insights', '/news', 6, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-hdr-events', 'header', NULL, 'Events', '/events', 7, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-hdr-contact', 'header', NULL, 'Contact', '/contact', 8, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-hdr-about-overview', 'header', 'nav-hdr-about', 'Overview', '/about', 1, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-hdr-research-all', 'header', 'nav-hdr-research', 'All Research', '/research', 1, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-hdr-pubs-all', 'header', 'nav-hdr-pubs', 'All Publications', '/publications', 1, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-hdr-news-all', 'header', 'nav-hdr-news', 'All News & Insights', '/news', 1, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-hdr-about-history', 'header', 'nav-hdr-about', 'History & Origin', '/about/history', 2, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-hdr-research-ongoing', 'header', 'nav-hdr-research', 'Ongoing Projects', '/research/ongoing', 2, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-hdr-pubs-papers', 'header', 'nav-hdr-pubs', 'Research Papers', '/publications/research-papers', 2, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-hdr-news-gallery', 'header', 'nav-hdr-news', 'Media Gallery', '/gallery', 2, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-hdr-about-mission', 'header', 'nav-hdr-about', 'Mission & Vision', '/about/mission-vision', 3, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-hdr-research-completed', 'header', 'nav-hdr-research', 'Completed Studies', '/research/completed', 3, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-hdr-pubs-reports', 'header', 'nav-hdr-pubs', 'Reports', '/publications/reports', 3, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-hdr-about-work', 'header', 'nav-hdr-about', 'Our Focus Areas', '/our-work', 4, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-hdr-pubs-briefs', 'header', 'nav-hdr-pubs', 'Policy Briefs', '/publications/policy-briefs', 4, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-hdr-about-values', 'header', 'nav-hdr-about', 'Institutional Values', '/about/values', 5, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-hdr-pubs-articles', 'header', 'nav-hdr-pubs', 'Academic Articles', '/publications/academic-articles', 5, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-hdr-about-team', 'header', 'nav-hdr-about', 'Leadership & Team', '/team', 6, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;
INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES ('nav-hdr-pubs-edu', 'header', 'nav-hdr-pubs', 'Educational Resources', '/publications/educational-resources', 6, TRUE) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;

-- ==================== PAGES (4) ====================
INSERT INTO public.pages (title, slug, short_description, content, featured_image, seo_title, meta_description, status) VALUES ('Origin & History of Xaladhalay', 'about/history', 'The historical peace and reconciliation concept that inspired the institute’s founding name.', 'The institute takes its name from the Somali "xala-dhalay" peace and reconciliation concept—invoking the customary accord ("laga noqdo xaladhalay") of setting past grievances aside so communities can begin anew and rebuild social cohesion. Serving communities across Galmudug, Mogadishu, and wider Somalia, the institute works alongside elders, youth, women, civil society, researchers, and policymakers.', '/src/assets/images/research_archive_1797945346542.jpg', 'History & Origin | Xaladhalay Institute', 'Learn about the historical peace story behind the Xaladhalay Institute name.', 'published'::public.publish_status) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, short_description = EXCLUDED.short_description, content = EXCLUDED.content, featured_image = EXCLUDED.featured_image, seo_title = EXCLUDED.seo_title, meta_description = EXCLUDED.meta_description, status = EXCLUDED.status, deleted_at = NULL;
INSERT INTO public.pages (title, slug, short_description, content, featured_image, seo_title, meta_description, status) VALUES ('Mission & Vision', 'about/mission-vision', 'Guiding academic mission and long-term vision for peaceful, cohesive Somali communities.', 'Mission: To advance evidence-informed peacebuilding, historical understanding, inclusive dialogue, and peace education across Somalia. Vision: A resilient, cohesive society where historical memory informs reconciliation and civic disputes are resolved through constructive dialogue.', NULL, 'Mission & Vision | Xaladhalay Institute', 'Our mission, vision, and guiding mandate in peace studies.', 'published'::public.publish_status) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, short_description = EXCLUDED.short_description, content = EXCLUDED.content, featured_image = EXCLUDED.featured_image, seo_title = EXCLUDED.seo_title, meta_description = EXCLUDED.meta_description, status = EXCLUDED.status, deleted_at = NULL;
INSERT INTO public.pages (title, slug, short_description, content, featured_image, seo_title, meta_description, status) VALUES ('Institutional Values', 'about/values', 'Integrity, impartiality, community dignity, and scholarly rigor.', 'Every inquiry, seminar, and publication produced by Xaladhalay Institute adheres to strict evidentiary integrity, neutrality in facilitation, respect for community dignity, and inclusive participation across generations.', NULL, 'Core Values | Xaladhalay Institute', 'Core principles guiding research and community engagement at Xaladhalay Institute.', 'published'::public.publish_status) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, short_description = EXCLUDED.short_description, content = EXCLUDED.content, featured_image = EXCLUDED.featured_image, seo_title = EXCLUDED.seo_title, meta_description = EXCLUDED.meta_description, status = EXCLUDED.status, deleted_at = NULL;
INSERT INTO public.pages (title, slug, short_description, content, featured_image, seo_title, meta_description, status) VALUES ('Home', 'home', 'Institutional overview introducing Xaladhalay Institute of Peace Studies and Reconciliation.', 'Xaladhalay Institute of Peace Studies and Reconciliation advances peacebuilding, research, dialogue and reconciliation through knowledge, education and community engagement in Somalia.', '/src/assets/images/hero_dialogue_1797945346673.jpg', 'Xaladhalay Institute of Peace Studies and Reconciliation | Somalia', 'Official digital platform of Xaladhalay Institute in Mogadishu, Somalia.', 'published'::public.publish_status) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, short_description = EXCLUDED.short_description, content = EXCLUDED.content, featured_image = EXCLUDED.featured_image, seo_title = EXCLUDED.seo_title, meta_description = EXCLUDED.meta_description, status = EXCLUDED.status, deleted_at = NULL;

-- ==================== RESEARCH CATEGORIES (4) ====================
INSERT INTO public.research_categories (name, slug) VALUES ('Conflict Resolution', 'conflict-resolution') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.research_categories (name, slug) VALUES ('Historical Research', 'historical-research') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.research_categories (name, slug) VALUES ('Peace Education', 'peace-education') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.research_categories (name, slug) VALUES ('Peacebuilding', 'peacebuilding') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;

-- ==================== RESEARCH PROJECTS (4) ====================
INSERT INTO public.research_projects (title, slug, category_id, project_status, publish_status, region, phase_label, summary, description, objectives, methodology, lead_unit, start_year, image_url, image_alt, document_url, document_name, featured) VALUES ('Customary Mediation & Local Peace Committees', 'customary-mediation-local-peace-committees', (SELECT id FROM public.research_categories WHERE name = 'Conflict Resolution' LIMIT 1), 'ongoing'::public.research_status, 'published'::public.publish_status, 'Benadir & Hirshabelle', 'Preliminary Case Mapping', 'Editorial research record examining how traditional reconciliation practices interface with contemporary municipal dispute resolution.', 'This inquiry documents how customary mediation norms (xeer) interact with municipal governance and local peace committees. Final analysis will be released following completion of stakeholder verification.', ARRAY['Document non-confidential procedural norms across local peace committees.', 'Assess representation pathways for women and young adults.', 'Propose practical coordination principles for municipal and customary actors.']::text[], 'Comparative qualitative case studies incorporating stakeholder consultations and institutional document review.', 'Policy & Mediation Desk', '2026', NULL, NULL, NULL, NULL, FALSE) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, category_id = EXCLUDED.category_id, project_status = EXCLUDED.project_status, publish_status = EXCLUDED.publish_status, region = EXCLUDED.region, phase_label = EXCLUDED.phase_label, summary = EXCLUDED.summary, description = EXCLUDED.description, objectives = EXCLUDED.objectives, methodology = EXCLUDED.methodology, lead_unit = EXCLUDED.lead_unit, start_year = EXCLUDED.start_year, image_url = EXCLUDED.image_url, image_alt = EXCLUDED.image_alt, document_url = EXCLUDED.document_url, document_name = EXCLUDED.document_name, featured = EXCLUDED.featured, deleted_at = NULL;
INSERT INTO public.research_projects (title, slug, category_id, project_status, publish_status, region, phase_label, summary, description, objectives, methodology, lead_unit, start_year, image_url, image_alt, document_url, document_name, featured) VALUES ('Historical Roots of Inter-Clan Rivalries in Galmudug: Myths, Memory and Reality', 'historical-roots-inter-clan-rivalries-galmudug', (SELECT id FROM public.research_categories WHERE name = 'Historical Research' LIMIT 1), 'ongoing'::public.research_status, 'published'::public.publish_status, 'Galmudug', 'Fieldwork & Archival Review', 'Investigating historical narratives, collective memory, and documented social realities in Galmudug. Preliminary fieldwork is underway; findings will be published upon completion.', 'An ongoing institutional inquiry examining historical narratives, collective memory, and documented social dynamics in Galmudug to support evidence-informed reconciliation. By cross-referencing oral testimonies with archival records, the study carefully distinguishes documented historical grievances from contemporary myth-making. Findings remain pending peer review and editorial release.', ARRAY['Catalog primary archival records and oral accounts from Galmudug communities.', 'Differentiate verifiable historical events from unverified narrative distortions.', 'Inform practical, community-led reconciliation frameworks upon peer review.']::text[], 'Multi-sited archival review paired with semi-structured oral history consultations across Dhusamareb, Adado, Galkayo, and Hobyo. All outputs undergo institutional peer review.', 'Historical Research Unit', '2025', '/src/assets/images/research_archive_1797945346542.jpg', 'Researchers examining historical archival manuscripts and regional maps', NULL, NULL, TRUE) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, category_id = EXCLUDED.category_id, project_status = EXCLUDED.project_status, publish_status = EXCLUDED.publish_status, region = EXCLUDED.region, phase_label = EXCLUDED.phase_label, summary = EXCLUDED.summary, description = EXCLUDED.description, objectives = EXCLUDED.objectives, methodology = EXCLUDED.methodology, lead_unit = EXCLUDED.lead_unit, start_year = EXCLUDED.start_year, image_url = EXCLUDED.image_url, image_alt = EXCLUDED.image_alt, document_url = EXCLUDED.document_url, document_name = EXCLUDED.document_name, featured = EXCLUDED.featured, deleted_at = NULL;
INSERT INTO public.research_projects (title, slug, category_id, project_status, publish_status, region, phase_label, summary, description, objectives, methodology, lead_unit, start_year, image_url, image_alt, document_url, document_name, featured) VALUES ('The Xaladhalay Tradition in Somali Peace Heritage', 'xaladhalay-tradition-somali-peace-heritage', (SELECT id FROM public.research_categories WHERE name = 'Peace Education' LIMIT 1), 'completed'::public.research_status, 'published'::public.publish_status, 'Mogadishu', 'Archived Reference Study', 'Foundational historical documentation of the Xaladhalay reconciliation story and its educational relevance for civic cohesion.', 'A foundational reference study documenting the historical peace story behind the institute’s name and synthesizing its educational significance for contemporary peace studies curricula and civic seminars.', ARRAY['Preserve authoritative accounts of the Xaladhalay peace concept.', 'Translate historical lessons into adaptable university discussion modules.']::text[], 'Oral and literary historiography conducted through consultations in Mogadishu.', 'Peace Education Desk', '2024', NULL, NULL, NULL, NULL, FALSE) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, category_id = EXCLUDED.category_id, project_status = EXCLUDED.project_status, publish_status = EXCLUDED.publish_status, region = EXCLUDED.region, phase_label = EXCLUDED.phase_label, summary = EXCLUDED.summary, description = EXCLUDED.description, objectives = EXCLUDED.objectives, methodology = EXCLUDED.methodology, lead_unit = EXCLUDED.lead_unit, start_year = EXCLUDED.start_year, image_url = EXCLUDED.image_url, image_alt = EXCLUDED.image_alt, document_url = EXCLUDED.document_url, document_name = EXCLUDED.document_name, featured = EXCLUDED.featured, deleted_at = NULL;
INSERT INTO public.research_projects (title, slug, category_id, project_status, publish_status, region, phase_label, summary, description, objectives, methodology, lead_unit, start_year, image_url, image_alt, document_url, document_name, featured) VALUES ('Youth & Civic Education Pathways (Editorial Draft)', 'youth-civic-education-pathways', (SELECT id FROM public.research_categories WHERE name = 'Peacebuilding' LIMIT 1), 'ongoing'::public.research_status, 'draft'::public.publish_status, 'Somalia (National)', 'Scoping & Ethics Review', 'Internal draft record scoping peace education needs across Somali educational institutions.', 'Draft research design evaluating civic dialogue modules and conflict-prevention learning resources across universities and secondary schools. Remains unpublished until institutional approval.', ARRAY['Map existing peace education initiatives.', 'Identify educator training needs.']::text[], 'Pending final review.', 'Education & Outreach Unit', '2026', NULL, NULL, NULL, NULL, FALSE) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, category_id = EXCLUDED.category_id, project_status = EXCLUDED.project_status, publish_status = EXCLUDED.publish_status, region = EXCLUDED.region, phase_label = EXCLUDED.phase_label, summary = EXCLUDED.summary, description = EXCLUDED.description, objectives = EXCLUDED.objectives, methodology = EXCLUDED.methodology, lead_unit = EXCLUDED.lead_unit, start_year = EXCLUDED.start_year, image_url = EXCLUDED.image_url, image_alt = EXCLUDED.image_alt, document_url = EXCLUDED.document_url, document_name = EXCLUDED.document_name, featured = EXCLUDED.featured, deleted_at = NULL;

-- ==================== PUBLICATION CATEGORIES (5) ====================
INSERT INTO public.publication_categories (name, slug) VALUES ('Academic Articles', 'academic-articles') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.publication_categories (name, slug) VALUES ('Educational Resources', 'educational-resources') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.publication_categories (name, slug) VALUES ('Policy Briefs', 'policy-briefs') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.publication_categories (name, slug) VALUES ('Reports', 'reports') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;
INSERT INTO public.publication_categories (name, slug) VALUES ('Research Papers', 'research-papers') ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;

-- ==================== PUBLICATIONS (4) ====================
INSERT INTO public.publications (title, slug, author, abstract, publication_date, category_id, cover_image, pdf_url, pdf_file_name, pages, status, featured) VALUES ('2026 Institutional Research Progress Report (Draft)', '2026-institutional-research-progress-report', 'Xaladhalay Editorial Desk', 'Draft annual overview awaiting final compilation of verified 2026 program records.', COALESCE('2026-03-10'::date, CURRENT_DATE), (SELECT id FROM public.publication_categories WHERE slug = 'reports' LIMIT 1), NULL, NULL, NULL, NULL, 'draft'::public.publish_status, FALSE) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, author = EXCLUDED.author, abstract = EXCLUDED.abstract, publication_date = EXCLUDED.publication_date, category_id = EXCLUDED.category_id, cover_image = EXCLUDED.cover_image, pdf_url = EXCLUDED.pdf_url, pdf_file_name = EXCLUDED.pdf_file_name, pages = EXCLUDED.pages, status = EXCLUDED.status, featured = EXCLUDED.featured, deleted_at = NULL;
INSERT INTO public.publications (title, slug, author, abstract, publication_date, category_id, cover_image, pdf_url, pdf_file_name, pages, status, featured) VALUES ('Community Dialogue Frameworks for Local Social Cohesion', 'community-dialogue-frameworks-local-social-cohesion', 'Xaladhalay Research Desk', 'Editorial publication slot prepared for verified policy brief PDF upload examining inclusive community dialogue mechanisms. Document file awaits upload from the Editorial Desk.', COALESCE('2026-02-15'::date, CURRENT_DATE), (SELECT id FROM public.publication_categories WHERE slug = 'policy-briefs' LIMIT 1), NULL, NULL, NULL, 18, 'published'::public.publish_status, TRUE) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, author = EXCLUDED.author, abstract = EXCLUDED.abstract, publication_date = EXCLUDED.publication_date, category_id = EXCLUDED.category_id, cover_image = EXCLUDED.cover_image, pdf_url = EXCLUDED.pdf_url, pdf_file_name = EXCLUDED.pdf_file_name, pages = EXCLUDED.pages, status = EXCLUDED.status, featured = EXCLUDED.featured, deleted_at = NULL;
INSERT INTO public.publications (title, slug, author, abstract, publication_date, category_id, cover_image, pdf_url, pdf_file_name, pages, status, featured) VALUES ('Peace Education Workshop Facilitator Guide', 'peace-education-workshop-facilitator-guide', 'Xaladhalay Education Desk', 'Structured curriculum outline for community dialogue ethics, evidence-based reflection, and civic peacebuilding seminars. Draft summary brief available for institutional preview.', COALESCE('2025-11-05'::date, CURRENT_DATE), (SELECT id FROM public.publication_categories WHERE slug = 'educational-resources' LIMIT 1), NULL, NULL, 'xaladhalay-peace-education-facilitator-guide-2025.txt', 56, 'published'::public.publish_status, FALSE) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, author = EXCLUDED.author, abstract = EXCLUDED.abstract, publication_date = EXCLUDED.publication_date, category_id = EXCLUDED.category_id, cover_image = EXCLUDED.cover_image, pdf_url = EXCLUDED.pdf_url, pdf_file_name = EXCLUDED.pdf_file_name, pages = EXCLUDED.pages, status = EXCLUDED.status, featured = EXCLUDED.featured, deleted_at = NULL;
INSERT INTO public.publications (title, slug, author, abstract, publication_date, category_id, cover_image, pdf_url, pdf_file_name, pages, status, featured) VALUES ('The Xaladhalay Concept: Historical Foundations for Contemporary Reconciliation', 'xaladhalay-concept-historical-foundations', 'Xaladhalay Historical Research Unit', 'Foundational monograph record documenting the historical peace story behind the institute’s name. Formatted archival PDF awaits editorial upload.', COALESCE('2026-01-20'::date, CURRENT_DATE), (SELECT id FROM public.publication_categories WHERE slug = 'research-papers' LIMIT 1), NULL, NULL, NULL, 42, 'published'::public.publish_status, TRUE) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, author = EXCLUDED.author, abstract = EXCLUDED.abstract, publication_date = EXCLUDED.publication_date, category_id = EXCLUDED.category_id, cover_image = EXCLUDED.cover_image, pdf_url = EXCLUDED.pdf_url, pdf_file_name = EXCLUDED.pdf_file_name, pages = EXCLUDED.pages, status = EXCLUDED.status, featured = EXCLUDED.featured, deleted_at = NULL;

-- ==================== PROGRAMS (2) ====================
INSERT INTO public.programs (title, slug, summary, description, objectives, activities, image_url, image_alt, start_date, end_date, program_status, publish_status, featured) VALUES ('Peace Education & Community Dialogue Workshops', 'peace-education-community-dialogue-workshops', 'Educational workshops, research seminars, and community consultations convened in Mogadishu and partner regions.', 'An ongoing educational program translating peace research into accessible seminars and facilitated community dialogues for university students, educators, and civic practitioners.', ARRAY['Strengthen facilitation and active-listening competencies among local educators.', 'Provide inclusive spaces for constructive inter-generational dialogue.']::text[], ARRAY['Two-day peace education workshops', 'Research dissemination seminars', 'Structured community listening sessions']::text[], '/src/assets/images/peace_workshop_1797945348349.jpg', 'Peace education workshop and civic seminar in Mogadishu', '2025-06-01'::date, NULL, 'active', 'published'::public.publish_status, TRUE) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, summary = EXCLUDED.summary, description = EXCLUDED.description, objectives = EXCLUDED.objectives, activities = EXCLUDED.activities, image_url = EXCLUDED.image_url, image_alt = EXCLUDED.image_alt, start_date = EXCLUDED.start_date, end_date = EXCLUDED.end_date, program_status = EXCLUDED.program_status, publish_status = EXCLUDED.publish_status, featured = EXCLUDED.featured, deleted_at = NULL;
INSERT INTO public.programs (title, slug, summary, description, objectives, activities, image_url, image_alt, start_date, end_date, program_status, publish_status, featured) VALUES ('Somali Peace Heritage Documentation Initiative', 'somali-peace-heritage-documentation', 'Long-term initiative cataloging customary reconciliation narratives and historical peace compacts.', 'Working alongside historians and community custodians, the initiative preserves oral accounts and archival records to support accurate, verifiable peace scholarship.', ARRAY['Preserve verified historical reconciliation narratives for future scholars.', 'Support evidence-informed curricula on Somali peace traditions.']::text[], ARRAY['Regional oral history consultations', 'Archival source cataloging', 'Peer-reviewed monograph preparation']::text[], '/src/assets/images/research_archive_1797945346542.jpg', 'Archival manuscripts and regional maps being studied', '2025-01-15'::date, NULL, 'active', 'published'::public.publish_status, FALSE) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, summary = EXCLUDED.summary, description = EXCLUDED.description, objectives = EXCLUDED.objectives, activities = EXCLUDED.activities, image_url = EXCLUDED.image_url, image_alt = EXCLUDED.image_alt, start_date = EXCLUDED.start_date, end_date = EXCLUDED.end_date, program_status = EXCLUDED.program_status, publish_status = EXCLUDED.publish_status, featured = EXCLUDED.featured, deleted_at = NULL;

-- ==================== NEWS ARTICLES (3) ====================
INSERT INTO public.news_articles (title, slug, summary, content, featured_image, featured_image_alt, author, category, tags, publication_date, status, seo_title, meta_description) VALUES ('Archival Review Advances for Galmudug Reconciliation Inquiry', 'archival-review-advances-galmudug-inquiry', 'Researchers continue cataloging historical sources ahead of peer-reviewed community consultations.', 'The Historical Research Unit is progressing through initial source cataloging and ethics review for the ongoing study examining historical roots of inter-clan rivalries in Galmudug. No findings are published prior to completion of verification and peer review.', '/src/assets/images/research_archive_1797945346542.jpg', 'Archival review session', 'Historical Research Unit', 'Fieldwork Note', ARRAY['Galmudug', 'Historical Research']::text[], COALESCE('2026-02-24'::date, CURRENT_DATE), 'published'::public.publish_status, 'Galmudug Inquiry Update | Xaladhalay Institute', 'Progress note on ongoing archival review in Galmudug.') ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, summary = EXCLUDED.summary, content = EXCLUDED.content, featured_image = EXCLUDED.featured_image, featured_image_alt = EXCLUDED.featured_image_alt, author = EXCLUDED.author, category = EXCLUDED.category, tags = EXCLUDED.tags, publication_date = EXCLUDED.publication_date, status = EXCLUDED.status, seo_title = EXCLUDED.seo_title, meta_description = EXCLUDED.meta_description, deleted_at = NULL;
INSERT INTO public.news_articles (title, slug, summary, content, featured_image, featured_image_alt, author, category, tags, publication_date, status, seo_title, meta_description) VALUES ('Digital Research Platform & Publication Archive', 'digital-research-platform-publication-archive', 'Xaladhalay Institute introduces its integrated institutional website, research directory, and editorial publications portal.', 'The Xaladhalay Institute of Peace Studies and Reconciliation has introduced a unified digital platform connecting our public research directory, publications library, and editorial administration portal. As peer-reviewed outputs and verified documents are finalized, they will be published directly to the archive for researchers, educators, policymakers, and community partners.', '/src/assets/images/hero_dialogue_1797945346673.jpg', 'Community dialogue roundtable at Xaladhalay Institute', 'Editorial Desk', 'Institutional Update', ARRAY['Platform', 'Archive', 'Mogadishu']::text[], COALESCE('2026-03-15'::date, CURRENT_DATE), 'published'::public.publish_status, 'Digital Research Platform Launch | Xaladhalay Institute', 'Unified research directory and publications portal now live.') ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, summary = EXCLUDED.summary, content = EXCLUDED.content, featured_image = EXCLUDED.featured_image, featured_image_alt = EXCLUDED.featured_image_alt, author = EXCLUDED.author, category = EXCLUDED.category, tags = EXCLUDED.tags, publication_date = EXCLUDED.publication_date, status = EXCLUDED.status, seo_title = EXCLUDED.seo_title, meta_description = EXCLUDED.meta_description, deleted_at = NULL;
INSERT INTO public.news_articles (title, slug, summary, content, featured_image, featured_image_alt, author, category, tags, publication_date, status, seo_title, meta_description) VALUES ('Draft Note: Upcoming Peace Education Module Release', 'upcoming-peace-education-module-release', 'Internal editorial draft awaiting review before public posting.', 'This draft announcement will be updated once final workshop dates and approved curriculum modules are confirmed by the Education Desk.', NULL, NULL, 'Education Desk', 'Education', ARRAY['Draft', 'Curriculum']::text[], COALESCE('2026-03-18'::date, CURRENT_DATE), 'draft'::public.publish_status, 'Peace Education Module Release', 'Draft announcement pending editorial sign-off.') ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, summary = EXCLUDED.summary, content = EXCLUDED.content, featured_image = EXCLUDED.featured_image, featured_image_alt = EXCLUDED.featured_image_alt, author = EXCLUDED.author, category = EXCLUDED.category, tags = EXCLUDED.tags, publication_date = EXCLUDED.publication_date, status = EXCLUDED.status, seo_title = EXCLUDED.seo_title, meta_description = EXCLUDED.meta_description, deleted_at = NULL;

-- ==================== EVENTS (2) ====================
INSERT INTO public.events (title, slug, description, venue, event_date, event_time, featured_image, registration_info, event_status, publish_status) VALUES ('Community Reconciliation & Policy Forum', 'community-reconciliation-policy-forum', 'Public convening bringing together elders, educators, policy researchers, and youth representatives to discuss evidence-informed dialogue mechanisms. Final agenda and date will be confirmed by institute staff.', 'Mogadishu, Somalia (Venue TBC)', COALESCE('2026-05-20'::date, CURRENT_DATE), '09:30 – 13:30 EAT', '/src/assets/images/hero_dialogue_1797945346673.jpg', 'Contact info@xaladhalay.so to request participation details.', 'upcoming', 'published'::public.publish_status) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, description = EXCLUDED.description, venue = EXCLUDED.venue, event_date = EXCLUDED.event_date, event_time = EXCLUDED.event_time, featured_image = EXCLUDED.featured_image, registration_info = EXCLUDED.registration_info, event_status = EXCLUDED.event_status, publish_status = EXCLUDED.publish_status, deleted_at = NULL;
INSERT INTO public.events (title, slug, description, venue, event_date, event_time, featured_image, registration_info, event_status, publish_status) VALUES ('Peace Education & Dialogue Facilitator Workshop', 'peace-education-facilitator-workshop', 'Two-day practical seminar introducing structured dialogue ethics and classroom peacebuilding materials for university lecturers and civic facilitators.', 'Mogadishu, Somalia (Venue TBC)', COALESCE('2026-07-14'::date, CURRENT_DATE), '09:00 – 15:00 EAT', '/src/assets/images/peace_workshop_1797945348349.jpg', 'Open to invited academic institutions and community partners.', 'upcoming', 'published'::public.publish_status) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, description = EXCLUDED.description, venue = EXCLUDED.venue, event_date = EXCLUDED.event_date, event_time = EXCLUDED.event_time, featured_image = EXCLUDED.featured_image, registration_info = EXCLUDED.registration_info, event_status = EXCLUDED.event_status, publish_status = EXCLUDED.publish_status, deleted_at = NULL;

-- ==================== GALLERY ITEMS (3) ====================
INSERT INTO public.gallery_items (title, media_type, url, caption, alt_text, category, sort_order, status) SELECT 'Community Dialogue Roundtable', 'image', '/src/assets/images/hero_dialogue_1797945346673.jpg', 'Illustrative institutional photography: Community dialogue and consensus-building roundtable.', 'Participants gathered around a wooden conference table for a community dialogue session in Mogadishu', 'Dialogue', 1, 'published'::public.publish_status WHERE NOT EXISTS (SELECT 1 FROM public.gallery_items WHERE url = '/src/assets/images/hero_dialogue_1797945346673.jpg' AND title = 'Community Dialogue Roundtable');
INSERT INTO public.gallery_items (title, media_type, url, caption, alt_text, category, sort_order, status) SELECT 'Historical Archival Review', 'image', '/src/assets/images/research_archive_1797945346542.jpg', 'Illustrative institutional photography: Researchers studying archival manuscripts and regional maps.', 'Researchers examining bound historical manuscripts and maps on a library desk', 'Research', 2, 'published'::public.publish_status WHERE NOT EXISTS (SELECT 1 FROM public.gallery_items WHERE url = '/src/assets/images/research_archive_1797945346542.jpg' AND title = 'Historical Archival Review');
INSERT INTO public.gallery_items (title, media_type, url, caption, alt_text, category, sort_order, status) SELECT 'Peace Education Workshop', 'image', '/src/assets/images/peace_workshop_1797945348349.jpg', 'Illustrative institutional photography: Peace education workshop and civic seminar.', 'Educator presenting during a peace education seminar with students taking notes', 'Education', 3, 'published'::public.publish_status WHERE NOT EXISTS (SELECT 1 FROM public.gallery_items WHERE url = '/src/assets/images/peace_workshop_1797945348349.jpg' AND title = 'Peace Education Workshop');

-- ==================== TEAM MEMBERS (2) ====================
INSERT INTO public.team_members (name, slug, position, unit, biography, photo_url, profile_notes, display_order, status) VALUES ('Research & Editorial Desk', 'research-editorial-desk', 'Institutional Unit (Profile Pending Publication)', 'Research & Publications', 'Individual staff and fellowship biographies are published through the Administration CMS only after formal institutional verification and approval.', NULL, 'Placeholder institutional desk entry — replace via /admin/team once approved biographies are provided.', 1, 'published'::public.publish_status) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, position = EXCLUDED.position, unit = EXCLUDED.unit, biography = EXCLUDED.biography, photo_url = EXCLUDED.photo_url, profile_notes = EXCLUDED.profile_notes, display_order = EXCLUDED.display_order, status = EXCLUDED.status, deleted_at = NULL;
INSERT INTO public.team_members (name, slug, position, unit, biography, photo_url, profile_notes, display_order, status) VALUES ('Peace Education & Outreach Unit', 'peace-education-outreach-unit', 'Institutional Unit (Profile Pending Publication)', 'Programs & Education', 'Coordinates curricula, workshops, and community dialogue engagements across partner institutions in Somalia.', NULL, 'Placeholder institutional desk entry — replace via /admin/team once approved biographies are provided.', 2, 'published'::public.publish_status) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, position = EXCLUDED.position, unit = EXCLUDED.unit, biography = EXCLUDED.biography, photo_url = EXCLUDED.photo_url, profile_notes = EXCLUDED.profile_notes, display_order = EXCLUDED.display_order, status = EXCLUDED.status, deleted_at = NULL;

-- ==================== MEDIA ASSETS (4) ====================
INSERT INTO public.media_assets (title, file_name, mime_type, size_bytes, url, category, alt_text, caption) SELECT 'Xaladhalay Institute Emblem', 'institute_emblem.jpg', 'image/jpeg', 516000, '/src/assets/images/institute_emblem_1797945346491.jpg', 'Branding', 'Xaladhalay Institute of Peace Studies and Reconciliation emblem', 'Official institutional emblem crest.' WHERE NOT EXISTS (SELECT 1 FROM public.media_assets WHERE url = '/src/assets/images/institute_emblem_1797945346491.jpg' AND file_name = 'institute_emblem.jpg');
INSERT INTO public.media_assets (title, file_name, mime_type, size_bytes, url, category, alt_text, caption) SELECT 'Community Dialogue Roundtable', 'hero_dialogue.jpg', 'image/jpeg', 823000, '/src/assets/images/hero_dialogue_1797945346673.jpg', 'Photography', 'Community dialogue and reconciliation roundtable session', 'Used on homepage hero and dialogue showcase.' WHERE NOT EXISTS (SELECT 1 FROM public.media_assets WHERE url = '/src/assets/images/hero_dialogue_1797945346673.jpg' AND file_name = 'hero_dialogue.jpg');
INSERT INTO public.media_assets (title, file_name, mime_type, size_bytes, url, category, alt_text, caption) SELECT 'Archival Research Desk', 'research_archive.jpg', 'image/jpeg', 911000, '/src/assets/images/research_archive_1797945346542.jpg', 'Photography', 'Researchers examining historical archival manuscripts and regional maps', 'Used on featured research records.' WHERE NOT EXISTS (SELECT 1 FROM public.media_assets WHERE url = '/src/assets/images/research_archive_1797945346542.jpg' AND file_name = 'research_archive.jpg');
INSERT INTO public.media_assets (title, file_name, mime_type, size_bytes, url, category, alt_text, caption) SELECT 'Peace Education Workshop', 'peace_workshop.jpg', 'image/jpeg', 845000, '/src/assets/images/peace_workshop_1797945348349.jpg', 'Photography', 'Peace education workshop and seminar in Mogadishu', 'Used on programs and events showcase.' WHERE NOT EXISTS (SELECT 1 FROM public.media_assets WHERE url = '/src/assets/images/peace_workshop_1797945348349.jpg' AND file_name = 'peace_workshop.jpg');

COMMIT;

-- NOTE: To link your Super Admin login inside Supabase Auth:
-- 1. Create info@xaladhalay.so in Supabase Dashboard -> Authentication -> Users.
-- 2. Then run (replacing <AUTH_USER_UUID>):
--    INSERT INTO public.profiles (id, email, full_name, position, username, active, status, email_verified)
--    VALUES ('<AUTH_USER_UUID>', 'info@xaladhalay.so', 'Xaladhalay Institute', 'Super Administrator', 'info', TRUE, 'active', TRUE)
--    ON CONFLICT (id) DO NOTHING;
--    INSERT INTO public.user_roles (user_id, role) VALUES ('<AUTH_USER_UUID>', 'super_admin')
--    ON CONFLICT (user_id, role) DO NOTHING;
