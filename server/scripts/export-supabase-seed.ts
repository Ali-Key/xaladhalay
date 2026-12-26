import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const DB_PATH = (process.env.SQLITE_DB_PATH ?? '').trim()
  ? path.resolve((process.env.SQLITE_DB_PATH ?? '').trim())
  : path.resolve(
      (process.env.DATA_DIR ?? '').trim()
        ? path.resolve((process.env.DATA_DIR ?? '').trim())
        : path.resolve(process.cwd(), 'data'),
      'xaladhalay.sqlite'
    );
const MIGRATIONS_DIR = path.resolve(process.cwd(), 'supabase', 'migrations');
const SEED_OUT = path.join(MIGRATIONS_DIR, '004_seed_all_data.sql');
const COMBINED_OUT = path.resolve(process.cwd(), 'supabase', 'ALL_IN_ONE_SETUP.sql');

function sqlStr(val: unknown): string {
  if (val === null || val === undefined) return 'NULL';
  const s = String(val);
  return `'${s.replace(/'/g, "''")}'`;
}

function sqlNullableStr(val: unknown): string {
  if (val === null || val === undefined || String(val) === '') return 'NULL';
  return sqlStr(val);
}

function sqlDate(val: unknown): string {
  if (val === null || val === undefined) return 'NULL';
  const s = String(val).trim();
  if (!s) return 'NULL';
  const m = s.match(/^(\d{4}-\d{2}-\d{2})/);
  return m ? `'${m[1]}'::date` : 'NULL';
}

function sqlBool(val: unknown): string {
  return Number(val) === 1 || val === true ? 'TRUE' : 'FALSE';
}

function sqlInt(val: unknown, fallback: number | null = null): string {
  if (val === null || val === undefined || val === '') {
    return fallback === null ? 'NULL' : String(fallback);
  }
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback === null ? 'NULL' : String(fallback);
  return String(Math.trunc(n));
}

function sqlTextArray(raw: unknown): string {
  let arr: string[] = [];
  if (typeof raw === 'string' && raw.trim()) {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) arr = parsed.map((x) => String(x));
    } catch {
      arr = [];
    }
  }
  if (arr.length === 0) return `'{}'::text[]`;
  return `ARRAY[${arr.map((s) => sqlStr(s)).join(', ')}]::text[]`;
}

function sqlJsonb(obj: Record<string, unknown>): string {
  return `${sqlStr(JSON.stringify(obj))}::jsonb`;
}

