import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { db, writeAuditLog } from './db.ts';
import { generateId } from './security.ts';
import {
  SEED_EVENTS,
  SEED_FAQS,
  SEED_GALLERY_ITEMS,
  SEED_MEDIA_ASSETS,
  SEED_NAVIGATION_ITEMS,
  SEED_NEWS_ARTICLES,
  SEED_PAGES,
  SEED_PROGRAMS,
  SEED_PUBLICATION_CATEGORIES,
  SEED_PUBLICATIONS,
  SEED_RESEARCH_CATEGORIES,
  SEED_RESEARCH_PROJECTS,
  SEED_TEAM_MEMBERS,
  SEED_WORK_AREAS,
} from './seedData.ts';

export const BACKUPS_DIR = path.resolve(process.cwd(), 'data', 'backups');

export function initCmsSchema(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS work_areas (
      slug TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      tagline TEXT NOT NULL,
      overview TEXT NOT NULL,
      mandate_points_json TEXT NOT NULL DEFAULT '[]',
      related_research_category TEXT NOT NULL DEFAULT '',
      icon_name TEXT NOT NULL DEFAULT 'BookOpen',
      display_order INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'in_review', 'published', 'archived')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS faqs (
      id TEXT PRIMARY KEY,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'General',
      sort_order INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'in_review', 'published', 'archived')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS navigation_items (
      id TEXT PRIMARY KEY,
      menu_location TEXT NOT NULL CHECK (menu_location IN ('header', 'footer_institution', 'footer_research')),
      parent_id TEXT,
      label TEXT NOT NULL,
      to_path TEXT NOT NULL,
      sort_order INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1 CHECK (is_active IN (0, 1)),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (parent_id) REFERENCES navigation_items(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS pages (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      short_description TEXT NOT NULL DEFAULT '',
      content TEXT NOT NULL DEFAULT '',
      featured_image TEXT NOT NULL DEFAULT '',
      seo_title TEXT NOT NULL DEFAULT '',
      meta_description TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'in_review', 'published', 'archived')),
      updated_by_name TEXT NOT NULL DEFAULT 'Editorial Desk',
      updated_by_user_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      FOREIGN KEY (updated_by_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS research_categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS research_projects (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      category_id TEXT,
      category_name TEXT NOT NULL DEFAULT '',
      project_status TEXT NOT NULL DEFAULT 'ongoing' CHECK (project_status IN ('ongoing', 'completed')),
      publish_status TEXT NOT NULL DEFAULT 'draft' CHECK (publish_status IN ('draft', 'in_review', 'published', 'archived')),
      region TEXT NOT NULL DEFAULT '',
      phase_label TEXT NOT NULL DEFAULT '',
      summary TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      objectives_json TEXT NOT NULL DEFAULT '[]',
      methodology TEXT NOT NULL DEFAULT '',
      lead_unit TEXT NOT NULL DEFAULT '',
      start_year TEXT NOT NULL DEFAULT '',
      image_url TEXT NOT NULL DEFAULT '',
      image_alt TEXT NOT NULL DEFAULT '',
      document_url TEXT NOT NULL DEFAULT '',
      document_name TEXT NOT NULL DEFAULT '',
      featured INTEGER NOT NULL DEFAULT 0 CHECK (featured IN (0, 1)),
      author_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      FOREIGN KEY (category_id) REFERENCES research_categories(id) ON DELETE SET NULL,
      FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS publication_categories (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS publications (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      author TEXT NOT NULL DEFAULT '',
      abstract TEXT NOT NULL DEFAULT '',
      publication_date TEXT NOT NULL DEFAULT '',
      year TEXT NOT NULL DEFAULT '',
      category_slug TEXT,
      category_name TEXT NOT NULL DEFAULT '',
      cover_image TEXT NOT NULL DEFAULT '',
      pdf_url TEXT NOT NULL DEFAULT '',
      pdf_file_name TEXT NOT NULL DEFAULT '',
      pages INTEGER,
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'in_review', 'published', 'archived')),
      featured INTEGER NOT NULL DEFAULT 0 CHECK (featured IN (0, 1)),
      author_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      FOREIGN KEY (category_slug) REFERENCES publication_categories(slug) ON DELETE SET NULL,
      FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS programs (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      summary TEXT NOT NULL DEFAULT '',
      description TEXT NOT NULL DEFAULT '',
      objectives_json TEXT NOT NULL DEFAULT '[]',
      activities_json TEXT NOT NULL DEFAULT '[]',
      image_url TEXT NOT NULL DEFAULT '',
      image_alt TEXT NOT NULL DEFAULT '',
      start_date TEXT,
      end_date TEXT,
      program_status TEXT NOT NULL DEFAULT 'active' CHECK (program_status IN ('active', 'planned', 'completed')),
      publish_status TEXT NOT NULL DEFAULT 'draft' CHECK (publish_status IN ('draft', 'in_review', 'published', 'archived')),
      featured INTEGER NOT NULL DEFAULT 0 CHECK (featured IN (0, 1)),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS news_articles (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      summary TEXT NOT NULL DEFAULT '',
      content TEXT NOT NULL DEFAULT '',
      featured_image TEXT NOT NULL DEFAULT '',
      featured_image_alt TEXT NOT NULL DEFAULT '',
      author TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'Institutional Update',
      tags_json TEXT NOT NULL DEFAULT '[]',
      publication_date TEXT NOT NULL DEFAULT '',
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'in_review', 'published', 'archived')),
      seo_title TEXT NOT NULL DEFAULT '',
      meta_description TEXT NOT NULL DEFAULT '',
      author_id TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT,
      FOREIGN KEY (author_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      venue TEXT NOT NULL DEFAULT '',
      date TEXT NOT NULL DEFAULT '',
      time TEXT NOT NULL DEFAULT '',
      featured_image TEXT NOT NULL DEFAULT '',
      registration_info TEXT NOT NULL DEFAULT '',
      event_status TEXT NOT NULL DEFAULT 'upcoming' CHECK (event_status IN ('upcoming', 'past', 'cancelled')),
      publish_status TEXT NOT NULL DEFAULT 'draft' CHECK (publish_status IN ('draft', 'in_review', 'published', 'archived')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS gallery_items (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      media_type TEXT NOT NULL DEFAULT 'image' CHECK (media_type IN ('image', 'video')),
      url TEXT NOT NULL,
      caption TEXT NOT NULL DEFAULT '',
      alt_text TEXT NOT NULL DEFAULT '',
      category TEXT NOT NULL DEFAULT 'General',
      sort_order INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'in_review', 'published', 'archived')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS team_members (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      position TEXT NOT NULL DEFAULT '',
      unit TEXT NOT NULL DEFAULT '',
      biography TEXT NOT NULL DEFAULT '',
      photo_url TEXT NOT NULL DEFAULT '',
      profile_notes TEXT NOT NULL DEFAULT '',
      display_order INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'in_review', 'published', 'archived')),
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS media_assets (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      file_name TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL CHECK (size_bytes >= 0),
      url TEXT NOT NULL,
      category TEXT NOT NULL DEFAULT 'General',
      alt_text TEXT NOT NULL DEFAULT '',
      caption TEXT NOT NULL DEFAULT '',
      uploaded_at TEXT NOT NULL,
      uploaded_by TEXT NOT NULL DEFAULT 'Admin',
      uploaded_by_user_id TEXT,
      deleted_at TEXT,
      FOREIGN KEY (uploaded_by_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS contact_messages (
      id TEXT PRIMARY KEY,
      sender_name TEXT NOT NULL,
      email TEXT NOT NULL,
      subject TEXT NOT NULL,
      message TEXT NOT NULL,
      is_read INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
      is_archived INTEGER NOT NULL DEFAULT 0 CHECK (is_archived IN (0, 1)),
      submitted_at TEXT NOT NULL,
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS partnership_inquiries (
      id TEXT PRIMARY KEY,
      organization TEXT NOT NULL,
      contact_person TEXT NOT NULL,
      email TEXT NOT NULL,
      inquiry_type TEXT NOT NULL CHECK (inquiry_type IN ('Academic Partnership', 'Policy Collaboration', 'Community Dialogue', 'Research Grant', 'Media & Press')),
      message TEXT NOT NULL,
      submitted_at TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'in_review', 'responded', 'archived')),
      internal_notes TEXT NOT NULL DEFAULT '',
      deleted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY,
      user_id TEXT,
      title TEXT NOT NULL,
      body TEXT NOT NULL DEFAULT '',
      type TEXT NOT NULL DEFAULT 'info' CHECK (type IN ('info', 'submission', 'system', 'security')),
      entity_type TEXT NOT NULL DEFAULT '',
      entity_id TEXT,
      is_read INTEGER NOT NULL DEFAULT 0 CHECK (is_read IN (0, 1)),
      created_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE INDEX IF NOT EXISTS idx_pages_status ON pages(status) WHERE deleted_at IS NULL;
    CREATE INDEX IF NOT EXISTS idx_pages_status_updated ON pages(status, updated_at DESC) WHERE deleted_at IS NULL;
    CREATE INDEX IF NOT EXISTS idx_work_areas_order ON work_areas(display_order ASC) WHERE deleted_at IS NULL;
    CREATE INDEX IF NOT EXISTS idx_faqs_order ON faqs(sort_order ASC) WHERE deleted_at IS NULL;
    CREATE INDEX IF NOT EXISTS idx_faqs_pub_order ON faqs(sort_order ASC) WHERE deleted_at IS NULL AND status = 'published';
    CREATE INDEX IF NOT EXISTS idx_nav_menu_order ON navigation_items(menu_location, sort_order ASC);
    CREATE INDEX IF NOT EXISTS idx_research_cat ON research_projects(category_id);
    CREATE INDEX IF NOT EXISTS idx_research_pub_feat ON research_projects(featured DESC, created_at DESC) WHERE deleted_at IS NULL AND publish_status = 'published';
    CREATE INDEX IF NOT EXISTS idx_publications_cat ON publications(category_slug);
    CREATE INDEX IF NOT EXISTS idx_publications_pub_date ON publications(publication_date DESC) WHERE deleted_at IS NULL AND status = 'published';
    CREATE INDEX IF NOT EXISTS idx_programs_pub_feat ON programs(featured DESC, updated_at DESC) WHERE deleted_at IS NULL AND publish_status = 'published';
    CREATE INDEX IF NOT EXISTS idx_news_pub_date ON news_articles(publication_date DESC) WHERE deleted_at IS NULL AND status = 'published';
    CREATE INDEX IF NOT EXISTS idx_events_date ON events(date ASC) WHERE deleted_at IS NULL;
    CREATE INDEX IF NOT EXISTS idx_events_pub_date ON events(date ASC) WHERE deleted_at IS NULL AND publish_status = 'published';
    CREATE INDEX IF NOT EXISTS idx_gallery_order ON gallery_items(sort_order ASC) WHERE deleted_at IS NULL;
    CREATE INDEX IF NOT EXISTS idx_gallery_pub_order ON gallery_items(sort_order ASC) WHERE deleted_at IS NULL AND status = 'published';
    CREATE INDEX IF NOT EXISTS idx_team_order ON team_members(display_order ASC) WHERE deleted_at IS NULL;
    CREATE INDEX IF NOT EXISTS idx_team_pub_order ON team_members(display_order ASC) WHERE deleted_at IS NULL AND status = 'published';
    CREATE INDEX IF NOT EXISTS idx_media_uploaded ON media_assets(uploaded_at DESC) WHERE deleted_at IS NULL;
    CREATE INDEX IF NOT EXISTS idx_media_deleted_uploaded ON media_assets(deleted_at, uploaded_at DESC);
    CREATE INDEX IF NOT EXISTS idx_contact_unread ON contact_messages(submitted_at DESC) WHERE deleted_at IS NULL AND is_read = 0 AND is_archived = 0;
    CREATE INDEX IF NOT EXISTS idx_inquiries_status ON partnership_inquiries(status, submitted_at DESC) WHERE deleted_at IS NULL;
    CREATE INDEX IF NOT EXISTS idx_notifications_unread ON notifications(is_read, created_at DESC);
  `);

  migrateBaselineContent(false);
}

function tableCount(table: string): number {
  const allowed = new Set([
    'work_areas',
    'faqs',
    'navigation_items',
    'pages',
    'research_categories',
    'research_projects',
    'publication_categories',
    'publications',
    'programs',
    'news_articles',
    'events',
    'gallery_items',
    'team_members',
    'media_assets',
  ]);
  if (!allowed.has(table)) return 0;
  const row = db.prepare(`SELECT COUNT(*) AS cnt FROM ${table}`).get() as { cnt: number };
  return row.cnt;
}

/**
 * Idempotently migrates baseline content into the centralized SQLite database.
 * When `forceMissing` is false (startup), each table is seeded only if completely empty.
 * Never overwrites existing user records, site settings, or submitted messages/inquiries.
 */
export function migrateBaselineContent(forceMissing: boolean, actor?: { id: string; name: string; role: string }): Record<string, number> {
  const now = new Date().toISOString();
  const inserted: Record<string, number> = {};

  db.exec('BEGIN');
  try {
    // 1. Work Areas
    if (forceMissing || tableCount('work_areas') === 0) {
      const stmt = db.prepare(`
        INSERT OR IGNORE INTO work_areas (
          slug, title, tagline, overview, mandate_points_json,
          related_research_category, icon_name, display_order, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      let n = 0;
      for (const w of SEED_WORK_AREAS) {
        const res = stmt.run(
          w.slug,
          w.title,
          w.tagline,
          w.overview,
          JSON.stringify(w.mandatePoints),
          w.relatedResearchCategory,
          w.iconName,
          w.displayOrder,
          w.status,
          now,
          now
        );
        n += Number(res.changes);
      }
      inserted.work_areas = n;
    }

    // 2. FAQs
    if (forceMissing || tableCount('faqs') === 0) {
      const stmt = db.prepare(`
        INSERT OR IGNORE INTO faqs (id, question, answer, category, sort_order, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      let n = 0;
      for (const f of SEED_FAQS) {
        const res = stmt.run(f.id, f.question, f.answer, f.category, f.sortOrder, f.status, now, now);
        n += Number(res.changes);
      }
      inserted.faqs = n;
    }

    // 3. Navigation Items (parents first to satisfy FK)
    if (forceMissing || tableCount('navigation_items') === 0) {
      const stmt = db.prepare(`
        INSERT OR IGNORE INTO navigation_items (
          id, menu_location, parent_id, label, to_path, sort_order, is_active, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
      `);
      let n = 0;
      for (const item of SEED_NAVIGATION_ITEMS.filter((i) => i.parentId === null)) {
        const res = stmt.run(item.id, item.menuLocation, null, item.label, item.toPath, item.sortOrder, now, now);
        n += Number(res.changes);
      }
      for (const item of SEED_NAVIGATION_ITEMS.filter((i) => i.parentId !== null)) {
        const res = stmt.run(item.id, item.menuLocation, item.parentId, item.label, item.toPath, item.sortOrder, now, now);
        n += Number(res.changes);
      }
      inserted.navigation_items = n;
    }

    // 4. Pages
    if (forceMissing || tableCount('pages') === 0) {
      const stmt = db.prepare(`
        INSERT OR IGNORE INTO pages (
          id, title, slug, short_description, content, featured_image,
          seo_title, meta_description, status, updated_by_name, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      let n = 0;
      for (const p of SEED_PAGES) {
        const res = stmt.run(
          p.id, p.title, p.slug, p.shortDescription, p.content, p.featuredImage,
          p.seoTitle, p.metaDescription, p.status, p.updatedBy, p.updatedAt, p.updatedAt
        );
        n += Number(res.changes);
      }
      inserted.pages = n;
    }

    // 5. Research Categories
    if (forceMissing || tableCount('research_categories') === 0) {
      const stmt = db.prepare(`
        INSERT OR IGNORE INTO research_categories (id, name, slug, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?)
      `);
      let n = 0;
      for (const c of SEED_RESEARCH_CATEGORIES) {
        const res = stmt.run(c.id, c.name, c.slug, now, now);
        n += Number(res.changes);
      }
      inserted.research_categories = n;
    }

    // 6. Research Projects
    if (forceMissing || tableCount('research_projects') === 0) {
      const stmt = db.prepare(`
        INSERT OR IGNORE INTO research_projects (
          id, title, slug, category_id, category_name, project_status, publish_status,
          region, phase_label, summary, description, objectives_json, methodology,
          lead_unit, start_year, image_url, image_alt, featured, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      let n = 0;
      for (const r of SEED_RESEARCH_PROJECTS) {
        const res = stmt.run(
          r.id, r.title, r.slug, r.categoryId, r.categoryName, r.projectStatus, r.publishStatus,
          r.region, r.phaseLabel, r.summary, r.description, JSON.stringify(r.objectives),
          r.methodology, r.leadUnit, r.startYear, r.imageUrl, r.imageAlt, r.featured ? 1 : 0,
          r.createdAt, r.updatedAt
        );
        n += Number(res.changes);
      }
      inserted.research_projects = n;
    }

    // 7. Publication Categories
    if (forceMissing || tableCount('publication_categories') === 0) {
      const stmt = db.prepare(`
        INSERT OR IGNORE INTO publication_categories (id, name, slug, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?)
      `);
      let n = 0;
      for (const c of SEED_PUBLICATION_CATEGORIES) {
        const res = stmt.run(c.id, c.name, c.slug, now, now);
        n += Number(res.changes);
      }
      inserted.publication_categories = n;
    }

    // 8. Publications
    if (forceMissing || tableCount('publications') === 0) {
      const stmt = db.prepare(`
        INSERT OR IGNORE INTO publications (
          id, title, slug, author, abstract, publication_date, year,
          category_slug, category_name, pdf_file_name, pages, status, featured, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      let n = 0;
      for (const p of SEED_PUBLICATIONS) {
        const res = stmt.run(
          p.id, p.title, p.slug, p.author, p.abstract, p.publicationDate, p.year,
          p.categorySlug, p.categoryName, p.pdfFileName, p.pages, p.status, p.featured ? 1 : 0,
          p.createdAt, p.updatedAt
        );
        n += Number(res.changes);
      }
      inserted.publications = n;
    }

    // 9. Programs
    if (forceMissing || tableCount('programs') === 0) {
      const stmt = db.prepare(`
        INSERT OR IGNORE INTO programs (
          id, title, slug, summary, description, objectives_json, activities_json,
          image_url, image_alt, start_date, end_date, program_status, publish_status,
          featured, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      let n = 0;
      for (const p of SEED_PROGRAMS) {
        const res = stmt.run(
          p.id, p.title, p.slug, p.summary, p.description,
          JSON.stringify(p.objectives), JSON.stringify(p.activities),
          p.imageUrl, p.imageAlt, p.startDate, p.endDate, p.programStatus,
          p.publishStatus, p.featured ? 1 : 0, p.createdAt, p.updatedAt
        );
        n += Number(res.changes);
      }
      inserted.programs = n;
    }

    // 10. News Articles
    if (forceMissing || tableCount('news_articles') === 0) {
      const stmt = db.prepare(`
        INSERT OR IGNORE INTO news_articles (
          id, title, slug, summary, content, featured_image, featured_image_alt,
          author, category, tags_json, publication_date, status, seo_title,
          meta_description, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      let n = 0;
      for (const a of SEED_NEWS_ARTICLES) {
        const res = stmt.run(
          a.id, a.title, a.slug, a.summary, a.content, a.featuredImage, a.featuredImageAlt,
          a.author, a.category, JSON.stringify(a.tags), a.publicationDate, a.status,
          a.seoTitle, a.metaDescription, a.createdAt, a.updatedAt
        );
        n += Number(res.changes);
      }
      inserted.news_articles = n;
    }

    // 11. Events
    if (forceMissing || tableCount('events') === 0) {
      const stmt = db.prepare(`
        INSERT OR IGNORE INTO events (
          id, title, slug, description, venue, date, time, featured_image,
          registration_info, event_status, publish_status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      let n = 0;
      for (const e of SEED_EVENTS) {
        const res = stmt.run(
          e.id, e.title, e.slug, e.description, e.venue, e.date, e.time,
          e.featuredImage, e.registrationInfo, e.eventStatus, e.publishStatus,
          e.createdAt, e.updatedAt
        );
        n += Number(res.changes);
      }
      inserted.events = n;
    }

    // 12. Gallery Items
    if (forceMissing || tableCount('gallery_items') === 0) {
      const stmt = db.prepare(`
        INSERT OR IGNORE INTO gallery_items (
          id, title, media_type, url, caption, alt_text, category, sort_order, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      let n = 0;
      for (const g of SEED_GALLERY_ITEMS) {
        const res = stmt.run(
          g.id, g.title, g.mediaType, g.url, g.caption, g.altText,
          g.category, g.sortOrder, g.status, g.createdAt, g.updatedAt
        );
        n += Number(res.changes);
      }
      inserted.gallery_items = n;
    }

    // 13. Team Members
    if (forceMissing || tableCount('team_members') === 0) {
      const stmt = db.prepare(`
        INSERT OR IGNORE INTO team_members (
          id, name, slug, position, unit, biography, photo_url, profile_notes,
          display_order, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      let n = 0;
      for (const t of SEED_TEAM_MEMBERS) {
        const res = stmt.run(
          t.id, t.name, t.slug, t.position, t.unit, t.biography, t.photoUrl,
          t.profileNotes, t.displayOrder, t.status, t.createdAt, t.updatedAt
        );
        n += Number(res.changes);
      }
      inserted.team_members = n;
    }

    // 14. Media Assets
    if (forceMissing || tableCount('media_assets') === 0) {
      const stmt = db.prepare(`
        INSERT OR IGNORE INTO media_assets (
          id, title, file_name, mime_type, size_bytes, url, category, alt_text, caption, uploaded_at, uploaded_by
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      let n = 0;
      for (const m of SEED_MEDIA_ASSETS) {
        const res = stmt.run(
          m.id, m.title, m.fileName, m.mimeType, m.sizeBytes, m.url,
          m.category, m.altText, m.caption, m.uploadedAt, m.uploadedBy
        );
        n += Number(res.changes);
      }
      inserted.media_assets = n;
    }

    const totalInserted = Object.values(inserted).reduce((sum, v) => sum + v, 0);
    if (totalInserted > 0) {
      writeAuditLog({
        actorUserId: actor?.id ?? null,
        actorName: actor?.name ?? 'System Migration',
        actorRole: actor?.role ?? 'super_admin',
        action: 'create',
        entityType: 'database',
        summary: `Migrated ${totalInserted} baseline CMS record(s) into centralized SQLite database.`,
      });
    }

    db.exec('COMMIT');
    return inserted;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

function getRetentionCount(): number {
  const raw = Number.parseInt(process.env.BACKUP_RETENTION_COUNT ?? '10', 10);
  if (!Number.isFinite(raw)) return 10;
  return Math.min(100, Math.max(1, raw));
}

export function pruneOldBackups(keepCount = getRetentionCount()): string[] {
  if (!fs.existsSync(BACKUPS_DIR)) return [];
  const entries = fs
    .readdirSync(BACKUPS_DIR)
    .filter((f) => f.startsWith('xaladhalay-') && f.endsWith('.sqlite'))
    .map((fileName) => {
      const fullPath = path.resolve(BACKUPS_DIR, fileName);
      const mtimeMs = fs.statSync(fullPath).mtimeMs;
      return { fileName, fullPath, mtimeMs };
    })
    .sort((a, b) => b.mtimeMs - a.mtimeMs);

  const removed: string[] = [];
  for (const old of entries.slice(keepCount)) {
    if (old.fullPath.startsWith(BACKUPS_DIR + path.sep)) {
      fs.unlinkSync(old.fullPath);
      removed.push(old.fileName);
    }
  }
  return removed;
}

export function createDatabaseBackup(label = 'manual'): {
  fileName: string;
  filePath: string;
  sizeBytes: number;
  createdAt: string;
  integrity: string;
  prunedCount: number;
} {
  fs.mkdirSync(BACKUPS_DIR, { recursive: true, mode: 0o700 });
  const safeLabel = label.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'manual';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `xaladhalay-${safeLabel}-${stamp}.sqlite`;
  const filePath = path.resolve(BACKUPS_DIR, fileName);
  if (!filePath.startsWith(BACKUPS_DIR + path.sep)) {
    throw new Error('Invalid backup target path.');
  }

  // Atomic, WAL-safe snapshot via SQLite VACUUM INTO
  db.exec(`VACUUM INTO '${filePath.replace(/'/g, "''")}'`);

  // Restrict backup file permissions to owner read/write only
  try {
    fs.chmodSync(filePath, 0o600);
  } catch {
    // Non-fatal on filesystems that do not support POSIX chmod
  }

  // Verify snapshot integrity immediately before accepting it
  let integrity = 'unknown';
  const verify = new DatabaseSync(filePath, { readOnly: true });
  try {
    const check = verify.prepare('PRAGMA integrity_check').get() as { integrity_check?: string } | undefined;
    integrity = check?.integrity_check ?? 'failed';
  } finally {
    verify.close();
  }

  if (integrity !== 'ok') {
    try {
      fs.unlinkSync(filePath);
    } catch {
      // Ignore cleanup errors
    }
    throw new Error(`Backup integrity check failed (${integrity}). Snapshot removed.`);
  }

  const stat = fs.statSync(filePath);
  const pruned = pruneOldBackups();

  return {
    fileName,
    filePath,
    sizeBytes: stat.size,
    createdAt: new Date().toISOString(),
    integrity,
    prunedCount: pruned.length,
  };
}

export function createNotification(params: {
  title: string;
  body: string;
  type: 'info' | 'submission' | 'system' | 'security';
  entityType: string;
  entityId?: string | null;
  userId?: string | null;
}): void {
  db.prepare(`
    INSERT INTO notifications (id, user_id, title, body, type, entity_type, entity_id, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?)
  `).run(
    generateId('ntf'),
    params.userId ?? null,
    params.title.slice(0, 160),
    params.body.slice(0, 500),
    params.type,
    params.entityType.slice(0, 60),
    params.entityId ?? null,
    new Date().toISOString()
  );
}
