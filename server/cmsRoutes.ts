import fs from 'node:fs';
import path from 'node:path';
import type { Express, NextFunction, Request, Response } from 'express';
import { z } from 'zod';
import {
  UPLOADS_DIR,
  db,
  formatSiteSettingsResponse,
  getSiteSettingsRow,
  writeAuditLog,
  type UserWithProfileRow,
} from './db.ts';
import {
  createDatabaseBackup,
  createNotification,
  migrateBaselineContent,
} from './cmsSchema.ts';
import {
  checkRateLimit,
  generateId,
  getClientIp,
  validateAndDecodeImage,
} from './security.ts';

export interface CmsAuthUser {
  id: string;
  email: string;
  fullName: string;
  role: string;
  roleName: string;
  isAdminTier: boolean;
  permissions: string[];
}

export interface CmsAuthRequest extends Request {
  authUser?: CmsAuthUser;
}

const PUBLISH_STATUSES = ['draft', 'in_review', 'published', 'archived'] as const;
const MAX_MEDIA_BYTES = 5 * 1024 * 1024;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseJsonArray(raw: unknown): string[] {
  if (typeof raw !== 'string' || !raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function isSafeCmsUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return true;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
  if (/^https:\/\//i.test(trimmed)) return true;
  if (/^http:\/\//i.test(trimmed)) return true;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(trimmed)) return true;
  if (/^data:application\/pdf;base64,/i.test(trimmed)) return true;
  return false;
}

function slugifySafe(value: string, fallback = 'item'): string {
  const clean = value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9/]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 120);
  return clean || fallback;
}

function hasPerm(user: CmsAuthUser, perm: string): boolean {
  return user.role === 'super_admin' || user.permissions.includes(perm);
}

function effectivePublishStatus(requested: string, user: CmsAuthUser): (typeof PUBLISH_STATUSES)[number] {
  const valid = (PUBLISH_STATUSES as readonly string[]).includes(requested)
    ? (requested as (typeof PUBLISH_STATUSES)[number])
    : 'draft';
  if (valid === 'published' && !hasPerm(user, 'publish_content')) {
    return 'in_review';
  }
  return valid;
}

function formatZodErr(err: z.ZodError): string {
  return err.issues[0]?.message ?? 'Invalid input provided.';
}

function persistUploadedDataUrl(
  dataUrl: string,
  allowedPdf = true
): { ok: true; url: string; mimeType: string; sizeBytes: number } | { ok: false; error: string } {
  const trimmed = dataUrl.trim();
  if (allowedPdf && trimmed.startsWith('data:application/pdf;base64,')) {
    const b64 = trimmed.slice('data:application/pdf;base64,'.length);
    const buffer = Buffer.from(b64, 'base64');
    if (buffer.length === 0 || buffer.length > MAX_MEDIA_BYTES) {
      return { ok: false, error: 'PDF file must be between 1 byte and 5 MB.' };
    }
    // Check PDF magic header %PDF-
    if (
      buffer.length < 5 ||
      buffer[0] !== 0x25 ||
      buffer[1] !== 0x50 ||
      buffer[2] !== 0x44 ||
      buffer[3] !== 0x46 ||
      buffer[4] !== 0x2d
    ) {
      return { ok: false, error: 'Uploaded file is not a valid PDF document.' };
    }
    const fileName = `${generateId('pdf').slice(4)}.pdf`;
    const target = path.resolve(UPLOADS_DIR, fileName);
    if (!target.startsWith(UPLOADS_DIR + path.sep)) {
      return { ok: false, error: 'Invalid upload destination.' };
    }
    fs.writeFileSync(target, buffer);
    return {
      ok: true,
      url: `/api/uploads/${fileName}`,
      mimeType: 'application/pdf',
      sizeBytes: buffer.length,
    };
  }

  const decoded = validateAndDecodeImage(trimmed, {
    maxBytes: MAX_MEDIA_BYTES,
    label: 'Media image',
  });
  if (!decoded.ok) return decoded;
  const fileName = `${generateId('med').slice(4)}.${decoded.data.ext}`;
  const target = path.resolve(UPLOADS_DIR, fileName);
  if (!target.startsWith(UPLOADS_DIR + path.sep)) {
    return { ok: false, error: 'Invalid upload destination.' };
  }
  fs.writeFileSync(target, decoded.data.buffer);
  const mimeType =
    decoded.data.ext === 'png'
      ? 'image/png'
      : decoded.data.ext === 'webp'
      ? 'image/webp'
      : 'image/jpeg';
  return {
    ok: true,
    url: `/api/uploads/${fileName}`,
    mimeType,
    sizeBytes: decoded.data.buffer.length,
  };
}

function safeUrlField(maxLen = 600) {
  return z
    .string()
    .trim()
    .max(maxLen)
    .optional()
    .default('')
    .refine((v) => isSafeCmsUrl(v), {
      message: 'URL must use https://, http://, a relative path, or an allowed image/PDF upload.',
    });
}

/* ---------- Row Mappers ---------- */

function mapPage(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    title: String(r.title),
    slug: String(r.slug),
    shortDescription: String(r.short_description ?? ''),
    content: String(r.content ?? ''),
    featuredImage: r.featured_image ? String(r.featured_image) : undefined,
    seoTitle: String(r.seo_title ?? ''),
    metaDescription: String(r.meta_description ?? ''),
    status: String(r.status),
    updatedAt: String(r.updated_at),
    updatedBy: String(r.updated_by_name ?? 'Editorial Desk'),
  };
}

function mapWorkArea(r: Record<string, unknown>) {
  return {
    slug: String(r.slug),
    title: String(r.title),
    tagline: String(r.tagline),
    overview: String(r.overview),
    mandatePoints: parseJsonArray(r.mandate_points_json),
    relatedResearchCategory: String(r.related_research_category ?? ''),
    iconName: String(r.icon_name ?? 'BookOpen'),
    displayOrder: Number(r.display_order ?? 0),
    status: String(r.status ?? 'published'),
  };
}

function mapFaq(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    question: String(r.question),
    answer: String(r.answer),
    category: String(r.category ?? 'General'),
    sortOrder: Number(r.sort_order ?? 0),
    status: String(r.status ?? 'published'),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

function mapNav(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    menuLocation: String(r.menu_location),
    parentId: r.parent_id ? String(r.parent_id) : null,
    label: String(r.label),
    toPath: String(r.to_path),
    sortOrder: Number(r.sort_order ?? 0),
    isActive: Number(r.is_active ?? 1) === 1,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

function mapResearch(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    title: String(r.title),
    slug: String(r.slug),
    categoryId: String(r.category_id ?? ''),
    categoryName: String(r.category_name ?? ''),
    projectStatus: String(r.project_status),
    publishStatus: String(r.publish_status),
    region: String(r.region ?? ''),
    phaseLabel: String(r.phase_label ?? ''),
    summary: String(r.summary ?? ''),
    description: String(r.description ?? ''),
    objectives: parseJsonArray(r.objectives_json),
    methodology: String(r.methodology ?? ''),
    leadUnit: String(r.lead_unit ?? ''),
    startYear: String(r.start_year ?? ''),
    imageUrl: r.image_url ? String(r.image_url) : undefined,
    imageAlt: r.image_alt ? String(r.image_alt) : undefined,
    documentUrl: r.document_url ? String(r.document_url) : undefined,
    documentName: r.document_name ? String(r.document_name) : undefined,
    featured: Number(r.featured ?? 0) === 1,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    authorId: r.author_id ? String(r.author_id) : undefined,
  };
}

function mapPublication(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    title: String(r.title),
    slug: String(r.slug),
    author: String(r.author ?? ''),
    abstract: String(r.abstract ?? ''),
    publicationDate: String(r.publication_date ?? ''),
    year: String(r.year ?? ''),
    categorySlug: String(r.category_slug ?? 'policy-briefs'),
    categoryName: String(r.category_name ?? ''),
    coverImage: r.cover_image ? String(r.cover_image) : undefined,
    pdfUrl: r.pdf_url ? String(r.pdf_url) : undefined,
    pdfFileName: r.pdf_file_name ? String(r.pdf_file_name) : undefined,
    pages: r.pages !== null && r.pages !== undefined ? Number(r.pages) : undefined,
    status: String(r.status),
    featured: Number(r.featured ?? 0) === 1,
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    authorId: r.author_id ? String(r.author_id) : undefined,
  };
}

function mapProgram(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    title: String(r.title),
    slug: String(r.slug),
    summary: String(r.summary ?? ''),
    description: String(r.description ?? ''),
    objectives: parseJsonArray(r.objectives_json),
    activities: parseJsonArray(r.activities_json),
    imageUrl: r.image_url ? String(r.image_url) : undefined,
    imageAlt: r.image_alt ? String(r.image_alt) : undefined,
    startDate: r.start_date ? String(r.start_date) : undefined,
    endDate: r.end_date ? String(r.end_date) : undefined,
    programStatus: String(r.program_status),
    publishStatus: String(r.publish_status),
    featured: Number(r.featured ?? 0) === 1,
    updatedAt: String(r.updated_at),
  };
}

function mapNews(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    title: String(r.title),
    slug: String(r.slug),
    summary: String(r.summary ?? ''),
    content: String(r.content ?? ''),
    featuredImage: r.featured_image ? String(r.featured_image) : undefined,
    featuredImageAlt: r.featured_image_alt ? String(r.featured_image_alt) : undefined,
    author: String(r.author ?? ''),
    category: String(r.category ?? 'Institutional Update'),
    tags: parseJsonArray(r.tags_json),
    publicationDate: String(r.publication_date ?? ''),
    status: String(r.status),
    seoTitle: String(r.seo_title ?? ''),
    metaDescription: String(r.meta_description ?? ''),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
    authorId: r.author_id ? String(r.author_id) : undefined,
  };
}

function mapEvent(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    title: String(r.title),
    slug: String(r.slug),
    description: String(r.description ?? ''),
    venue: String(r.venue ?? ''),
    date: String(r.date ?? ''),
    time: String(r.time ?? ''),
    featuredImage: r.featured_image ? String(r.featured_image) : undefined,
    registrationInfo: String(r.registration_info ?? ''),
    eventStatus: String(r.event_status),
    publishStatus: String(r.publish_status),
    createdAt: String(r.created_at),
    updatedAt: String(r.updated_at),
  };
}

