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