function main() {
  const db = new DatabaseSync(DB_PATH, { readOnly: true });
  const lines: string[] = [];
  const counts: Record<string, number> = {};

  const pushSection = (title: string) => {
    lines.push('');
    lines.push(`-- ==================== ${title} ====================`);
  };

  lines.push('-- Xaladhalay Institute of Peace Studies and Reconciliation');
  lines.push('-- Migration 004: Complete Centralized Data Seed (exported from SQLite SSOT)');
  lines.push(`-- Generated at: ${new Date().toISOString()}`);
  lines.push('-- Idempotent: safe to re-run without duplicating records.');
  lines.push('-- Security: does NOT export password hashes, salts, or session tokens.');
  lines.push('');
  lines.push('BEGIN;');

  // 1. Roles
  const roles = db.prepare('SELECT slug, name, description, is_admin_tier FROM roles ORDER BY slug ASC').all() as Array<Record<string, unknown>>;
  counts.roles = roles.length;
  pushSection(`ROLES (${roles.length})`);
  for (const r of roles) {
    lines.push(
      `INSERT INTO public.roles (slug, name, description, is_admin_tier) VALUES (${sqlStr(r.slug)}, ${sqlStr(r.name)}, ${sqlStr(r.description)}, ${sqlBool(r.is_admin_tier)}) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, description = EXCLUDED.description, is_admin_tier = EXCLUDED.is_admin_tier;`
    );
  }

  // 2. Permissions
  const perms = db.prepare('SELECT slug, label, category FROM permissions ORDER BY slug ASC').all() as Array<Record<string, unknown>>;
  counts.permissions = perms.length;
  pushSection(`PERMISSIONS (${perms.length})`);
  for (const p of perms) {
    lines.push(
      `INSERT INTO public.permissions (slug, label, category) VALUES (${sqlStr(p.slug)}, ${sqlStr(p.label)}, ${sqlStr(p.category)}) ON CONFLICT (slug) DO UPDATE SET label = EXCLUDED.label, category = EXCLUDED.category;`
    );
  }

  // 3. Role Permissions
  const rps = db.prepare('SELECT role_slug, permission_slug FROM role_permissions ORDER BY role_slug ASC, permission_slug ASC').all() as Array<Record<string, unknown>>;
  counts.role_permissions = rps.length;
  pushSection(`ROLE PERMISSIONS (${rps.length})`);
  for (const rp of rps) {
    lines.push(
      `INSERT INTO public.role_permissions (role_slug, permission_slug) VALUES (${sqlStr(rp.role_slug)}, ${sqlStr(rp.permission_slug)}) ON CONFLICT (role_slug, permission_slug) DO NOTHING;`
    );
  }

  // 4. Site Settings
  const settings = db.prepare('SELECT * FROM site_settings WHERE id = 1').all() as Array<Record<string, unknown>>;
  counts.site_settings = settings.length;
  pushSection(`SITE SETTINGS (${settings.length})`);
  for (const s of settings) {
    const social = {
      twitter: String(s.social_twitter ?? ''),
      linkedin: String(s.social_linkedin ?? ''),
      facebook: String(s.social_facebook ?? ''),
      youtube: String(s.social_youtube ?? ''),
    };
    lines.push(
      `INSERT INTO public.site_settings (id, institution_name, short_name, tagline, logo_url, location, email, phone, website, footer_description, default_seo_title, default_meta_description, social_links) VALUES (1, ${sqlStr(s.institution_name)}, ${sqlStr(s.short_name)}, ${sqlStr(s.tagline ?? '')}, ${sqlNullableStr(s.logo_url)}, ${sqlStr(s.location ?? 'Mogadishu, Somalia')}, ${sqlStr(s.email)}, ${sqlStr(s.phone)}, ${sqlStr(s.website)}, ${sqlStr(s.footer_description ?? '')}, ${sqlNullableStr(s.default_seo_title)}, ${sqlNullableStr(s.default_meta_description)}, ${sqlJsonb(social)}) ON CONFLICT (id) DO UPDATE SET institution_name = EXCLUDED.institution_name, short_name = EXCLUDED.short_name, tagline = EXCLUDED.tagline, logo_url = EXCLUDED.logo_url, location = EXCLUDED.location, email = EXCLUDED.email, phone = EXCLUDED.phone, website = EXCLUDED.website, footer_description = EXCLUDED.footer_description, default_seo_title = EXCLUDED.default_seo_title, default_meta_description = EXCLUDED.default_meta_description, social_links = EXCLUDED.social_links;`
    );
  }

  // 5. Work Areas
  const workAreas = db.prepare('SELECT * FROM work_areas WHERE deleted_at IS NULL ORDER BY display_order ASC').all() as Array<Record<string, unknown>>;
  counts.work_areas = workAreas.length;
  pushSection(`WORK AREAS (${workAreas.length})`);
  for (const w of workAreas) {
    lines.push(
      `INSERT INTO public.work_areas (slug, title, tagline, overview, mandate_points, related_research_category, icon_name, display_order, status) VALUES (${sqlStr(w.slug)}, ${sqlStr(w.title)}, ${sqlStr(w.tagline)}, ${sqlStr(w.overview)}, ${sqlTextArray(w.mandate_points_json)}, ${sqlStr(w.related_research_category ?? '')}, ${sqlStr(w.icon_name ?? 'BookOpen')}, ${sqlInt(w.display_order, 0)}, ${sqlStr(w.status ?? 'published')}::public.publish_status) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, tagline = EXCLUDED.tagline, overview = EXCLUDED.overview, mandate_points = EXCLUDED.mandate_points, related_research_category = EXCLUDED.related_research_category, icon_name = EXCLUDED.icon_name, display_order = EXCLUDED.display_order, status = EXCLUDED.status, deleted_at = NULL;`
    );
  }

  // 6. FAQs
  const faqs = db.prepare('SELECT * FROM faqs WHERE deleted_at IS NULL ORDER BY sort_order ASC').all() as Array<Record<string, unknown>>;
  counts.faqs = faqs.length;
  pushSection(`FAQS (${faqs.length})`);
  for (const f of faqs) {
    lines.push(
      `INSERT INTO public.faqs (id, question, answer, category, sort_order, status) VALUES (${sqlStr(f.id)}, ${sqlStr(f.question)}, ${sqlStr(f.answer)}, ${sqlStr(f.category ?? 'General')}, ${sqlInt(f.sort_order, 0)}, ${sqlStr(f.status ?? 'published')}::public.publish_status) ON CONFLICT (id) DO UPDATE SET question = EXCLUDED.question, answer = EXCLUDED.answer, category = EXCLUDED.category, sort_order = EXCLUDED.sort_order, status = EXCLUDED.status, deleted_at = NULL;`
    );
  }

  // 7. Navigation Items (parents first so FK parent_id always exists)
  const navParents = db.prepare('SELECT * FROM navigation_items WHERE parent_id IS NULL ORDER BY menu_location ASC, sort_order ASC').all() as Array<Record<string, unknown>>;
  const navChildren = db.prepare('SELECT * FROM navigation_items WHERE parent_id IS NOT NULL ORDER BY menu_location ASC, sort_order ASC').all() as Array<Record<string, unknown>>;
  const navAll = [...navParents, ...navChildren];
  counts.navigation_items = navAll.length;
  pushSection(`NAVIGATION ITEMS (${navAll.length})`);
  for (const n of navAll) {
    lines.push(
      `INSERT INTO public.navigation_items (id, menu_location, parent_id, label, to_path, sort_order, is_active) VALUES (${sqlStr(n.id)}, ${sqlStr(n.menu_location)}, ${sqlNullableStr(n.parent_id)}, ${sqlStr(n.label)}, ${sqlStr(n.to_path)}, ${sqlInt(n.sort_order, 0)}, ${sqlBool(n.is_active)}) ON CONFLICT (id) DO UPDATE SET menu_location = EXCLUDED.menu_location, parent_id = EXCLUDED.parent_id, label = EXCLUDED.label, to_path = EXCLUDED.to_path, sort_order = EXCLUDED.sort_order, is_active = EXCLUDED.is_active;`
    );
  }

  // 8. Pages
  const pages = db.prepare('SELECT * FROM pages WHERE deleted_at IS NULL ORDER BY slug ASC').all() as Array<Record<string, unknown>>;
  counts.pages = pages.length;
  pushSection(`PAGES (${pages.length})`);
  for (const p of pages) {
    lines.push(
      `INSERT INTO public.pages (title, slug, short_description, content, featured_image, seo_title, meta_description, status) VALUES (${sqlStr(p.title)}, ${sqlStr(p.slug)}, ${sqlStr(p.short_description ?? '')}, ${sqlStr(p.content ?? '')}, ${sqlNullableStr(p.featured_image)}, ${sqlNullableStr(p.seo_title)}, ${sqlNullableStr(p.meta_description)}, ${sqlStr(p.status ?? 'draft')}::public.publish_status) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, short_description = EXCLUDED.short_description, content = EXCLUDED.content, featured_image = EXCLUDED.featured_image, seo_title = EXCLUDED.seo_title, meta_description = EXCLUDED.meta_description, status = EXCLUDED.status, deleted_at = NULL;`
    );
  }

  // 9. Research Categories
  const resCats = db.prepare('SELECT * FROM research_categories ORDER BY name ASC').all() as Array<Record<string, unknown>>;
  counts.research_categories = resCats.length;
  pushSection(`RESEARCH CATEGORIES (${resCats.length})`);
  for (const c of resCats) {
    lines.push(
      `INSERT INTO public.research_categories (name, slug) VALUES (${sqlStr(c.name)}, ${sqlStr(c.slug)}) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;`
    );
  }

  // 10. Research Projects (resolve category UUID via category name/slug)
  const research = db.prepare('SELECT * FROM research_projects WHERE deleted_at IS NULL ORDER BY slug ASC').all() as Array<Record<string, unknown>>;
  counts.research_projects = research.length;
  pushSection(`RESEARCH PROJECTS (${research.length})`);
  for (const r of research) {
    const catLookup = r.category_name
      ? `(SELECT id FROM public.research_categories WHERE name = ${sqlStr(r.category_name)} LIMIT 1)`
      : 'NULL';
    lines.push(
      `INSERT INTO public.research_projects (title, slug, category_id, project_status, publish_status, region, phase_label, summary, description, objectives, methodology, lead_unit, start_year, image_url, image_alt, document_url, document_name, featured) VALUES (${sqlStr(r.title)}, ${sqlStr(r.slug)}, ${catLookup}, ${sqlStr(r.project_status ?? 'ongoing')}::public.research_status, ${sqlStr(r.publish_status ?? 'draft')}::public.publish_status, ${sqlStr(r.region ?? '')}, ${sqlStr(r.phase_label ?? '')}, ${sqlStr(r.summary ?? '')}, ${sqlStr(r.description ?? '')}, ${sqlTextArray(r.objectives_json)}, ${sqlStr(r.methodology ?? '')}, ${sqlStr(r.lead_unit ?? '')}, ${sqlStr(r.start_year ?? '2026')}, ${sqlNullableStr(r.image_url)}, ${sqlNullableStr(r.image_alt)}, ${sqlNullableStr(r.document_url)}, ${sqlNullableStr(r.document_name)}, ${sqlBool(r.featured)}) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, category_id = EXCLUDED.category_id, project_status = EXCLUDED.project_status, publish_status = EXCLUDED.publish_status, region = EXCLUDED.region, phase_label = EXCLUDED.phase_label, summary = EXCLUDED.summary, description = EXCLUDED.description, objectives = EXCLUDED.objectives, methodology = EXCLUDED.methodology, lead_unit = EXCLUDED.lead_unit, start_year = EXCLUDED.start_year, image_url = EXCLUDED.image_url, image_alt = EXCLUDED.image_alt, document_url = EXCLUDED.document_url, document_name = EXCLUDED.document_name, featured = EXCLUDED.featured, deleted_at = NULL;`
    );
  }

  // 11. Publication Categories
  const pubCats = db.prepare('SELECT * FROM publication_categories ORDER BY name ASC').all() as Array<Record<string, unknown>>;
  counts.publication_categories = pubCats.length;
  pushSection(`PUBLICATION CATEGORIES (${pubCats.length})`);
  for (const c of pubCats) {
    lines.push(
      `INSERT INTO public.publication_categories (name, slug) VALUES (${sqlStr(c.name)}, ${sqlStr(c.slug)}) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name;`
    );
  }

  // 12. Publications
  const pubs = db.prepare('SELECT * FROM publications WHERE deleted_at IS NULL ORDER BY slug ASC').all() as Array<Record<string, unknown>>;
  counts.publications = pubs.length;
  pushSection(`PUBLICATIONS (${pubs.length})`);
  for (const p of pubs) {
    const catLookup = p.category_slug
      ? `(SELECT id FROM public.publication_categories WHERE slug = ${sqlStr(p.category_slug)} LIMIT 1)`
      : 'NULL';
    lines.push(
      `INSERT INTO public.publications (title, slug, author, abstract, publication_date, category_id, cover_image, pdf_url, pdf_file_name, pages, status, featured) VALUES (${sqlStr(p.title)}, ${sqlStr(p.slug)}, ${sqlStr(p.author)}, ${sqlStr(p.abstract ?? '')}, COALESCE(${sqlDate(p.publication_date)}, CURRENT_DATE), ${catLookup}, ${sqlNullableStr(p.cover_image)}, ${sqlNullableStr(p.pdf_url)}, ${sqlNullableStr(p.pdf_file_name)}, ${sqlInt(p.pages, null)}, ${sqlStr(p.status ?? 'draft')}::public.publish_status, ${sqlBool(p.featured)}) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, author = EXCLUDED.author, abstract = EXCLUDED.abstract, publication_date = EXCLUDED.publication_date, category_id = EXCLUDED.category_id, cover_image = EXCLUDED.cover_image, pdf_url = EXCLUDED.pdf_url, pdf_file_name = EXCLUDED.pdf_file_name, pages = EXCLUDED.pages, status = EXCLUDED.status, featured = EXCLUDED.featured, deleted_at = NULL;`
    );
  }

  // 13. Programs
  const programs = db.prepare('SELECT * FROM programs WHERE deleted_at IS NULL ORDER BY slug ASC').all() as Array<Record<string, unknown>>;
  counts.programs = programs.length;
  pushSection(`PROGRAMS (${programs.length})`);
  for (const p of programs) {
    lines.push(
      `INSERT INTO public.programs (title, slug, summary, description, objectives, activities, image_url, image_alt, start_date, end_date, program_status, publish_status, featured) VALUES (${sqlStr(p.title)}, ${sqlStr(p.slug)}, ${sqlStr(p.summary ?? '')}, ${sqlStr(p.description ?? '')}, ${sqlTextArray(p.objectives_json)}, ${sqlTextArray(p.activities_json)}, ${sqlNullableStr(p.image_url)}, ${sqlNullableStr(p.image_alt)}, ${sqlDate(p.start_date)}, ${sqlDate(p.end_date)}, ${sqlStr(p.program_status ?? 'active')}, ${sqlStr(p.publish_status ?? 'draft')}::public.publish_status, ${sqlBool(p.featured)}) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, summary = EXCLUDED.summary, description = EXCLUDED.description, objectives = EXCLUDED.objectives, activities = EXCLUDED.activities, image_url = EXCLUDED.image_url, image_alt = EXCLUDED.image_alt, start_date = EXCLUDED.start_date, end_date = EXCLUDED.end_date, program_status = EXCLUDED.program_status, publish_status = EXCLUDED.publish_status, featured = EXCLUDED.featured, deleted_at = NULL;`
    );
  }

  // 14. News Articles
  const news = db.prepare('SELECT * FROM news_articles WHERE deleted_at IS NULL ORDER BY slug ASC').all() as Array<Record<string, unknown>>;
  counts.news_articles = news.length;
  pushSection(`NEWS ARTICLES (${news.length})`);
  for (const n of news) {
    lines.push(
      `INSERT INTO public.news_articles (title, slug, summary, content, featured_image, featured_image_alt, author, category, tags, publication_date, status, seo_title, meta_description) VALUES (${sqlStr(n.title)}, ${sqlStr(n.slug)}, ${sqlStr(n.summary ?? '')}, ${sqlStr(n.content ?? '')}, ${sqlNullableStr(n.featured_image)}, ${sqlNullableStr(n.featured_image_alt)}, ${sqlStr(n.author ?? 'Editorial Desk')}, ${sqlStr(n.category ?? 'Updates')}, ${sqlTextArray(n.tags_json)}, COALESCE(${sqlDate(n.publication_date)}, CURRENT_DATE), ${sqlStr(n.status ?? 'draft')}::public.publish_status, ${sqlNullableStr(n.seo_title)}, ${sqlNullableStr(n.meta_description)}) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, summary = EXCLUDED.summary, content = EXCLUDED.content, featured_image = EXCLUDED.featured_image, featured_image_alt = EXCLUDED.featured_image_alt, author = EXCLUDED.author, category = EXCLUDED.category, tags = EXCLUDED.tags, publication_date = EXCLUDED.publication_date, status = EXCLUDED.status, seo_title = EXCLUDED.seo_title, meta_description = EXCLUDED.meta_description, deleted_at = NULL;`
    );
  }

  // 15. Events
  const events = db.prepare('SELECT * FROM events WHERE deleted_at IS NULL ORDER BY slug ASC').all() as Array<Record<string, unknown>>;
  counts.events = events.length;
  pushSection(`EVENTS (${events.length})`);
  for (const e of events) {
    lines.push(
      `INSERT INTO public.events (title, slug, description, venue, event_date, event_time, featured_image, registration_info, event_status, publish_status) VALUES (${sqlStr(e.title)}, ${sqlStr(e.slug)}, ${sqlStr(e.description ?? '')}, ${sqlStr(e.venue ?? '')}, COALESCE(${sqlDate(e.date)}, CURRENT_DATE), ${sqlStr(e.time ?? '')}, ${sqlNullableStr(e.featured_image)}, ${sqlStr(e.registration_info ?? '')}, ${sqlStr(e.event_status ?? 'upcoming')}, ${sqlStr(e.publish_status ?? 'draft')}::public.publish_status) ON CONFLICT (slug) DO UPDATE SET title = EXCLUDED.title, description = EXCLUDED.description, venue = EXCLUDED.venue, event_date = EXCLUDED.event_date, event_time = EXCLUDED.event_time, featured_image = EXCLUDED.featured_image, registration_info = EXCLUDED.registration_info, event_status = EXCLUDED.event_status, publish_status = EXCLUDED.publish_status, deleted_at = NULL;`
    );
  }

  // 16. Gallery Items (idempotent by title + url)
  const gallery = db.prepare('SELECT * FROM gallery_items WHERE deleted_at IS NULL ORDER BY sort_order ASC').all() as Array<Record<string, unknown>>;
  counts.gallery_items = gallery.length;
  pushSection(`GALLERY ITEMS (${gallery.length})`);
  for (const g of gallery) {
    lines.push(
      `INSERT INTO public.gallery_items (title, media_type, url, caption, alt_text, category, sort_order, status) SELECT ${sqlStr(g.title)}, ${sqlStr(g.media_type ?? 'image')}, ${sqlStr(g.url)}, ${sqlStr(g.caption ?? '')}, ${sqlStr(g.alt_text ?? '')}, ${sqlStr(g.category ?? 'General')}, ${sqlInt(g.sort_order, 0)}, ${sqlStr(g.status ?? 'published')}::public.publish_status WHERE NOT EXISTS (SELECT 1 FROM public.gallery_items WHERE url = ${sqlStr(g.url)} AND title = ${sqlStr(g.title)});`
    );
  }

  // 17. Team Members
  const team = db.prepare('SELECT * FROM team_members WHERE deleted_at IS NULL ORDER BY display_order ASC').all() as Array<Record<string, unknown>>;
  counts.team_members = team.length;
  pushSection(`TEAM MEMBERS (${team.length})`);
  for (const t of team) {
    lines.push(
      `INSERT INTO public.team_members (name, slug, position, unit, biography, photo_url, profile_notes, display_order, status) VALUES (${sqlStr(t.name)}, ${sqlStr(t.slug)}, ${sqlStr(t.position)}, ${sqlStr(t.unit ?? '')}, ${sqlStr(t.biography ?? '')}, ${sqlNullableStr(t.photo_url)}, ${sqlStr(t.profile_notes ?? '')}, ${sqlInt(t.display_order, 0)}, ${sqlStr(t.status ?? 'published')}::public.publish_status) ON CONFLICT (slug) DO UPDATE SET name = EXCLUDED.name, position = EXCLUDED.position, unit = EXCLUDED.unit, biography = EXCLUDED.biography, photo_url = EXCLUDED.photo_url, profile_notes = EXCLUDED.profile_notes, display_order = EXCLUDED.display_order, status = EXCLUDED.status, deleted_at = NULL;`
    );
  }

  // 18. Media Assets (idempotent by file_name + url)
  const media = db.prepare('SELECT * FROM media_assets WHERE deleted_at IS NULL ORDER BY uploaded_at ASC').all() as Array<Record<string, unknown>>;
  counts.media_assets = media.length;
  pushSection(`MEDIA ASSETS (${media.length})`);
  for (const m of media) {
    lines.push(
      `INSERT INTO public.media_assets (title, file_name, mime_type, size_bytes, url, category, alt_text, caption) SELECT ${sqlStr(m.title)}, ${sqlStr(m.file_name)}, ${sqlStr(m.mime_type)}, ${sqlInt(m.size_bytes, 1)}, ${sqlStr(m.url)}, ${sqlStr(m.category ?? 'General')}, ${sqlStr(m.alt_text ?? '')}, ${sqlStr(m.caption ?? '')} WHERE NOT EXISTS (SELECT 1 FROM public.media_assets WHERE url = ${sqlStr(m.url)} AND file_name = ${sqlStr(m.file_name)});`
    );
  }

  // 19. Contact Messages (if any exist)
  const messages = db.prepare('SELECT * FROM contact_messages WHERE deleted_at IS NULL ORDER BY submitted_at ASC').all() as Array<Record<string, unknown>>;
  counts.contact_messages = messages.length;
  if (messages.length > 0) {
    pushSection(`CONTACT MESSAGES (${messages.length})`);
    for (const msg of messages) {
      lines.push(
        `INSERT INTO public.contact_messages (sender_name, email, subject, message, is_read, is_archived, submitted_at) SELECT ${sqlStr(msg.sender_name)}, ${sqlStr(msg.email)}, ${sqlStr(msg.subject)}, ${sqlStr(msg.message)}, ${sqlBool(msg.is_read)}, ${sqlBool(msg.is_archived)}, ${sqlStr(msg.submitted_at)}::timestamptz WHERE NOT EXISTS (SELECT 1 FROM public.contact_messages WHERE email = ${sqlStr(msg.email)} AND submitted_at = ${sqlStr(msg.submitted_at)}::timestamptz);`
      );
    }
  }

  // 20. Partnership Inquiries (if any exist)
  const inquiries = db.prepare('SELECT * FROM partnership_inquiries WHERE deleted_at IS NULL ORDER BY submitted_at ASC').all() as Array<Record<string, unknown>>;
  counts.partnership_inquiries = inquiries.length;
  if (inquiries.length > 0) {
    pushSection(`PARTNERSHIP INQUIRIES (${inquiries.length})`);
    for (const inq of inquiries) {
      lines.push(
        `INSERT INTO public.partnership_inquiries (organization, contact_person, email, inquiry_type, message, status, internal_notes, submitted_at) SELECT ${sqlStr(inq.organization)}, ${sqlStr(inq.contact_person)}, ${sqlStr(inq.email)}, ${sqlStr(inq.inquiry_type)}, ${sqlStr(inq.message)}, ${sqlStr(inq.status ?? 'new')}, ${sqlStr(inq.internal_notes ?? '')}, ${sqlStr(inq.submitted_at)}::timestamptz WHERE NOT EXISTS (SELECT 1 FROM public.partnership_inquiries WHERE email = ${sqlStr(inq.email)} AND submitted_at = ${sqlStr(inq.submitted_at)}::timestamptz);`
      );
    }
  }

  lines.push('');
  lines.push('COMMIT;');
  lines.push('');
  lines.push('-- NOTE: To link your Super Admin login inside Supabase Auth:');
  lines.push('-- 1. Create info@xaladhalay.so in Supabase Dashboard -> Authentication -> Users.');
  lines.push('-- 2. Then run (replacing <AUTH_USER_UUID>):');
  lines.push("--    INSERT INTO public.profiles (id, email, full_name, position, username, active, status, email_verified)");
  lines.push("--    VALUES ('<AUTH_USER_UUID>', 'info@xaladhalay.so', 'Xaladhalay Institute', 'Super Administrator', 'info', TRUE, 'active', TRUE)");
  lines.push("--    ON CONFLICT (id) DO NOTHING;");
  lines.push("--    INSERT INTO public.user_roles (user_id, role) VALUES ('<AUTH_USER_UUID>', 'super_admin')");
  lines.push("--    ON CONFLICT (user_id, role) DO NOTHING;");
  lines.push('');

  db.close();

  const seedSql = lines.join('\n');
  fs.writeFileSync(SEED_OUT, seedSql, 'utf8');

  const m001 = fs.readFileSync(path.join(MIGRATIONS_DIR, '001_initial_schema.sql'), 'utf8');
  const m002 = fs.readFileSync(path.join(MIGRATIONS_DIR, '002_user_profiles_rbac.sql'), 'utf8');
  const m003 = fs.readFileSync(path.join(MIGRATIONS_DIR, '003_centralized_cms_ssot.sql'), 'utf8');

  const combined = [
    '-- ============================================================================',
    '-- Xaladhalay Institute — ALL-IN-ONE Supabase PostgreSQL Setup + Complete Seed',
    '-- Paste this entire file into Supabase Dashboard -> SQL Editor -> Run.',
    '-- Combines 001_initial_schema.sql + 002_user_profiles_rbac.sql',
    '--        + 003_centralized_cms_ssot.sql + 004_seed_all_data.sql',
    '-- ============================================================================',
    '',
    m001,
    '',
    m002,
    '',
    m003,
    '',
    seedSql,
  ].join('\n');

  fs.writeFileSync(COMBINED_OUT, combined, 'utf8');

  console.log(JSON.stringify({
    ok: true,
    seedFile: 'supabase/migrations/004_seed_all_data.sql',
    combinedFile: 'supabase/ALL_IN_ONE_SETUP.sql',
    seedBytes: Buffer.byteLength(seedSql, 'utf8'),
    combinedBytes: Buffer.byteLength(combined, 'utf8'),
    counts,
    totalExportedRows: Object.values(counts).reduce((a, b) => a + b, 0),
  }, null, 2));
}

main();