function mapGallery(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    title: String(r.title),
    mediaType: String(r.media_type),
    url: String(r.url),
    caption: String(r.caption ?? ''),
    altText: String(r.alt_text ?? ''),
    category: String(r.category ?? 'General'),
    sortOrder: Number(r.sort_order ?? 0),
    status: String(r.status),
    createdAt: String(r.created_at),
  };
}

function mapTeam(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    name: String(r.name),
    slug: String(r.slug),
    position: String(r.position ?? ''),
    unit: String(r.unit ?? ''),
    biography: String(r.biography ?? ''),
    photoUrl: r.photo_url ? String(r.photo_url) : undefined,
    profileNotes: String(r.profile_notes ?? ''),
    displayOrder: Number(r.display_order ?? 0),
    status: String(r.status),
    updatedAt: String(r.updated_at),
  };
}

function mapMedia(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    title: String(r.title),
    fileName: String(r.file_name),
    mimeType: String(r.mime_type),
    sizeBytes: Number(r.size_bytes ?? 0),
    url: String(r.url),
    category: String(r.category ?? 'General'),
    altText: String(r.alt_text ?? ''),
    caption: String(r.caption ?? ''),
    uploadedAt: String(r.uploaded_at),
    uploadedBy: String(r.uploaded_by ?? 'Admin'),
  };
}

function mapMessage(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    senderName: String(r.sender_name),
    email: String(r.email),
    subject: String(r.subject),
    message: String(r.message),
    read: Number(r.is_read ?? 0) === 1,
    archived: Number(r.is_archived ?? 0) === 1,
    submittedAt: String(r.submitted_at),
  };
}

function mapInquiry(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    organization: String(r.organization),
    contactPerson: String(r.contact_person),
    email: String(r.email),
    inquiryType: String(r.inquiry_type),
    message: String(r.message),
    submittedAt: String(r.submitted_at),
    status: String(r.status),
    internalNotes: String(r.internal_notes ?? ''),
  };
}

function mapNotification(r: Record<string, unknown>) {
  return {
    id: String(r.id),
    title: String(r.title),
    body: String(r.body ?? ''),
    type: String(r.type ?? 'info'),
    entityType: String(r.entity_type ?? ''),
    entityId: r.entity_id ? String(r.entity_id) : null,
    isRead: Number(r.is_read ?? 0) === 1,
    createdAt: String(r.created_at),
  };
}

const PAGE_COLS =
  'id, title, slug, short_description, content, featured_image, seo_title, meta_description, status, updated_by_name, updated_at';
const WORK_AREA_COLS =
  'slug, title, tagline, overview, mandate_points_json, related_research_category, icon_name, display_order, status';
const FAQ_COLS = 'id, question, answer, category, sort_order, status, created_at, updated_at';
const NAV_COLS = 'id, menu_location, parent_id, label, to_path, sort_order, is_active, created_at, updated_at';
const RESEARCH_COLS =
  'id, title, slug, category_id, category_name, project_status, publish_status, region, phase_label, summary, description, objectives_json, methodology, lead_unit, start_year, image_url, image_alt, document_url, document_name, featured, author_id, created_at, updated_at';
const PUBLICATION_COLS =
  'id, title, slug, author, abstract, publication_date, year, category_slug, category_name, cover_image, pdf_url, pdf_file_name, pages, status, featured, author_id, created_at, updated_at';
const PROGRAM_COLS =
  'id, title, slug, summary, description, objectives_json, activities_json, image_url, image_alt, start_date, end_date, program_status, publish_status, featured, updated_at';
const NEWS_COLS =
  'id, title, slug, summary, content, featured_image, featured_image_alt, author, category, tags_json, publication_date, status, seo_title, meta_description, author_id, created_at, updated_at';
const EVENT_COLS =
  'id, title, slug, description, venue, date, time, featured_image, registration_info, event_status, publish_status, created_at, updated_at';
const GALLERY_COLS = 'id, title, media_type, url, caption, alt_text, category, sort_order, status, created_at';
const TEAM_COLS =
  'id, name, slug, position, unit, biography, photo_url, profile_notes, display_order, status, updated_at';
const MEDIA_COLS = 'id, title, file_name, mime_type, size_bytes, url, category, alt_text, caption, uploaded_at, uploaded_by';
const MSG_COLS = 'id, sender_name, email, subject, message, is_read, is_archived, submitted_at';
const INQ_COLS = 'id, organization, contact_person, email, inquiry_type, message, submitted_at, status, internal_notes';
const NOTIF_COLS = 'id, title, body, type, entity_type, entity_id, is_read, created_at';

function buildPublicBootstrap(pagination?: { limit: number; offset: number }) {
  const rows = (sql: string, params: Array<string | number> = []) =>
    db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
  const limitClause = pagination ? ` LIMIT ? OFFSET ?` : '';
  const limitParams = pagination ? [pagination.limit, pagination.offset] : [];

  const result = {
    siteSettings: formatSiteSettingsResponse(getSiteSettingsRow()),
    pages: rows(
      `SELECT ${PAGE_COLS} FROM pages WHERE deleted_at IS NULL AND status = 'published' ORDER BY updated_at DESC${limitClause}`,
      limitParams
    ).map(mapPage),
    workAreas: rows(
      `SELECT ${WORK_AREA_COLS} FROM work_areas WHERE deleted_at IS NULL AND status = 'published' ORDER BY display_order ASC`
    ).map(mapWorkArea),
    faqs: rows(
      `SELECT ${FAQ_COLS} FROM faqs WHERE deleted_at IS NULL AND status = 'published' ORDER BY sort_order ASC${limitClause}`,
      limitParams
    ).map(mapFaq),
    navigation: rows(`SELECT ${NAV_COLS} FROM navigation_items WHERE is_active = 1 ORDER BY menu_location ASC, sort_order ASC`).map(
      mapNav
    ),
    researchCategories: rows(`SELECT id, name, slug FROM research_categories ORDER BY name ASC`),
    researchProjects: rows(
      `SELECT ${RESEARCH_COLS} FROM research_projects WHERE deleted_at IS NULL AND publish_status = 'published' ORDER BY featured DESC, created_at DESC${limitClause}`,
      limitParams
    ).map(mapResearch),
    publicationCategories: rows(`SELECT id, name, slug FROM publication_categories ORDER BY name ASC`),
    publications: rows(
      `SELECT ${PUBLICATION_COLS} FROM publications WHERE deleted_at IS NULL AND status = 'published' ORDER BY publication_date DESC${limitClause}`,
      limitParams
    ).map(mapPublication),
    programs: rows(
      `SELECT ${PROGRAM_COLS} FROM programs WHERE deleted_at IS NULL AND publish_status = 'published' ORDER BY featured DESC, updated_at DESC${limitClause}`,
      limitParams
    ).map(mapProgram),
    newsArticles: rows(
      `SELECT ${NEWS_COLS} FROM news_articles WHERE deleted_at IS NULL AND status = 'published' ORDER BY publication_date DESC${limitClause}`,
      limitParams
    ).map(mapNews),
    events: rows(
      `SELECT ${EVENT_COLS} FROM events WHERE deleted_at IS NULL AND publish_status = 'published' ORDER BY date ASC${limitClause}`,
      limitParams
    ).map(mapEvent),
    galleryItems: rows(
      `SELECT ${GALLERY_COLS} FROM gallery_items WHERE deleted_at IS NULL AND status = 'published' ORDER BY sort_order ASC${limitClause}`,
      limitParams
    ).map(mapGallery),
    teamMembers: rows(
      `SELECT ${TEAM_COLS} FROM team_members WHERE deleted_at IS NULL AND status = 'published' ORDER BY display_order ASC${limitClause}`,
      limitParams
    ).map(mapTeam),
    mediaAssets: rows(
      `SELECT ${MEDIA_COLS} FROM media_assets WHERE deleted_at IS NULL ORDER BY uploaded_at DESC${limitClause}`,
      limitParams
    ).map(mapMedia),
  };

  return pagination ? { ...result, pagination } : result;
}

