import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { generateId, type AccountStatus, type RoleSlug } from './security.ts';

function resolveStoragePaths(): {
  dataDir: string;
  dbPath: string;
  uploadsDir: string;
  isCustomDataDir: boolean;
} {
  const rawDbPath = (process.env.SQLITE_DB_PATH ?? '').trim();
  const rawDataDir = (process.env.DATA_DIR ?? '').trim();

  if (rawDbPath) {
    const dbPath = path.resolve(rawDbPath);
    const dataDir = rawDataDir ? path.resolve(rawDataDir) : path.dirname(dbPath);
    return {
      dataDir,
      dbPath,
      uploadsDir: path.resolve(dataDir, 'uploads'),
      isCustomDataDir: true,
    };
  }

  const dataDir = rawDataDir ? path.resolve(rawDataDir) : path.resolve(process.cwd(), 'data');
  return {
    dataDir,
    dbPath: path.resolve(dataDir, 'xaladhalay.sqlite'),
    uploadsDir: path.resolve(dataDir, 'uploads'),
    isCustomDataDir: Boolean(rawDataDir),
  };
}

const storage = resolveStoragePaths();
export const DATA_DIR = storage.dataDir;
export const UPLOADS_DIR = storage.uploadsDir;
export const DB_PATH = storage.dbPath;
export const IS_CUSTOM_DATA_DIR = storage.isCustomDataDir;

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
fs.mkdirSync(UPLOADS_DIR, { recursive: true });

export const db = new DatabaseSync(DB_PATH);

db.exec('PRAGMA foreign_keys = ON;');
db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA busy_timeout = 5000;');
db.exec('PRAGMA synchronous = NORMAL;');
db.exec('PRAGMA temp_store = MEMORY;');

let dbClosed = false;