function buildAdminBootstrap(user: CmsAuthUser) {
  const rows = (sql: string) => db.prepare(sql).all() as Array<Record<string, unknown>>;
  const canInquiries = hasPerm(user, 'manage_inquiries');
  const canAudit = hasPerm(user, 'view_audit_logs');
  const canUsers = hasPerm(user, 'manage_users') || hasPerm(user, 'manage_profiles');

  const profiles = canUsers
    ? (
        db
          .prepare(`
            SELECT u.id, u.email, p.full_name, u.role_slug, p.position, u.status, u.created_at, u.last_login_at
            FROM users u JOIN profiles p ON p.user_id = u.id
            ORDER BY u.created_at DESC LIMIT 200
          `)
          .all() as Array<Pick<UserWithProfileRow, 'id' | 'email' | 'full_name' | 'role_slug' | 'position' | 'status' | 'created_at' | 'last_login_at'>>
      ).map((u) => ({
        id: u.id,
        email: u.email,
        fullName: u.full_name,
        role: u.role_slug,
        title: u.position || u.role_slug,
        active: u.status === 'active',
        passwordHash: '',
        passwordSalt: '',
        createdAt: u.created_at,
        lastLoginAt: u.last_login_at ?? undefined,
      }))
    : [];

  const auditLogs = canAudit
    ? rows(`SELECT id, timestamp, actor_user_id, actor_name, actor_role, action, entity_type, entity_id, summary FROM audit_logs ORDER BY timestamp DESC LIMIT 200`).map((l) => ({
        id: String(l.id),
        timestamp: String(l.timestamp),
        actorId: String(l.actor_user_id ?? 'system'),
        actorName: String(l.actor_name),
        actorRole: String(l.actor_role),
        action: String(l.action),
        entityType: String(l.entity_type),
        entityId: l.entity_id ? String(l.entity_id) : undefined,
        summary: String(l.summary),
      }))
    : [];

  return {
    siteSettings: formatSiteSettingsResponse(getSiteSettingsRow()),
    profiles,
    pages: rows(`SELECT ${PAGE_COLS} FROM pages WHERE deleted_at IS NULL ORDER BY updated_at DESC`).map(mapPage),
    workAreas: rows(`SELECT ${WORK_AREA_COLS} FROM work_areas WHERE deleted_at IS NULL ORDER BY display_order ASC`).map(mapWorkArea),
    faqs: rows(`SELECT ${FAQ_COLS} FROM faqs WHERE deleted_at IS NULL ORDER BY sort_order ASC`).map(mapFaq),
    navigation: rows(`SELECT ${NAV_COLS} FROM navigation_items ORDER BY menu_location ASC, sort_order ASC`).map(mapNav),
    researchCategories: rows(`SELECT id, name, slug FROM research_categories ORDER BY name ASC`),
    researchProjects: rows(`SELECT ${RESEARCH_COLS} FROM research_projects WHERE deleted_at IS NULL ORDER BY featured DESC, created_at DESC`).map(mapResearch),
    publicationCategories: rows(`SELECT id, name, slug FROM publication_categories ORDER BY name ASC`),
    publications: rows(`SELECT ${PUBLICATION_COLS} FROM publications WHERE deleted_at IS NULL ORDER BY publication_date DESC`).map(mapPublication),
    programs: rows(`SELECT ${PROGRAM_COLS} FROM programs WHERE deleted_at IS NULL ORDER BY featured DESC, updated_at DESC`).map(mapProgram),
    newsArticles: rows(`SELECT ${NEWS_COLS} FROM news_articles WHERE deleted_at IS NULL ORDER BY publication_date DESC`).map(mapNews),
    events: rows(`SELECT ${EVENT_COLS} FROM events WHERE deleted_at IS NULL ORDER BY date ASC`).map(mapEvent),
    galleryItems: rows(`SELECT ${GALLERY_COLS} FROM gallery_items WHERE deleted_at IS NULL ORDER BY sort_order ASC`).map(mapGallery),
    teamMembers: rows(`SELECT ${TEAM_COLS} FROM team_members WHERE deleted_at IS NULL ORDER BY display_order ASC`).map(mapTeam),
    mediaAssets: rows(`SELECT ${MEDIA_COLS} FROM media_assets WHERE deleted_at IS NULL ORDER BY uploaded_at DESC`).map(mapMedia),
    contactMessages: canInquiries
      ? rows(`SELECT ${MSG_COLS} FROM contact_messages WHERE deleted_at IS NULL ORDER BY submitted_at DESC`).map(mapMessage)
      : [],
    partnershipInquiries: canInquiries
      ? rows(`SELECT ${INQ_COLS} FROM partnership_inquiries WHERE deleted_at IS NULL ORDER BY submitted_at DESC`).map(mapInquiry)
      : [],
    notifications: rows(`SELECT ${NOTIF_COLS} FROM notifications ORDER BY created_at DESC LIMIT 100`).map(mapNotification),
    auditLogs,
  };
}

/* ---------- Zod Schemas ---------- */

const contactSchema = z.object({
  senderName: z.string().trim().min(2, 'Please provide your name.').max(120),
  email: z.string().trim().toLowerCase().max(254).regex(EMAIL_RE, 'Please provide a valid email address.'),
  subject: z.string().trim().min(3, 'Subject must be at least 3 characters.').max(200),
  message: z.string().trim().min(10, 'Message must be at least 10 characters.').max(5000),
});

const inquirySchema = z.object({
  organization: z.string().trim().min(2, 'Please provide your organization name.').max(160),
  contactPerson: z.string().trim().min(2, 'Please provide a contact person.').max(120),
  email: z.string().trim().toLowerCase().max(254).regex(EMAIL_RE, 'Please provide a valid email address.'),
  inquiryType: z.enum([
    'Academic Partnership',
    'Policy Collaboration',
    'Community Dialogue',
    'Research Grant',
    'Media & Press',
  ]),
  message: z.string().trim().min(10, 'Please share a brief description of your proposal.').max(5000),
});

const pageSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  title: z.string().trim().min(1, 'Page title is required.').max(200),
  slug: z.string().trim().max(160).optional().default(''),
  shortDescription: z.string().trim().max(500).optional().default(''),
  content: z.string().max(40000).optional().default(''),
  featuredImage: safeUrlField(600),
  seoTitle: z.string().trim().max(160).optional().default(''),
  metaDescription: z.string().trim().max(320).optional().default(''),
  status: z.enum(PUBLISH_STATUSES).optional().default('draft'),
});

const researchSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  title: z.string().trim().min(1, 'Title is required.').max(240),
  slug: z.string().trim().max(180).optional().default(''),
  categoryId: z.string().trim().max(80).optional().default(''),
  categoryName: z.string().trim().max(120).optional().default(''),
  projectStatus: z.enum(['ongoing', 'completed']).optional().default('ongoing'),
  publishStatus: z.enum(PUBLISH_STATUSES).optional().default('draft'),
  region: z.string().trim().max(120).optional().default(''),
  phaseLabel: z.string().trim().max(120).optional().default(''),
  summary: z.string().trim().max(1000).optional().default(''),
  description: z.string().max(20000).optional().default(''),
  objectives: z.array(z.string().trim().max(500)).max(30).optional().default([]),
  methodology: z.string().max(5000).optional().default(''),
  leadUnit: z.string().trim().max(160).optional().default(''),
  startYear: z.string().trim().max(10).optional().default(''),
  imageUrl: safeUrlField(600),
  imageAlt: z.string().trim().max(240).optional().default(''),
  documentUrl: safeUrlField(600),
  documentName: z.string().trim().max(200).optional().default(''),
  featured: z.boolean().optional().default(false),
});

const publicationSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  title: z.string().trim().min(1, 'Title is required.').max(240),
  slug: z.string().trim().max(180).optional().default(''),
  author: z.string().trim().max(200).optional().default(''),
  abstract: z.string().max(10000).optional().default(''),
  publicationDate: z.string().trim().max(40).optional().default(''),
  year: z.string().trim().max(10).optional().default(''),
  categorySlug: z.string().trim().max(80).optional().default('policy-briefs'),
  categoryName: z.string().trim().max(120).optional().default(''),
  coverImage: safeUrlField(600),
  pdfUrl: safeUrlField(7_500_000),
  pdfFileName: z.string().trim().max(240).optional().default(''),
  pages: z.number().int().min(1).max(5000).nullable().optional(),
  status: z.enum(PUBLISH_STATUSES).optional().default('draft'),
  featured: z.boolean().optional().default(false),
});

const programSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  title: z.string().trim().min(1, 'Title is required.').max(240),
  slug: z.string().trim().max(180).optional().default(''),
  summary: z.string().trim().max(1000).optional().default(''),
  description: z.string().max(20000).optional().default(''),
  objectives: z.array(z.string().trim().max(500)).max(30).optional().default([]),
  activities: z.array(z.string().trim().max(500)).max(30).optional().default([]),
  imageUrl: safeUrlField(600),
  imageAlt: z.string().trim().max(240).optional().default(''),
  startDate: z.string().trim().max(40).nullable().optional(),
  endDate: z.string().trim().max(40).nullable().optional(),
  programStatus: z.enum(['active', 'planned', 'completed']).optional().default('active'),
  publishStatus: z.enum(PUBLISH_STATUSES).optional().default('draft'),
  featured: z.boolean().optional().default(false),
});

const newsSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  title: z.string().trim().min(1, 'Headline is required.').max(240),
  slug: z.string().trim().max(180).optional().default(''),
  summary: z.string().trim().max(1000).optional().default(''),
  content: z.string().max(40000).optional().default(''),
  featuredImage: safeUrlField(600),
  featuredImageAlt: z.string().trim().max(240).optional().default(''),
  author: z.string().trim().max(160).optional().default('Editorial Desk'),
  category: z.string().trim().max(100).optional().default('Institutional Update'),
  tags: z.array(z.string().trim().max(60)).max(20).optional().default([]),
  publicationDate: z.string().trim().max(40).optional().default(''),
  status: z.enum(PUBLISH_STATUSES).optional().default('draft'),
  seoTitle: z.string().trim().max(160).optional().default(''),
  metaDescription: z.string().trim().max(320).optional().default(''),
});

const eventSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  title: z.string().trim().min(1, 'Title is required.').max(240),
  slug: z.string().trim().max(180).optional().default(''),
  description: z.string().max(10000).optional().default(''),
  venue: z.string().trim().max(240).optional().default(''),
  date: z.string().trim().max(40).optional().default(''),
  time: z.string().trim().max(80).optional().default(''),
  featuredImage: safeUrlField(600),
  registrationInfo: z.string().trim().max(500).optional().default(''),
  eventStatus: z.enum(['upcoming', 'past', 'cancelled']).optional().default('upcoming'),
  publishStatus: z.enum(PUBLISH_STATUSES).optional().default('draft'),
});

const gallerySchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  title: z.string().trim().min(1, 'Title is required.').max(200),
  mediaType: z.enum(['image', 'video']).optional().default('image'),
  url: z
    .string()
    .trim()
    .min(1, 'Media URL is required.')
    .max(7_500_000)
    .refine((v) => isSafeCmsUrl(v), { message: 'Invalid media URL.' }),
  caption: z.string().trim().max(600).optional().default(''),
  altText: z.string().trim().max(300).optional().default(''),
  category: z.string().trim().max(80).optional().default('General'),
  sortOrder: z.number().int().min(0).max(10000).optional().default(0),
  status: z.enum(PUBLISH_STATUSES).optional().default('draft'),
});

const teamSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  name: z.string().trim().min(1, 'Name is required.').max(160),
  slug: z.string().trim().max(160).optional().default(''),
  position: z.string().trim().max(200).optional().default(''),
  unit: z.string().trim().max(160).optional().default(''),
  biography: z.string().max(10000).optional().default(''),
  photoUrl: safeUrlField(600),
  profileNotes: z.string().trim().max(500).optional().default(''),
  displayOrder: z.number().int().min(0).max(10000).optional().default(0),
  status: z.enum(PUBLISH_STATUSES).optional().default('draft'),
});

const mediaCreateSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  title: z.string().trim().min(1, 'Title is required.').max(180),
  fileName: z.string().trim().min(1).max(240),
  mimeType: z.enum(['image/jpeg', 'image/png', 'image/webp', 'application/pdf']),
  sizeBytes: z.number().int().min(0).max(MAX_MEDIA_BYTES),
  url: z
    .string()
    .trim()
    .min(1)
    .max(7_500_000)
    .refine((v) => isSafeCmsUrl(v), { message: 'Invalid media URL.' }),
  category: z.string().trim().max(80).optional().default('General'),
  altText: z.string().trim().max(300).optional().default(''),
  caption: z.string().trim().max(600).optional().default(''),
});

const faqSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  question: z.string().trim().min(3).max(400),
  answer: z.string().trim().min(3).max(4000),
  category: z.string().trim().max(80).optional().default('General'),
  sortOrder: z.number().int().min(0).max(10000).optional().default(0),
  status: z.enum(PUBLISH_STATUSES).optional().default('published'),
});

const workAreaSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9-]+$/, 'Slug must contain only lowercase letters, numbers, and hyphens.'),
  title: z.string().trim().min(1).max(160),
  tagline: z.string().trim().max(400).optional().default(''),
  overview: z.string().max(10000).optional().default(''),
  mandatePoints: z.array(z.string().trim().max(400)).max(20).optional().default([]),
  relatedResearchCategory: z.string().trim().max(100).optional().default(''),
  iconName: z.string().trim().max(60).optional().default('BookOpen'),
  displayOrder: z.number().int().min(0).max(1000).optional().default(0),
  status: z.enum(PUBLISH_STATUSES).optional().default('published'),
});

const navigationItemSchema = z.object({
  id: z.string().trim().min(1).max(100).optional(),
  menuLocation: z.enum(['header', 'footer_institution', 'footer_research']),
  parentId: z.string().trim().min(1).max(100).nullable().optional().default(null),
  label: z.string().trim().min(1, 'Label is required.').max(100),
  toPath: z
    .string()
    .trim()
    .min(1, 'Destination path is required.')
    .max(300)
    .refine(
      (v) =>
        (v.startsWith('/') && !v.startsWith('//')) ||
        v.startsWith('https://') ||
        v.startsWith('http://'),
      { message: 'Path must start with /, https://, or http://.' }
    ),
  sortOrder: z.number().int().min(0).max(1000).optional().default(0),
  isActive: z.boolean().optional().default(true),
});

export function registerPublicCmsRoutes(app: Express): void {
  /* ==================== PUBLIC READ & SUBMISSION ENDPOINTS ==================== */

  app.get('/api/content/bootstrap', (req, res) => {
    let pagination: { limit: number; offset: number } | undefined;
    if (req.query.limit !== undefined) {
      const rawLimit = Number.parseInt(String(req.query.limit), 10);
      const rawOffset = Number.parseInt(String(req.query.offset ?? '0'), 10);
      const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(1, rawLimit)) : 50;
      const offset = Number.isFinite(rawOffset) ? Math.max(0, rawOffset) : 0;
      pagination = { limit, offset };
    }
    const data = buildPublicBootstrap(pagination);
    res.setHeader('Cache-Control', 'no-cache');
    res.json(data);
  });

  app.get('/api/public/search', (req, res) => {
    const q = String(req.query.q ?? '').trim().toLowerCase().slice(0, 120);
    const scope = String(req.query.scope ?? 'all').trim().toLowerCase();
    const boot = buildPublicBootstrap();
    const results: Array<{
      id: string;
      scope: string;
      typeLabel: string;
      title: string;
      summary: string;
      meta: string;
      to: string;
    }> = [];

    for (const r of boot.researchProjects) {
      results.push({
        id: `res-${r.id}`,
        scope: 'research',
        typeLabel: 'Research Project',
        title: r.title,
        summary: r.summary,
        meta: `${r.categoryName} · ${r.region} · ${r.projectStatus}`,
        to: `/research/${r.slug}`,
      });
    }
    for (const p of boot.publications) {
      results.push({
        id: `pub-${p.id}`,
        scope: 'publications',
        typeLabel: 'Publication',
        title: p.title,
        summary: p.abstract,
        meta: `${p.categoryName} · ${p.author} · ${p.year}`,
        to: `/publications/${p.slug}`,
      });
    }
    for (const prog of boot.programs) {
      results.push({
        id: `prog-${prog.id}`,
        scope: 'programs',
        typeLabel: 'Program',
        title: prog.title,
        summary: prog.summary,
        meta: `${prog.programStatus} program`,
        to: `/programs/${prog.slug}`,
      });
    }
    for (const n of boot.newsArticles) {
      results.push({
        id: `news-${n.id}`,
        scope: 'news',
        typeLabel: 'News & Insight',
        title: n.title,
        summary: n.summary,
        meta: `${n.category} · ${n.publicationDate}`,
        to: `/news/${n.slug}`,
      });
    }
    for (const ev of boot.events) {
      results.push({
        id: `evt-${ev.id}`,
        scope: 'events',
        typeLabel: 'Event',
        title: ev.title,
        summary: ev.description,
        meta: `${ev.date} · ${ev.venue}`,
        to: `/events/${ev.slug}`,
      });
    }
    for (const w of boot.workAreas) {
      results.push({
        id: `area-${w.slug}`,
        scope: 'focus-areas',
        typeLabel: 'Focus Area',
        title: w.title,
        summary: w.tagline,
        meta: 'Core Mandate',
        to: `/our-work/${w.slug}`,
      });
    }
    for (const t of boot.teamMembers) {
      results.push({
        id: `team-${t.id}`,
        scope: 'team',
        typeLabel: 'Team / Unit',
        title: t.name,
        summary: t.biography,
        meta: `${t.position} · ${t.unit}`,
        to: `/team/${t.slug}`,
      });
    }

    const filtered = results.filter((entry) => {
      if (scope !== 'all' && entry.scope !== scope) return false;
      if (!q) return true;
      return (
        entry.title.toLowerCase().includes(q) ||
        entry.summary.toLowerCase().includes(q) ||
        entry.meta.toLowerCase().includes(q) ||
        entry.typeLabel.toLowerCase().includes(q)
      );
    });

    res.json({ total: filtered.length, items: filtered.slice(0, 100) });
  });

  app.post('/api/public/contact', (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit('public_contact', ip, 10, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many messages sent recently. Please try again later.' });
      return;
    }
    const parsed = contactSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodErr(parsed.error) });
      return;
    }
    const id = generateId('msg');
    const now = new Date().toISOString();
    const d = parsed.data;

    db.exec('BEGIN');
    try {
      db.prepare(`
        INSERT INTO contact_messages (id, sender_name, email, subject, message, is_read, is_archived, submitted_at)
        VALUES (?, ?, ?, ?, ?, 0, 0, ?)
      `).run(id, d.senderName, d.email, d.subject, d.message, now);

      createNotification({
        title: `New contact message: ${d.subject}`,
        body: `Received from ${d.senderName} (${d.email}).`,
        type: 'submission',
        entityType: 'contact_message',
        entityId: id,
      });
      writeAuditLog({
        actorName: d.senderName,
        actorRole: 'public',
        action: 'create',
        entityType: 'contact_message',
        entityId: id,
        summary: `New contact message received from ${d.senderName}.`,
        ipAddress: ip,
      });
      db.exec('COMMIT');
    } catch {
      db.exec('ROLLBACK');
      res.status(500).json({ error: 'Failed to save your message. Please try again.' });
      return;
    }

    res.status(201).json({
      ok: true,
      message: {
        id,
        senderName: d.senderName,
        email: d.email,
        subject: d.subject,
        message: d.message,
        read: false,
        archived: false,
        submittedAt: now,
      },
    });
  });

  app.post('/api/public/inquiries', (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit('public_inquiry', ip, 10, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many inquiries sent recently. Please try again later.' });
      return;
    }
    const parsed = inquirySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodErr(parsed.error) });
      return;
    }
    const id = generateId('inq');
    const now = new Date().toISOString();
    const d = parsed.data;

    db.exec('BEGIN');
    try {
      db.prepare(`
        INSERT INTO partnership_inquiries (id, organization, contact_person, email, inquiry_type, message, submitted_at, status, internal_notes)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'new', '')
      `).run(id, d.organization, d.contactPerson, d.email, d.inquiryType, d.message, now);

      createNotification({
        title: `New partnership inquiry: ${d.organization}`,
        body: `${d.inquiryType} submitted by ${d.contactPerson}.`,
        type: 'submission',
        entityType: 'partnership_inquiry',
        entityId: id,
      });
      writeAuditLog({
        actorName: d.contactPerson,
        actorRole: 'public',
        action: 'create',
        entityType: 'partnership_inquiry',
        entityId: id,
        summary: `Partnership inquiry received from ${d.organization}.`,
        ipAddress: ip,
      });
      db.exec('COMMIT');
    } catch {
      db.exec('ROLLBACK');
      res.status(500).json({ error: 'Failed to record partnership inquiry. Please try again.' });
      return;
    }

    res.status(201).json({
      ok: true,
      inquiry: {
        id,
        organization: d.organization,
        contactPerson: d.contactPerson,
        email: d.email,
        inquiryType: d.inquiryType,
        message: d.message,
        submittedAt: now,
        status: 'new',
        internalNotes: '',
      },
    });
  });
}