export function checkpointAndCloseDatabase(): void {
  if (dbClosed) return;
  dbClosed = true;
  try {
    db.exec('PRAGMA wal_checkpoint(TRUNCATE);');
  } catch {
    // Non-fatal if database is read-only or already shutting down
  }
  try {
    db.close();
  } catch {
    // Non-fatal on shutdown
  }
}

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS roles (
      slug TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      description TEXT NOT NULL,
      is_admin_tier INTEGER NOT NULL DEFAULT 0 CHECK (is_admin_tier IN (0, 1))
    );

    CREATE TABLE IF NOT EXISTS permissions (
      slug TEXT PRIMARY KEY,
      label TEXT NOT NULL,
      category TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS role_permissions (
      role_slug TEXT NOT NULL,
      permission_slug TEXT NOT NULL,
      PRIMARY KEY (role_slug, permission_slug),
      FOREIGN KEY (role_slug) REFERENCES roles(slug) ON DELETE CASCADE,
      FOREIGN KEY (permission_slug) REFERENCES permissions(slug) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      password_salt TEXT NOT NULL,
      role_slug TEXT NOT NULL DEFAULT 'user',
      status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'deactivated')),
      email_verified INTEGER NOT NULL DEFAULT 0 CHECK (email_verified IN (0, 1)),
      pending_email TEXT,
      email_verify_token_hash TEXT,
      email_verify_expires_at TEXT,
      reset_token_hash TEXT,
      reset_token_expires_at TEXT,
      failed_login_attempts INTEGER NOT NULL DEFAULT 0,
      locked_until TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      last_login_at TEXT,
      FOREIGN KEY (role_slug) REFERENCES roles(slug) ON UPDATE CASCADE
    );

    CREATE TABLE IF NOT EXISTS profiles (
      user_id TEXT PRIMARY KEY,
      full_name TEXT NOT NULL,
      phone TEXT NOT NULL DEFAULT '',
      country TEXT NOT NULL DEFAULT '',
      city TEXT NOT NULL DEFAULT '',
      organization TEXT NOT NULL DEFAULT '',
      position TEXT NOT NULL DEFAULT '',
      bio TEXT NOT NULL DEFAULT '',
      avatar_url TEXT,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS sessions (
      id TEXT PRIMARY KEY,
      token_hash TEXT NOT NULL UNIQUE,
      user_id TEXT NOT NULL,
      ip_address TEXT NOT NULL DEFAULT '',
      user_agent TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL,
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id TEXT PRIMARY KEY,
      timestamp TEXT NOT NULL,
      actor_user_id TEXT,
      actor_name TEXT NOT NULL,
      actor_role TEXT NOT NULL,
      action TEXT NOT NULL,
      entity_type TEXT NOT NULL,
      entity_id TEXT,
      summary TEXT NOT NULL,
      ip_address TEXT NOT NULL DEFAULT '',
      FOREIGN KEY (actor_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS site_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1),
      institution_name TEXT NOT NULL,
      short_name TEXT NOT NULL,
      tagline TEXT NOT NULL,
      logo_url TEXT NOT NULL DEFAULT '',
      location TEXT NOT NULL,
      email TEXT NOT NULL,
      phone TEXT NOT NULL,
      website TEXT NOT NULL,
      footer_description TEXT NOT NULL,
      default_seo_title TEXT NOT NULL,
      default_meta_description TEXT NOT NULL,
      social_twitter TEXT NOT NULL DEFAULT '',
      social_linkedin TEXT NOT NULL DEFAULT '',
      social_facebook TEXT NOT NULL DEFAULT '',
      social_youtube TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      updated_by_user_id TEXT,
      FOREIGN KEY (updated_by_user_id) REFERENCES users(id) ON DELETE SET NULL
    );

    DROP INDEX IF EXISTS idx_sessions_token;
    CREATE INDEX IF NOT EXISTS idx_users_role ON users(role_slug);
    CREATE INDEX IF NOT EXISTS idx_users_status ON users(status);
    CREATE INDEX IF NOT EXISTS idx_users_created ON users(created_at DESC);
    CREATE INDEX IF NOT EXISTS idx_users_reset_token ON users(reset_token_hash) WHERE reset_token_hash IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_users_verify_token ON users(email_verify_token_hash) WHERE email_verify_token_hash IS NOT NULL;
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON sessions(user_id);
    CREATE INDEX IF NOT EXISTS idx_sessions_active_expires ON sessions(expires_at) WHERE revoked_at IS NULL;
    CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_logs(timestamp DESC);
    CREATE INDEX IF NOT EXISTS idx_audit_actor ON audit_logs(actor_user_id);
    CREATE INDEX IF NOT EXISTS idx_audit_entity ON audit_logs(entity_type, entity_id, timestamp DESC);
  `);

  seedRolesAndPermissions();
  seedSiteSettings();
  pruneExpiredSessions();
}

export function pruneExpiredSessions(): void {
  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString();
  const now = new Date().toISOString();
  db.prepare(
    `DELETE FROM sessions WHERE (expires_at < ?) OR (revoked_at IS NOT NULL AND revoked_at < ?)`
  ).run(now, cutoff);
}

const ROLE_DEFS: Array<{ slug: RoleSlug; name: string; description: string; isAdminTier: number }> = [
  {
    slug: 'super_admin',
    name: 'Super Admin',
    description: 'Complete system administration, role management, institutional settings, and audit logs.',
    isAdminTier: 1,
  },
  {
    slug: 'admin',
    name: 'Admin',
    description: 'Authorised administrative functions including user records, profiles, content, and reports.',
    isAdminTier: 1,
  },
  {
    slug: 'editor',
    name: 'Editor',
    description: 'Editorial review, publishing, and content management across institutional modules.',
    isAdminTier: 1,
  },
  {
    slug: 'contributor',
    name: 'Contributor',
    description: 'Draft and submit content records for editorial review without publishing or admin user access.',
    isAdminTier: 1,
  },
  {
    slug: 'user',
    name: 'Client / User',
    description: 'Standard registered account with access strictly limited to own dashboard and profile.',
    isAdminTier: 0,
  },
];

const PERMISSION_DEFS: Array<{ slug: string; label: string; category: string }> = [
  { slug: 'manage_admins', label: 'Manage Administrators', category: 'Administration' },
  { slug: 'manage_roles', label: 'Manage Roles & Permissions', category: 'Administration' },
  { slug: 'manage_settings', label: 'Manage Site Settings', category: 'Administration' },
  { slug: 'view_audit_logs', label: 'View Audit Logs', category: 'Administration' },
  { slug: 'manage_users', label: 'Manage User Accounts', category: 'Users & Profiles' },
  { slug: 'manage_profiles', label: 'Manage User Profiles', category: 'Users & Profiles' },
  { slug: 'view_reports', label: 'View Reports & Analytics', category: 'Users & Profiles' },
  { slug: 'manage_content', label: 'Create & Edit Content', category: 'Content' },
  { slug: 'publish_content', label: 'Publish Content', category: 'Content' },
  { slug: 'delete_content', label: 'Delete Content', category: 'Content' },
  { slug: 'manage_inquiries', label: 'Manage Messages & Inquiries', category: 'Operations' },
];

const DEFAULT_ROLE_PERMISSIONS: Record<RoleSlug, string[]> = {
  super_admin: PERMISSION_DEFS.map((p) => p.slug),
  admin: [
    'manage_users',
    'manage_profiles',
    'view_reports',
    'manage_content',
    'publish_content',
    'delete_content',
    'manage_inquiries',
  ],
  editor: ['manage_content', 'publish_content', 'delete_content', 'manage_inquiries'],
  contributor: ['manage_content'],
  user: [],
};

function seedRolesAndPermissions(): void {
  const upsertRole = db.prepare(`
    INSERT INTO roles (slug, name, description, is_admin_tier)
    VALUES (?, ?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET
      name = excluded.name,
      description = excluded.description,
      is_admin_tier = excluded.is_admin_tier
  `);

  const upsertPerm = db.prepare(`
    INSERT INTO permissions (slug, label, category)
    VALUES (?, ?, ?)
    ON CONFLICT(slug) DO UPDATE SET
      label = excluded.label,
      category = excluded.category
  `);

  const countRolePerms = db.prepare(`
    SELECT COUNT(*) AS cnt FROM role_permissions WHERE role_slug = ?
  `);

  const insertRolePerm = db.prepare(`
    INSERT OR IGNORE INTO role_permissions (role_slug, permission_slug) VALUES (?, ?)
  `);

  for (const r of ROLE_DEFS) {
    upsertRole.run(r.slug, r.name, r.description, r.isAdminTier);
  }
  for (const p of PERMISSION_DEFS) {
    upsertPerm.run(p.slug, p.label, p.category);
  }
  for (const r of ROLE_DEFS) {
    const existing = countRolePerms.get(r.slug) as { cnt: number };
    // Only seed default permissions when role has none yet (preserves admin customizations)
    if (existing.cnt === 0) {
      for (const perm of DEFAULT_ROLE_PERMISSIONS[r.slug]) {
        insertRolePerm.run(r.slug, perm);
      }
    }
  }
}

export interface SiteSettingsRow {
  id: number;
  institution_name: string;
  short_name: string;
  tagline: string;
  logo_url: string;
  location: string;
  email: string;
  phone: string;
  website: string;
  footer_description: string;
  default_seo_title: string;
  default_meta_description: string;
  social_twitter: string;
  social_linkedin: string;
  social_facebook: string;
  social_youtube: string;
  updated_at: string;
  updated_by_user_id: string | null;
}

const DEFAULT_UPLOADED_LOGO_FILENAME = 'institute_emblem_1797945346491.jpg';

function copyInitialUploadedLogo(): string {
  const sourcePath = path.resolve(
    process.cwd(),
    'src',
    'assets',
    'images',
    DEFAULT_UPLOADED_LOGO_FILENAME
  );
  if (!fs.existsSync(sourcePath)) {
    return '';
  }
  const buffer = fs.readFileSync(sourcePath);
  if (buffer.length < 3 || buffer[0] !== 0xff || buffer[1] !== 0xd8 || buffer[2] !== 0xff) {
    return '';
  }
  const fileName = `${generateId('log').slice(4)}.jpg`;
  const target = path.resolve(UPLOADS_DIR, fileName);
  if (!target.startsWith(UPLOADS_DIR + path.sep)) {
    return '';
  }
  fs.writeFileSync(target, buffer);
  return `/api/uploads/${fileName}`;
}

function seedSiteSettings(): void {
  const existing = db.prepare('SELECT id, logo_url FROM site_settings WHERE id = 1').get() as
    | { id: number; logo_url: string }
    | undefined;
  if (existing) {
    return;
  }
  const initialLogoUrl = copyInitialUploadedLogo();
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO site_settings (
      id, institution_name, short_name, tagline, logo_url, location, email, phone, website,
      footer_description, default_seo_title, default_meta_description,
      social_twitter, social_linkedin, social_facebook, social_youtube, updated_at, updated_by_user_id
    ) VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', '', ?, '', ?, NULL)
  `).run(
    'Xaladhalay Institute of Peace Studies and Reconciliation',
    'Xaladhalay Institute',
    'Peace Studies & Reconciliation',
    initialLogoUrl,
    'Mogadishu, Somalia',
    'info@xaladhalay.so',
    '61 3454488',
    'https://xaladhalay.so',
    'Educational Research Centre advancing peacebuilding, conflict transformation, research, dialogue and reconciliation across Galmudug, Mogadishu, and wider Somalia.',
    'Xaladhalay Institute of Peace Studies and Reconciliation | Somalia',
    'Xaladhalay Institute of Peace Studies and Reconciliation in Mogadishu, Somalia advances research, dialogue, peacebuilding, and education.',
    'https://www.facebook.com/xaladhalay4peacestudies/',
    now
  );
}

export function getSiteSettingsRow(): SiteSettingsRow {
  const row = db.prepare('SELECT * FROM site_settings WHERE id = 1').get() as unknown as
    | SiteSettingsRow
    | undefined;
  if (!row) {
    seedSiteSettings();
    return db.prepare('SELECT * FROM site_settings WHERE id = 1').get() as unknown as SiteSettingsRow;
  }
  return row;
}

export function formatSiteSettingsResponse(row: SiteSettingsRow) {
  return {
    institutionName: row.institution_name,
    shortName: row.short_name,
    tagline: row.tagline,
    logoUrl: row.logo_url,
    location: row.location,
    email: row.email,
    phone: row.phone,
    website: row.website,
    footerDescription: row.footer_description,
    defaultSeoTitle: row.default_seo_title,
    defaultMetaDescription: row.default_meta_description,
    socialLinks: {
      twitter: row.social_twitter,
      linkedin: row.social_linkedin,
      facebook: row.social_facebook,
      youtube: row.social_youtube,
    },
    updatedAt: row.updated_at,
  };
}

export interface UserWithProfileRow {
  id: string;
  email: string;
  username: string;
  role_slug: RoleSlug;
  role_name: string;
  is_admin_tier: number;
  status: AccountStatus;
  email_verified: number;
  pending_email: string | null;
  created_at: string;
  updated_at: string;
  last_login_at: string | null;
  full_name: string;
  phone: string;
  country: string;
  city: string;
  organization: string;
  position: string;
  bio: string;
  avatar_url: string | null;
  profile_updated_at: string;
}