export function registerAdminCmsRoutes(
  app: Express,
  requirePermission: (permission: string) => (req: CmsAuthRequest, res: Response, next: NextFunction) => void
): void {
  /* ==================== ADMIN BOOTSTRAP ==================== */
  app.get('/api/admin/content/bootstrap', (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    res.setHeader('Cache-Control', 'no-store');
    res.json(buildAdminBootstrap(actor));
  });

  /* ==================== PAGES ==================== */
  app.put('/api/admin/content/pages/:id', requirePermission('manage_content'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const parsed = pageSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodErr(parsed.error) });
      return;
    }
    const id = String(req.params.id || parsed.data.id || generateId('page')).slice(0, 100);
    const d = parsed.data;
    const status = effectivePublishStatus(d.status, actor);
    const slug = slugifySafe(d.slug || d.title, id);
    const now = new Date().toISOString();

    const conflict = db.prepare('SELECT id FROM pages WHERE slug = ? AND id != ?').get(slug, id);
    if (conflict) {
      res.status(409).json({ error: 'Another page already uses that URL slug.' });
      return;
    }

    const exists = db.prepare('SELECT id FROM pages WHERE id = ?').get(id);
    if (exists) {
      db.prepare(`
        UPDATE pages
        SET title = ?, slug = ?, short_description = ?, content = ?, featured_image = ?,
            seo_title = ?, meta_description = ?, status = ?, updated_by_name = ?,
            updated_by_user_id = ?, updated_at = ?, deleted_at = NULL
        WHERE id = ?
      `).run(
        d.title, slug, d.shortDescription, d.content, d.featuredImage,
        d.seoTitle, d.metaDescription, status, actor.fullName, actor.id, now, id
      );
    } else {
      db.prepare(`
        INSERT INTO pages (
          id, title, slug, short_description, content, featured_image,
          seo_title, meta_description, status, updated_by_name, updated_by_user_id, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id, d.title, slug, d.shortDescription, d.content, d.featuredImage,
        d.seoTitle, d.metaDescription, status, actor.fullName, actor.id, now, now
      );
    }

    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: status === 'published' ? 'publish' : exists ? 'update' : 'create',
      entityType: 'page',
      entityId: id,
      summary: `${exists ? 'Updated' : 'Created'} page "${d.title}" (${status}).`,
      ipAddress: getClientIp(req),
    });

    const row = db.prepare('SELECT * FROM pages WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({ record: mapPage(row) });
  });

  app.delete('/api/admin/content/pages/:id', requirePermission('delete_content'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const id = String(req.params.id ?? '');
    const row = db.prepare('SELECT id, title FROM pages WHERE id = ? AND deleted_at IS NULL').get(id) as
      | { id: string; title: string }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Page not found.' });
      return;
    }
    db.prepare('UPDATE pages SET deleted_at = ?, updated_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      new Date().toISOString(),
      id
    );
    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'delete',
      entityType: 'page',
      entityId: id,
      summary: `Deleted page "${row.title}".`,
      ipAddress: getClientIp(req),
    });
    res.json({ ok: true });
  });

  /* ==================== RESEARCH PROJECTS ==================== */
  app.put('/api/admin/content/research/:id', requirePermission('manage_content'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const parsed = researchSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodErr(parsed.error) });
      return;
    }
    const id = String(req.params.id || parsed.data.id || generateId('res')).slice(0, 100);
    const d = parsed.data;
    const publishStatus = effectivePublishStatus(d.publishStatus, actor);
    const slug = slugifySafe(d.slug || d.title, id);
    const now = new Date().toISOString();

    const conflict = db.prepare('SELECT id FROM research_projects WHERE slug = ? AND id != ?').get(slug, id);
    if (conflict) {
      res.status(409).json({ error: 'Another research project already uses that slug.' });
      return;
    }

    const cat = d.categoryId
      ? (db.prepare('SELECT id, name FROM research_categories WHERE id = ?').get(d.categoryId) as
          | { id: string; name: string }
          | undefined)
      : undefined;
    const catId = cat?.id ?? null;
    const catName = cat?.name ?? d.categoryName;

    const exists = db.prepare('SELECT id FROM research_projects WHERE id = ?').get(id);
    if (exists) {
      db.prepare(`
        UPDATE research_projects
        SET title = ?, slug = ?, category_id = ?, category_name = ?, project_status = ?, publish_status = ?,
            region = ?, phase_label = ?, summary = ?, description = ?, objectives_json = ?,
            methodology = ?, lead_unit = ?, start_year = ?, image_url = ?, image_alt = ?,
            document_url = ?, document_name = ?, featured = ?, updated_at = ?, deleted_at = NULL
        WHERE id = ?
      `).run(
        d.title, slug, catId, catName, d.projectStatus, publishStatus,
        d.region, d.phaseLabel, d.summary, d.description, JSON.stringify(d.objectives),
        d.methodology, d.leadUnit, d.startYear, d.imageUrl, d.imageAlt,
        d.documentUrl, d.documentName, d.featured ? 1 : 0, now, id
      );
    } else {
      db.prepare(`
        INSERT INTO research_projects (
          id, title, slug, category_id, category_name, project_status, publish_status,
          region, phase_label, summary, description, objectives_json, methodology,
          lead_unit, start_year, image_url, image_alt, document_url, document_name,
          featured, author_id, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id, d.title, slug, catId, catName, d.projectStatus, publishStatus,
        d.region, d.phaseLabel, d.summary, d.description, JSON.stringify(d.objectives),
        d.methodology, d.leadUnit, d.startYear, d.imageUrl, d.imageAlt,
        d.documentUrl, d.documentName, d.featured ? 1 : 0, actor.id, now, now
      );
    }

    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: publishStatus === 'published' ? 'publish' : exists ? 'update' : 'create',
      entityType: 'research_project',
      entityId: id,
      summary: `${exists ? 'Updated' : 'Created'} research "${d.title}" (${publishStatus}).`,
      ipAddress: getClientIp(req),
    });

    const row = db.prepare('SELECT * FROM research_projects WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({ record: mapResearch(row) });
  });

  app.delete('/api/admin/content/research/:id', requirePermission('delete_content'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const id = String(req.params.id ?? '');
    const row = db.prepare('SELECT id, title FROM research_projects WHERE id = ? AND deleted_at IS NULL').get(id) as
      | { id: string; title: string }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Research project not found.' });
      return;
    }
    db.prepare('UPDATE research_projects SET deleted_at = ?, updated_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      new Date().toISOString(),
      id
    );
    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'delete',
      entityType: 'research_project',
      entityId: id,
      summary: `Deleted research "${row.title}".`,
      ipAddress: getClientIp(req),
    });
    res.json({ ok: true });
  });

  /* ==================== PUBLICATIONS ==================== */
  app.put('/api/admin/content/publications/:id', requirePermission('manage_content'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const parsed = publicationSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodErr(parsed.error) });
      return;
    }
    const id = String(req.params.id || parsed.data.id || generateId('pub')).slice(0, 100);
    const d = parsed.data;
    const status = effectivePublishStatus(d.status, actor);
    const slug = slugifySafe(d.slug || d.title, id);
    const now = new Date().toISOString();

    const conflict = db.prepare('SELECT id FROM publications WHERE slug = ? AND id != ?').get(slug, id);
    if (conflict) {
      res.status(409).json({ error: 'Another publication already uses that slug.' });
      return;
    }

    let pdfUrl = d.pdfUrl;
    if (pdfUrl.startsWith('data:')) {
      const saved = persistUploadedDataUrl(pdfUrl, true);
      if (!saved.ok) {
        res.status(400).json({ error: saved.error });
        return;
      }
      pdfUrl = saved.url;
    }

    const cat = db.prepare('SELECT slug, name FROM publication_categories WHERE slug = ?').get(d.categorySlug) as
      | { slug: string; name: string }
      | undefined;
    const categorySlug = cat?.slug ?? null;
    const categoryName = cat?.name ?? d.categoryName;
    const year = d.year || d.publicationDate.slice(0, 4) || String(new Date().getFullYear());

    const exists = db.prepare('SELECT id FROM publications WHERE id = ?').get(id);
    if (exists) {
      db.prepare(`
        UPDATE publications
        SET title = ?, slug = ?, author = ?, abstract = ?, publication_date = ?, year = ?,
            category_slug = ?, category_name = ?, cover_image = ?, pdf_url = ?, pdf_file_name = ?,
            pages = ?, status = ?, featured = ?, updated_at = ?, deleted_at = NULL
        WHERE id = ?
      `).run(
        d.title, slug, d.author, d.abstract, d.publicationDate, year,
        categorySlug, categoryName, d.coverImage, pdfUrl, d.pdfFileName,
        d.pages ?? null, status, d.featured ? 1 : 0, now, id
      );
    } else {
      db.prepare(`
        INSERT INTO publications (
          id, title, slug, author, abstract, publication_date, year, category_slug, category_name,
          cover_image, pdf_url, pdf_file_name, pages, status, featured, author_id, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id, d.title, slug, d.author, d.abstract, d.publicationDate, year, categorySlug, categoryName,
        d.coverImage, pdfUrl, d.pdfFileName, d.pages ?? null, status, d.featured ? 1 : 0, actor.id, now, now
      );
    }

    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: status === 'published' ? 'publish' : exists ? 'update' : 'create',
      entityType: 'publication',
      entityId: id,
      summary: `${exists ? 'Updated' : 'Created'} publication "${d.title}" (${status}).`,
      ipAddress: getClientIp(req),
    });

    const row = db.prepare('SELECT * FROM publications WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({ record: mapPublication(row) });
  });

  app.delete('/api/admin/content/publications/:id', requirePermission('delete_content'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const id = String(req.params.id ?? '');
    const row = db.prepare('SELECT id, title FROM publications WHERE id = ? AND deleted_at IS NULL').get(id) as
      | { id: string; title: string }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Publication not found.' });
      return;
    }
    db.prepare('UPDATE publications SET deleted_at = ?, updated_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      new Date().toISOString(),
      id
    );
    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'delete',
      entityType: 'publication',
      entityId: id,
      summary: `Deleted publication "${row.title}".`,
      ipAddress: getClientIp(req),
    });
    res.json({ ok: true });
  });

  /* ==================== PROGRAMS ==================== */
  app.put('/api/admin/content/programs/:id', requirePermission('manage_content'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const parsed = programSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodErr(parsed.error) });
      return;
    }
    const id = String(req.params.id || parsed.data.id || generateId('prog')).slice(0, 100);
    const d = parsed.data;
    const publishStatus = effectivePublishStatus(d.publishStatus, actor);
    const slug = slugifySafe(d.slug || d.title, id);
    const now = new Date().toISOString();

    const conflict = db.prepare('SELECT id FROM programs WHERE slug = ? AND id != ?').get(slug, id);
    if (conflict) {
      res.status(409).json({ error: 'Another program already uses that slug.' });
      return;
    }

    const exists = db.prepare('SELECT id FROM programs WHERE id = ?').get(id);
    if (exists) {
      db.prepare(`
        UPDATE programs
        SET title = ?, slug = ?, summary = ?, description = ?, objectives_json = ?, activities_json = ?,
            image_url = ?, image_alt = ?, start_date = ?, end_date = ?, program_status = ?,
            publish_status = ?, featured = ?, updated_at = ?, deleted_at = NULL
        WHERE id = ?
      `).run(
        d.title, slug, d.summary, d.description, JSON.stringify(d.objectives), JSON.stringify(d.activities),
        d.imageUrl, d.imageAlt, d.startDate ?? null, d.endDate ?? null, d.programStatus,
        publishStatus, d.featured ? 1 : 0, now, id
      );
    } else {
      db.prepare(`
        INSERT INTO programs (
          id, title, slug, summary, description, objectives_json, activities_json,
          image_url, image_alt, start_date, end_date, program_status, publish_status,
          featured, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id, d.title, slug, d.summary, d.description, JSON.stringify(d.objectives), JSON.stringify(d.activities),
        d.imageUrl, d.imageAlt, d.startDate ?? null, d.endDate ?? null, d.programStatus,
        publishStatus, d.featured ? 1 : 0, now, now
      );
    }

    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: publishStatus === 'published' ? 'publish' : exists ? 'update' : 'create',
      entityType: 'program',
      entityId: id,
      summary: `${exists ? 'Updated' : 'Created'} program "${d.title}".`,
      ipAddress: getClientIp(req),
    });

    const row = db.prepare('SELECT * FROM programs WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({ record: mapProgram(row) });
  });

  app.delete('/api/admin/content/programs/:id', requirePermission('delete_content'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const id = String(req.params.id ?? '');
    const row = db.prepare('SELECT id, title FROM programs WHERE id = ? AND deleted_at IS NULL').get(id) as
      | { id: string; title: string }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Program not found.' });
      return;
    }
    db.prepare('UPDATE programs SET deleted_at = ?, updated_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      new Date().toISOString(),
      id
    );
    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'delete',
      entityType: 'program',
      entityId: id,
      summary: `Deleted program "${row.title}".`,
      ipAddress: getClientIp(req),
    });
    res.json({ ok: true });
  });

  /* ==================== NEWS ARTICLES ==================== */
  app.put('/api/admin/content/news/:id', requirePermission('manage_content'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const parsed = newsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodErr(parsed.error) });
      return;
    }
    const id = String(req.params.id || parsed.data.id || generateId('news')).slice(0, 100);
    const d = parsed.data;
    const status = effectivePublishStatus(d.status, actor);
    const slug = slugifySafe(d.slug || d.title, id);
    const now = new Date().toISOString();

    const conflict = db.prepare('SELECT id FROM news_articles WHERE slug = ? AND id != ?').get(slug, id);
    if (conflict) {
      res.status(409).json({ error: 'Another article already uses that slug.' });
      return;
    }

    const exists = db.prepare('SELECT id FROM news_articles WHERE id = ?').get(id);
    if (exists) {
      db.prepare(`
        UPDATE news_articles
        SET title = ?, slug = ?, summary = ?, content = ?, featured_image = ?, featured_image_alt = ?,
            author = ?, category = ?, tags_json = ?, publication_date = ?, status = ?,
            seo_title = ?, meta_description = ?, updated_at = ?, deleted_at = NULL
        WHERE id = ?
      `).run(
        d.title, slug, d.summary, d.content, d.featuredImage, d.featuredImageAlt,
        d.author, d.category, JSON.stringify(d.tags), d.publicationDate, status,
        d.seoTitle, d.metaDescription, now, id
      );
    } else {
      db.prepare(`
        INSERT INTO news_articles (
          id, title, slug, summary, content, featured_image, featured_image_alt,
          author, category, tags_json, publication_date, status, seo_title,
          meta_description, author_id, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id, d.title, slug, d.summary, d.content, d.featuredImage, d.featuredImageAlt,
        d.author, d.category, JSON.stringify(d.tags), d.publicationDate, status,
        d.seoTitle, d.metaDescription, actor.id, now, now
      );
    }

    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: status === 'published' ? 'publish' : exists ? 'update' : 'create',
      entityType: 'news_article',
      entityId: id,
      summary: `${exists ? 'Updated' : 'Created'} article "${d.title}".`,
      ipAddress: getClientIp(req),
    });

    const row = db.prepare('SELECT * FROM news_articles WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({ record: mapNews(row) });
  });

  app.delete('/api/admin/content/news/:id', requirePermission('delete_content'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const id = String(req.params.id ?? '');
    const row = db.prepare('SELECT id, title FROM news_articles WHERE id = ? AND deleted_at IS NULL').get(id) as
      | { id: string; title: string }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Article not found.' });
      return;
    }
    db.prepare('UPDATE news_articles SET deleted_at = ?, updated_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      new Date().toISOString(),
      id
    );
    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'delete',
      entityType: 'news_article',
      entityId: id,
      summary: `Deleted article "${row.title}".`,
      ipAddress: getClientIp(req),
    });
    res.json({ ok: true });
  });

  /* ==================== EVENTS ==================== */
  app.put('/api/admin/content/events/:id', requirePermission('manage_content'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const parsed = eventSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodErr(parsed.error) });
      return;
    }
    const id = String(req.params.id || parsed.data.id || generateId('evt')).slice(0, 100);
    const d = parsed.data;
    const publishStatus = effectivePublishStatus(d.publishStatus, actor);
    const slug = slugifySafe(d.slug || d.title, id);
    const now = new Date().toISOString();

    const conflict = db.prepare('SELECT id FROM events WHERE slug = ? AND id != ?').get(slug, id);
    if (conflict) {
      res.status(409).json({ error: 'Another event already uses that slug.' });
      return;
    }

    const exists = db.prepare('SELECT id FROM events WHERE id = ?').get(id);
    if (exists) {
      db.prepare(`
        UPDATE events
        SET title = ?, slug = ?, description = ?, venue = ?, date = ?, time = ?,
            featured_image = ?, registration_info = ?, event_status = ?, publish_status = ?,
            updated_at = ?, deleted_at = NULL
        WHERE id = ?
      `).run(
        d.title, slug, d.description, d.venue, d.date, d.time,
        d.featuredImage, d.registrationInfo, d.eventStatus, publishStatus, now, id
      );
    } else {
      db.prepare(`
        INSERT INTO events (
          id, title, slug, description, venue, date, time, featured_image,
          registration_info, event_status, publish_status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        id, d.title, slug, d.description, d.venue, d.date, d.time,
        d.featuredImage, d.registrationInfo, d.eventStatus, publishStatus, now, now
      );
    }

    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: publishStatus === 'published' ? 'publish' : exists ? 'update' : 'create',
      entityType: 'event',
      entityId: id,
      summary: `${exists ? 'Updated' : 'Created'} event "${d.title}" (${publishStatus}).`,
      ipAddress: getClientIp(req),
    });

    const row = db.prepare('SELECT * FROM events WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({ record: mapEvent(row) });
  });

  app.delete('/api/admin/content/events/:id', requirePermission('delete_content'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const id = String(req.params.id ?? '');
    const row = db.prepare('SELECT id, title FROM events WHERE id = ? AND deleted_at IS NULL').get(id) as
      | { id: string; title: string }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Event not found.' });
      return;
    }
    db.prepare('UPDATE events SET deleted_at = ?, updated_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      new Date().toISOString(),
      id
    );
    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'delete',
      entityType: 'event',
      entityId: id,
      summary: `Deleted event "${row.title}".`,
      ipAddress: getClientIp(req),
    });
    res.json({ ok: true });
  });

  /* ==================== GALLERY ==================== */
  app.put('/api/admin/content/gallery/:id', requirePermission('manage_content'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const parsed = gallerySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodErr(parsed.error) });
      return;
    }
    const id = String(req.params.id || parsed.data.id || generateId('gal')).slice(0, 100);
    const d = parsed.data;
    const status = effectivePublishStatus(d.status, actor);
    const now = new Date().toISOString();

    let url = d.url;
    if (url.startsWith('data:')) {
      const saved = persistUploadedDataUrl(url, false);
      if (!saved.ok) {
        res.status(400).json({ error: saved.error });
        return;
      }
      url = saved.url;
    }

    const exists = db.prepare('SELECT id FROM gallery_items WHERE id = ?').get(id);
    if (exists) {
      db.prepare(`
        UPDATE gallery_items
        SET title = ?, media_type = ?, url = ?, caption = ?, alt_text = ?,
            category = ?, sort_order = ?, status = ?, updated_at = ?, deleted_at = NULL
        WHERE id = ?
      `).run(d.title, d.mediaType, url, d.caption, d.altText, d.category, d.sortOrder, status, now, id);
    } else {
      db.prepare(`
        INSERT INTO gallery_items (
          id, title, media_type, url, caption, alt_text, category, sort_order, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, d.title, d.mediaType, url, d.caption, d.altText, d.category, d.sortOrder, status, now, now);
    }

    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: status === 'published' ? 'publish' : exists ? 'update' : 'create',
      entityType: 'gallery_item',
      entityId: id,
      summary: `${exists ? 'Updated' : 'Added'} gallery item "${d.title}".`,
      ipAddress: getClientIp(req),
    });

    const row = db.prepare('SELECT * FROM gallery_items WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({ record: mapGallery(row) });
  });

  app.delete('/api/admin/content/gallery/:id', requirePermission('delete_content'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const id = String(req.params.id ?? '');
    const row = db.prepare('SELECT id, title FROM gallery_items WHERE id = ? AND deleted_at IS NULL').get(id) as
      | { id: string; title: string }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Gallery item not found.' });
      return;
    }
    db.prepare('UPDATE gallery_items SET deleted_at = ?, updated_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      new Date().toISOString(),
      id
    );
    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'delete',
      entityType: 'gallery_item',
      entityId: id,
      summary: `Removed gallery item "${row.title}".`,
      ipAddress: getClientIp(req),
    });
    res.json({ ok: true });
  });

  /* ==================== TEAM MEMBERS ==================== */
  app.put('/api/admin/content/team/:id', requirePermission('manage_content'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const parsed = teamSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodErr(parsed.error) });
      return;
    }
    const id = String(req.params.id || parsed.data.id || generateId('team')).slice(0, 100);
    const d = parsed.data;
    const status = effectivePublishStatus(d.status, actor);
    const slug = slugifySafe(d.slug || d.name, id);
    const now = new Date().toISOString();

    const conflict = db.prepare('SELECT id FROM team_members WHERE slug = ? AND id != ?').get(slug, id);
    if (conflict) {
      res.status(409).json({ error: 'Another team profile already uses that slug.' });
      return;
    }

    const exists = db.prepare('SELECT id FROM team_members WHERE id = ?').get(id);
    if (exists) {
      db.prepare(`
        UPDATE team_members
        SET name = ?, slug = ?, position = ?, unit = ?, biography = ?, photo_url = ?,
            profile_notes = ?, display_order = ?, status = ?, updated_at = ?, deleted_at = NULL
        WHERE id = ?
      `).run(d.name, slug, d.position, d.unit, d.biography, d.photoUrl, d.profileNotes, d.displayOrder, status, now, id);
    } else {
      db.prepare(`
        INSERT INTO team_members (
          id, name, slug, position, unit, biography, photo_url, profile_notes,
          display_order, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, d.name, slug, d.position, d.unit, d.biography, d.photoUrl, d.profileNotes, d.displayOrder, status, now, now);
    }

    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: exists ? 'update' : 'create',
      entityType: 'team_member',
      entityId: id,
      summary: `${exists ? 'Updated' : 'Added'} team profile "${d.name}".`,
      ipAddress: getClientIp(req),
    });

    const row = db.prepare('SELECT * FROM team_members WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({ record: mapTeam(row) });
  });

  app.delete('/api/admin/content/team/:id', requirePermission('delete_content'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const id = String(req.params.id ?? '');
    const row = db.prepare('SELECT id, name FROM team_members WHERE id = ? AND deleted_at IS NULL').get(id) as
      | { id: string; name: string }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Team profile not found.' });
      return;
    }
    db.prepare('UPDATE team_members SET deleted_at = ?, updated_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      new Date().toISOString(),
      id
    );
    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'delete',
      entityType: 'team_member',
      entityId: id,
      summary: `Deleted team profile "${row.name}".`,
      ipAddress: getClientIp(req),
    });
    res.json({ ok: true });
  });

  /* ==================== MEDIA ASSETS ==================== */
  app.put('/api/admin/content/media/:id', requirePermission('manage_content'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const parsed = mediaCreateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodErr(parsed.error) });
      return;
    }
    const id = String(req.params.id || parsed.data.id || generateId('med')).slice(0, 100);
    const d = parsed.data;
    const now = new Date().toISOString();

    let url = d.url;
    let mimeType = d.mimeType;
    let sizeBytes = d.sizeBytes;
    if (url.startsWith('data:')) {
      const saved = persistUploadedDataUrl(url, true);
      if (!saved.ok) {
        res.status(400).json({ error: saved.error });
        return;
      }
      url = saved.url;
      mimeType = saved.mimeType as typeof d.mimeType;
      sizeBytes = saved.sizeBytes;
    }

    const exists = db.prepare('SELECT id FROM media_assets WHERE id = ?').get(id);
    if (exists) {
      db.prepare(`
        UPDATE media_assets
        SET title = ?, file_name = ?, mime_type = ?, size_bytes = ?, url = ?,
            category = ?, alt_text = ?, caption = ?, deleted_at = NULL
        WHERE id = ?
      `).run(d.title, d.fileName, mimeType, sizeBytes, url, d.category, d.altText, d.caption, id);
    } else {
      db.prepare(`
        INSERT INTO media_assets (
          id, title, file_name, mime_type, size_bytes, url, category, alt_text, caption,
          uploaded_at, uploaded_by, uploaded_by_user_id
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, d.title, d.fileName, mimeType, sizeBytes, url, d.category, d.altText, d.caption, now, actor.fullName, actor.id);
    }

    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: exists ? 'update' : 'create',
      entityType: 'media_asset',
      entityId: id,
      summary: `${exists ? 'Updated' : 'Uploaded'} media asset "${d.fileName}".`,
      ipAddress: getClientIp(req),
    });

    const row = db.prepare('SELECT * FROM media_assets WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({ record: mapMedia(row) });
  });

  app.delete('/api/admin/content/media/:id', requirePermission('delete_content'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const id = String(req.params.id ?? '');
    const row = db.prepare('SELECT id, file_name FROM media_assets WHERE id = ? AND deleted_at IS NULL').get(id) as
      | { id: string; file_name: string }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Media asset not found.' });
      return;
    }
    db.prepare('UPDATE media_assets SET deleted_at = ? WHERE id = ?').run(new Date().toISOString(), id);
    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'delete',
      entityType: 'media_asset',
      entityId: id,
      summary: `Deleted media asset "${row.file_name}".`,
      ipAddress: getClientIp(req),
    });
    res.json({ ok: true });
  });

  /* ==================== NAVIGATION ITEMS ==================== */
  app.put('/api/admin/content/navigation/:id', requirePermission('manage_settings'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const parsed = navigationItemSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodErr(parsed.error) });
      return;
    }
    const id = String(req.params.id || parsed.data.id || generateId('nav')).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 100);
    if (!id) {
      res.status(400).json({ error: 'Invalid navigation item ID.' });
      return;
    }
    const d = parsed.data;
    const parentId = d.parentId && d.parentId.length > 0 ? d.parentId : null;
    if (parentId === id) {
      res.status(400).json({ error: 'A navigation item cannot be its own parent.' });
      return;
    }
    if (parentId) {
      const parent = db
        .prepare('SELECT id, menu_location, parent_id FROM navigation_items WHERE id = ?')
        .get(parentId) as { id: string; menu_location: string; parent_id: string | null } | undefined;
      if (!parent) {
        res.status(400).json({ error: 'Parent navigation item does not exist.' });
        return;
      }
      if (parent.menu_location !== d.menuLocation) {
        res.status(400).json({ error: 'Parent navigation item must belong to the same menu location.' });
        return;
      }
      if (parent.parent_id !== null) {
        res.status(400).json({ error: 'Only one level of nested navigation dropdowns is supported.' });
        return;
      }
    }

    const now = new Date().toISOString();
    const exists = db.prepare('SELECT id FROM navigation_items WHERE id = ?').get(id);
    if (exists) {
      db.prepare(`
        UPDATE navigation_items
        SET menu_location = ?, parent_id = ?, label = ?, to_path = ?, sort_order = ?, is_active = ?, updated_at = ?
        WHERE id = ?
      `).run(d.menuLocation, parentId, d.label, d.toPath, d.sortOrder, d.isActive ? 1 : 0, now, id);
    } else {
      db.prepare(`
        INSERT INTO navigation_items (
          id, menu_location, parent_id, label, to_path, sort_order, is_active, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, d.menuLocation, parentId, d.label, d.toPath, d.sortOrder, d.isActive ? 1 : 0, now, now);
    }

    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: exists ? 'update' : 'create',
      entityType: 'navigation_item',
      entityId: id,
      summary: `${exists ? 'Updated' : 'Created'} navigation item "${d.label}" (${d.menuLocation}).`,
      ipAddress: getClientIp(req),
    });

    const row = db.prepare(`SELECT ${NAV_COLS} FROM navigation_items WHERE id = ?`).get(id) as Record<string, unknown>;
    res.json({ record: mapNav(row) });
  });

  app.delete('/api/admin/content/navigation/:id', requirePermission('manage_settings'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const id = String(req.params.id ?? '');
    const row = db.prepare('SELECT id, label FROM navigation_items WHERE id = ?').get(id) as
      | { id: string; label: string }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Navigation item not found.' });
      return;
    }

    let childCount = 0;
    db.exec('BEGIN');
    try {
      const cntRow = db.prepare('SELECT COUNT(*) AS cnt FROM navigation_items WHERE parent_id = ?').get(id) as {
        cnt: number;
      };
      childCount = Number(cntRow.cnt ?? 0);
      db.prepare('DELETE FROM navigation_items WHERE parent_id = ?').run(id);
      db.prepare('DELETE FROM navigation_items WHERE id = ?').run(id);
      writeAuditLog({
        actorUserId: actor.id,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: 'delete',
        entityType: 'navigation_item',
        entityId: id,
        summary: `Deleted navigation item "${row.label}"${childCount > 0 ? ` and ${childCount} child link(s)` : ''}.`,
        ipAddress: getClientIp(req),
      });
      db.exec('COMMIT');
    } catch {
      db.exec('ROLLBACK');
      res.status(500).json({ error: 'Failed to delete navigation item.' });
      return;
    }

    res.json({ ok: true, deletedChildren: childCount });
  });

  /* ==================== WORK AREAS & FAQS ==================== */
  app.put('/api/admin/content/work-areas/:slug', requirePermission('manage_content'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const parsed = workAreaSchema.safeParse({ ...req.body, slug: req.params.slug });
    if (!parsed.success) {
      res.status(400).json({ error: formatZodErr(parsed.error) });
      return;
    }
    const d = parsed.data;
    const status = effectivePublishStatus(d.status, actor);
    const now = new Date().toISOString();
    const exists = db.prepare('SELECT slug FROM work_areas WHERE slug = ?').get(d.slug);
    if (exists) {
      db.prepare(`
        UPDATE work_areas
        SET title = ?, tagline = ?, overview = ?, mandate_points_json = ?,
            related_research_category = ?, icon_name = ?, display_order = ?, status = ?,
            updated_at = ?, deleted_at = NULL
        WHERE slug = ?
      `).run(
        d.title, d.tagline, d.overview, JSON.stringify(d.mandatePoints),
        d.relatedResearchCategory, d.iconName, d.displayOrder, status, now, d.slug
      );
    } else {
      db.prepare(`
        INSERT INTO work_areas (
          slug, title, tagline, overview, mandate_points_json, related_research_category,
          icon_name, display_order, status, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        d.slug, d.title, d.tagline, d.overview, JSON.stringify(d.mandatePoints),
        d.relatedResearchCategory, d.iconName, d.displayOrder, status, now, now
      );
    }
    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: exists ? 'update' : 'create',
      entityType: 'work_area',
      entityId: d.slug,
      summary: `${exists ? 'Updated' : 'Created'} focus area "${d.title}".`,
      ipAddress: getClientIp(req),
    });
    const row = db.prepare(`SELECT ${WORK_AREA_COLS} FROM work_areas WHERE slug = ?`).get(d.slug) as Record<string, unknown>;
    res.json({ record: mapWorkArea(row) });
  });

  app.delete('/api/admin/content/work-areas/:slug', requirePermission('delete_content'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const slug = String(req.params.slug ?? '');
    const row = db.prepare('SELECT slug, title FROM work_areas WHERE slug = ? AND deleted_at IS NULL').get(slug) as
      | { slug: string; title: string }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Focus area not found.' });
      return;
    }
    const now = new Date().toISOString();
    db.prepare('UPDATE work_areas SET deleted_at = ?, updated_at = ? WHERE slug = ?').run(now, now, slug);
    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'delete',
      entityType: 'work_area',
      entityId: slug,
      summary: `Deleted focus area "${row.title}".`,
      ipAddress: getClientIp(req),
    });
    res.json({ ok: true });
  });

  app.put('/api/admin/content/faqs/:id', requirePermission('manage_content'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const parsed = faqSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodErr(parsed.error) });
      return;
    }
    const id = String(req.params.id || parsed.data.id || generateId('faq')).slice(0, 100);
    const d = parsed.data;
    const status = effectivePublishStatus(d.status, actor);
    const now = new Date().toISOString();
    const exists = db.prepare('SELECT id FROM faqs WHERE id = ?').get(id);
    if (exists) {
      db.prepare(`
        UPDATE faqs
        SET question = ?, answer = ?, category = ?, sort_order = ?, status = ?, updated_at = ?, deleted_at = NULL
        WHERE id = ?
      `).run(d.question, d.answer, d.category, d.sortOrder, status, now, id);
    } else {
      db.prepare(`
        INSERT INTO faqs (id, question, answer, category, sort_order, status, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, d.question, d.answer, d.category, d.sortOrder, status, now, now);
    }
    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: exists ? 'update' : 'create',
      entityType: 'faq',
      entityId: id,
      summary: `${exists ? 'Updated' : 'Created'} FAQ "${d.question.slice(0, 60)}".`,
      ipAddress: getClientIp(req),
    });
    const row = db.prepare(`SELECT ${FAQ_COLS} FROM faqs WHERE id = ?`).get(id) as Record<string, unknown>;
    res.json({ record: mapFaq(row) });
  });

  app.delete('/api/admin/content/faqs/:id', requirePermission('delete_content'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const id = String(req.params.id ?? '');
    const row = db.prepare('SELECT id FROM faqs WHERE id = ? AND deleted_at IS NULL').get(id);
    if (!row) {
      res.status(404).json({ error: 'FAQ not found.' });
      return;
    }
    db.prepare('UPDATE faqs SET deleted_at = ?, updated_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      new Date().toISOString(),
      id
    );
    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'delete',
      entityType: 'faq',
      entityId: id,
      summary: `Deleted FAQ ${id}.`,
      ipAddress: getClientIp(req),
    });
    res.json({ ok: true });
  });

  /* ==================== SUBMISSIONS (MESSAGES & INQUIRIES) ==================== */
  app.patch('/api/admin/content/messages/:id', requirePermission('manage_inquiries'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const id = String(req.params.id ?? '');
    const row = db.prepare('SELECT * FROM contact_messages WHERE id = ? AND deleted_at IS NULL').get(id) as
      | Record<string, unknown>
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Message not found.' });
      return;
    }
    const read = typeof req.body?.read === 'boolean' ? (req.body.read ? 1 : 0) : Number(row.is_read);
    const archived = typeof req.body?.archived === 'boolean' ? (req.body.archived ? 1 : 0) : Number(row.is_archived);
    db.prepare('UPDATE contact_messages SET is_read = ?, is_archived = ? WHERE id = ?').run(read, archived, id);
    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'update',
      entityType: 'contact_message',
      entityId: id,
      summary: `Updated message ${id}.`,
      ipAddress: getClientIp(req),
    });
    const updated = db.prepare('SELECT * FROM contact_messages WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({ record: mapMessage(updated) });
  });

  app.delete(
    '/api/admin/content/messages/:id',
    requirePermission('manage_inquiries'),
    requirePermission('delete_content'),
    (req: CmsAuthRequest, res) => {
      const actor = req.authUser!;
      const id = String(req.params.id ?? '');
      const row = db.prepare('SELECT id FROM contact_messages WHERE id = ? AND deleted_at IS NULL').get(id);
      if (!row) {
        res.status(404).json({ error: 'Message not found.' });
        return;
      }
      db.prepare('UPDATE contact_messages SET deleted_at = ? WHERE id = ?').run(new Date().toISOString(), id);
      writeAuditLog({
        actorUserId: actor.id,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: 'delete',
        entityType: 'contact_message',
        entityId: id,
        summary: `Deleted contact message ${id}.`,
        ipAddress: getClientIp(req),
      });
      res.json({ ok: true });
    }
  );

  app.patch('/api/admin/content/inquiries/:id', requirePermission('manage_inquiries'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const id = String(req.params.id ?? '');
    const row = db.prepare('SELECT * FROM partnership_inquiries WHERE id = ? AND deleted_at IS NULL').get(id) as
      | Record<string, unknown>
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Inquiry not found.' });
      return;
    }
    const allowedStatuses = new Set(['new', 'in_review', 'responded', 'archived']);
    const status =
      typeof req.body?.status === 'string' && allowedStatuses.has(req.body.status)
        ? req.body.status
        : String(row.status);
    const notes =
      typeof req.body?.internalNotes === 'string'
        ? req.body.internalNotes.slice(0, 5000)
        : String(row.internal_notes ?? '');
    db.prepare('UPDATE partnership_inquiries SET status = ?, internal_notes = ? WHERE id = ?').run(
      status,
      notes,
      id
    );
    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'update',
      entityType: 'partnership_inquiry',
      entityId: id,
      summary: `Updated inquiry ${id} (${status}).`,
      ipAddress: getClientIp(req),
    });
    const updated = db.prepare('SELECT * FROM partnership_inquiries WHERE id = ?').get(id) as Record<string, unknown>;
    res.json({ record: mapInquiry(updated) });
  });

  app.delete(
    '/api/admin/content/inquiries/:id',
    requirePermission('manage_inquiries'),
    requirePermission('delete_content'),
    (req: CmsAuthRequest, res) => {
      const actor = req.authUser!;
      const id = String(req.params.id ?? '');
      const row = db.prepare('SELECT id FROM partnership_inquiries WHERE id = ? AND deleted_at IS NULL').get(id);
      if (!row) {
        res.status(404).json({ error: 'Inquiry not found.' });
        return;
      }
      db.prepare('UPDATE partnership_inquiries SET deleted_at = ? WHERE id = ?').run(new Date().toISOString(), id);
      writeAuditLog({
        actorUserId: actor.id,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: 'delete',
        entityType: 'partnership_inquiry',
        entityId: id,
        summary: `Deleted partnership inquiry ${id}.`,
        ipAddress: getClientIp(req),
      });
      res.json({ ok: true });
    }
  );

  /* ==================== NOTIFICATIONS, BACKUPS & BASELINE RESTORE ==================== */
  app.patch('/api/admin/notifications/read-all', (_req: CmsAuthRequest, res) => {
    const info = db.prepare('UPDATE notifications SET is_read = 1 WHERE is_read = 0').run();
    res.json({ ok: true, updatedCount: Number(info.changes ?? 0) });
  });

  app.patch('/api/admin/notifications/:id/read', (req: CmsAuthRequest, res) => {
    const id = String(req.params.id ?? '');
    const row = db.prepare('SELECT id FROM notifications WHERE id = ?').get(id);
    if (!row) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ?').run(id);
    res.json({ ok: true });
  });

  app.delete('/api/admin/notifications/:id', requirePermission('manage_settings'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const id = String(req.params.id ?? '');
    const row = db.prepare('SELECT id, title FROM notifications WHERE id = ?').get(id) as
      | { id: string; title: string }
      | undefined;
    if (!row) {
      res.status(404).json({ error: 'Notification not found.' });
      return;
    }
    db.prepare('DELETE FROM notifications WHERE id = ?').run(id);
    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'delete',
      entityType: 'notification',
      entityId: id,
      summary: `Deleted notification "${row.title.slice(0, 60)}".`,
      ipAddress: getClientIp(req),
    });
    res.json({ ok: true });
  });

  app.post('/api/admin/backups', requirePermission('manage_settings'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    if (!checkRateLimit('db_backup', actor.id, 10, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many backup requests. Please wait a moment.' });
      return;
    }
    const backup = createDatabaseBackup('admin');
    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'settings_update',
      entityType: 'database',
      summary: `Created verified SQLite backup ${backup.fileName} (${backup.sizeBytes} bytes, integrity: ${backup.integrity}).`,
      ipAddress: getClientIp(req),
    });
    res.status(201).json({
      ok: true,
      backup: {
        fileName: backup.fileName,
        sizeBytes: backup.sizeBytes,
        createdAt: backup.createdAt,
        integrity: backup.integrity,
        prunedCount: backup.prunedCount,
      },
    });
  });

  app.post('/api/admin/content/restore-baseline', requirePermission('manage_settings'), (req: CmsAuthRequest, res) => {
    const actor = req.authUser!;
    const inserted = migrateBaselineContent(true, {
      id: actor.id,
      name: actor.fullName,
      role: actor.role,
    });
    res.json({ ok: true, inserted, data: buildAdminBootstrap(actor) });
  });
}