export function getRolePermissions(roleSlug: RoleSlug): string[] {
  const rows = db
    .prepare('SELECT permission_slug FROM role_permissions WHERE role_slug = ? ORDER BY permission_slug')
    .all(roleSlug) as Array<{ permission_slug: string }>;
  return rows.map((r) => r.permission_slug);
}

export function getAllRolePermissionsMap(): Map<RoleSlug, string[]> {
  const rows = db
    .prepare('SELECT role_slug, permission_slug FROM role_permissions ORDER BY role_slug, permission_slug')
    .all() as Array<{ role_slug: RoleSlug; permission_slug: string }>;
  const map = new Map<RoleSlug, string[]>();
  for (const row of rows) {
    const list = map.get(row.role_slug);
    if (list) list.push(row.permission_slug);
    else map.set(row.role_slug, [row.permission_slug]);
  }
  return map;
}

export function formatUserResponse(row: UserWithProfileRow, preloadedPermissions?: string[]) {
  const permissions = preloadedPermissions ?? getRolePermissions(row.role_slug);
  return {
    id: row.id,
    email: row.email,
    username: row.username,
    role: row.role_slug,
    roleName: row.role_name,
    isAdminTier: row.is_admin_tier === 1,
    status: row.status,
    active: row.status === 'active',
    emailVerified: row.email_verified === 1,
    pendingEmail: row.pending_email,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    lastLoginAt: row.last_login_at,
    fullName: row.full_name,
    phone: row.phone,
    country: row.country,
    city: row.city,
    organization: row.organization,
    position: row.position,
    title: row.position || row.role_name,
    bio: row.bio,
    avatarUrl: row.avatar_url,
    profileUpdatedAt: row.profile_updated_at,
    permissions,
  };
}

export function getUserWithProfileById(id: string): UserWithProfileRow | undefined {
  return db
    .prepare(`
      SELECT
        u.id, u.email, u.username, u.role_slug, r.name AS role_name, r.is_admin_tier,
        u.status, u.email_verified, u.pending_email, u.created_at, u.updated_at, u.last_login_at,
        COALESCE(p.full_name, u.username, u.email) AS full_name,
        COALESCE(p.phone, '') AS phone,
        COALESCE(p.country, '') AS country,
        COALESCE(p.city, '') AS city,
        COALESCE(p.organization, '') AS organization,
        COALESCE(p.position, '') AS position,
        COALESCE(p.bio, '') AS bio,
        p.avatar_url,
        COALESCE(p.updated_at, u.updated_at) AS profile_updated_at
      FROM users u
      JOIN roles r ON r.slug = u.role_slug
      LEFT JOIN profiles p ON p.user_id = u.id
      WHERE u.id = ?
    `)
    .get(id) as UserWithProfileRow | undefined;
}

export function writeAuditLog(params: {
  actorUserId?: string | null;
  actorName: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  summary: string;
  ipAddress?: string;
}): void {
  db.prepare(`
    INSERT INTO audit_logs (
      id, timestamp, actor_user_id, actor_name, actor_role,
      action, entity_type, entity_id, summary, ip_address
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    generateId('aud'),
    new Date().toISOString(),
    params.actorUserId ?? null,
    params.actorName.slice(0, 120),
    params.actorRole.slice(0, 40),
    params.action.slice(0, 60),
    params.entityType.slice(0, 60),
    params.entityId ?? null,
    params.summary.slice(0, 500),
    (params.ipAddress ?? '').slice(0, 64)
  );
}

export function countActiveSuperAdmins(): number {
  const row = db
    .prepare(`SELECT COUNT(*) AS cnt FROM users WHERE role_slug = 'super_admin' AND status = 'active'`)
    .get() as { cnt: number };
  return row.cnt;
}

export function countAllSuperAdmins(): number {
  const row = db
    .prepare(`SELECT COUNT(*) AS cnt FROM users WHERE role_slug = 'super_admin'`)
    .get() as { cnt: number };
  return row.cnt;
}

export function ensureUniqueUsername(desiredBase: string): string {
  const base = desiredBase.slice(0, 28) || 'member';
  const exists = db.prepare('SELECT 1 FROM users WHERE username = ?');
  if (!exists.get(base)) return base;
  for (let i = 1; i <= 9999; i++) {
    const candidate = `${base}-${i}`;
    if (!exists.get(candidate)) return candidate;
  }
  return `${base}-${Math.floor(Math.random() * 1000000)}`;
}

export function removeAvatarFileIfLocal(avatarUrl: string | null | undefined): void {
  if (!avatarUrl || !avatarUrl.startsWith('/api/uploads/')) return;
  const fileName = avatarUrl.slice('/api/uploads/'.length);
  if (!/^[a-f0-9-]{36}\.(jpg|png|webp)$/.test(fileName)) return;
  const resolved = path.resolve(UPLOADS_DIR, fileName);
  if (!resolved.startsWith(UPLOADS_DIR + path.sep)) return;
  try {
    if (fs.existsSync(resolved)) fs.unlinkSync(resolved);
  } catch {
    // Non-fatal cleanup error
  }
}
