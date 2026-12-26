import 'dotenv/config';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import express, { type NextFunction, type Request, type Response } from 'express';
import { z } from 'zod';
import {
  IS_CUSTOM_DATA_DIR,
  UPLOADS_DIR,
  checkpointAndCloseDatabase,
  countActiveSuperAdmins,
  countAllSuperAdmins,
  db,
  ensureUniqueUsername,
  formatSiteSettingsResponse,
  formatUserResponse,
  getAllRolePermissionsMap,
  getSiteSettingsRow,
  getUserWithProfileById,
  initDatabase,
  pruneExpiredSessions,
  removeAvatarFileIfLocal,
  writeAuditLog,
  type UserWithProfileRow,
} from './server/db.ts';
import {
  ADMIN_TIER_ROLES,
  LOCKOUT_MS,
  MAX_FAILED_LOGINS,
  MAX_LOGO_BYTES,
  RESET_TOKEN_TTL_MS,
  SESSION_TTL_MS,
  VERIFY_TOKEN_TTL_MS,
  checkRateLimit,
  clearSessionCookie,
  equalizeLoginTiming,
  extractSessionToken,
  generateId,
  generateOpaqueToken,
  getClientIp,
  hashPassword,
  hashToken,
  isHttpsRequest,
  maskEmail,
  sanitizeUsernameBase,
  setSessionCookie,
  validateAndDecodeAvatar,
  validateAndDecodeImage,
  verifyCsrfHeaderOrOrigin,
  verifyPassword,
  type AccountStatus,
  type RoleSlug,
} from './server/security.ts';
import { initCmsSchema } from './server/cmsSchema.ts';
import { registerAdminCmsRoutes, registerPublicCmsRoutes } from './server/cmsRoutes.ts';
import {
  buildPublicBaseUrl,
  getEmailConfigStatus,
  isEmailConfigured,
  sendEmailVerificationEmail,
  sendPasswordResetEmail,
} from './server/mailer.ts';

initDatabase();
initCmsSchema();

/**
 * If server-side bootstrap environment variables are configured, ensure the
 * configured Super Admin exists (never uses hardcoded fallback passwords).
 * Never overwrites an existing account's password, role, or status on restart.
 */
function ensureEnvBootstrapAdmin(): void {
  const email = process.env.ADMIN_BOOTSTRAP_EMAIL?.trim().toLowerCase();
  const password = process.env.ADMIN_BOOTSTRAP_PASSWORD;
  const fullName = process.env.ADMIN_BOOTSTRAP_NAME?.trim() || 'Super Administrator';
  if (!email && !password) return;
  if (!email || !password || password.length < 8) {
    console.warn(
      '[auth] ADMIN_BOOTSTRAP_EMAIL or ADMIN_BOOTSTRAP_PASSWORD is incomplete (password must be at least 8 characters). Bootstrap skipped.'
    );
    return;
  }

  const existing = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(email) as
    | { id: string }
    | undefined;
  if (existing) {
    // Preserve already-initialized accounts, passwords, roles, and statuses across restarts.
    const existingProfile = db
      .prepare('SELECT user_id FROM profiles WHERE user_id = ?')
      .get(existing.id) as { user_id: string } | undefined;
    if (!existingProfile) {
      db.prepare(`
        INSERT INTO profiles (user_id, full_name, position, updated_at)
        VALUES (?, ?, 'Super Administrator', ?)
      `).run(existing.id, fullName.slice(0, 120), new Date().toISOString());
    }
    return;
  }

  const { hash, salt } = hashPassword(password);
  const now = new Date().toISOString();
  const id = generateId('usr');
  const username = ensureUniqueUsername(sanitizeUsernameBase(email.split('@')[0] || 'admin'));
  db.exec('BEGIN');
  try {
    db.prepare(`
      INSERT INTO users (id, email, username, password_hash, password_salt, role_slug, status, email_verified, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 'super_admin', 'active', 1, ?, ?)
    `).run(id, email, username, hash, salt, now, now);
    db.prepare(`
      INSERT INTO profiles (user_id, full_name, position, updated_at)
      VALUES (?, ?, 'Super Administrator', ?)
    `).run(id, fullName.slice(0, 120), now);
    writeAuditLog({
      actorUserId: id,
      actorName: fullName,
      actorRole: 'super_admin',
      action: 'create',
      entityType: 'user',
      entityId: id,
      summary: 'Super Admin account synchronized from server environment configuration.',
    });
    db.exec('COMMIT');
    console.info('[auth] Super Admin account initialized from server environment configuration.');
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Ignore rollback failure if transaction closed
    }
    throw err;
  }
}

function logStartupAuthDiagnostics(): void {
  const superAdminCount = countAllSuperAdmins();
  const storageMode = IS_CUSTOM_DATA_DIR ? 'persistent_custom_path' : 'default_project_data_dir';
  console.info('[db] Authoritative auth database initialized', {
    engine: 'sqlite',
    storageMode,
    superAdminCount,
    emailConfigured: isEmailConfigured(),
  });
  if (process.env.NODE_ENV === 'production' && !IS_CUSTOM_DATA_DIR) {
    console.warn(
      '[db] WARNING: Using default ./data/xaladhalay.sqlite in production. Configure DATA_DIR or SQLITE_DB_PATH outside the deploy folder so user accounts survive publishing.'
    );
  }
  if (superAdminCount === 0) {
    console.warn(
      '[auth] WARNING: Zero Super Admin accounts exist in this database. Complete first-run setup at /admin/login or configure ADMIN_BOOTSTRAP_EMAIL and ADMIN_BOOTSTRAP_PASSWORD.'
    );
  }
}

ensureEnvBootstrapAdmin();
logStartupAuthDiagnostics();

// Periodically prune expired/old revoked sessions (unref so it never blocks shutdown)
setInterval(() => {
  try {
    pruneExpiredSessions();
  } catch {
    // Non-fatal maintenance error
  }
}, 6 * 60 * 60 * 1000).unref();

interface AuthenticatedRequest extends Request {
  authUser?: ReturnType<typeof formatUserResponse>;
  authSessionId?: string;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const USERNAME_RE = /^[a-z0-9][a-z0-9._-]{2,31}$/;
const PHONE_RE = /^[0-9+\-()\s]{0,30}$/;

const loginSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).regex(EMAIL_RE, 'Please enter a valid email address.'),
  password: z.string().min(1, 'Password is required.').max(128),
  portal: z.enum(['user', 'admin']).optional().default('user'),
});

const setupAdminSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
  email: z.string().trim().toLowerCase().max(254).regex(EMAIL_RE, 'Please enter a valid email address.'),
  password: z.string().min(8, 'Password must be at least 8 characters.').max(128),
});

const profileUpdateSchema = z.object({
  fullName: z.string().trim().min(2, 'Full name must be at least 2 characters.').max(120),
  username: z
    .string()
    .trim()
    .toLowerCase()
    .regex(USERNAME_RE, 'Username must be 3–32 characters (letters, numbers, dot, underscore, or hyphen).'),
  phone: z.string().trim().max(30).regex(PHONE_RE, 'Invalid phone number format.').default(''),
  country: z.string().trim().max(80).default(''),
  city: z.string().trim().max(80).default(''),
  organization: z.string().trim().max(160).default(''),
  position: z.string().trim().max(120).default(''),
  bio: z.string().trim().max(1500).default(''),
  email: z.string().trim().toLowerCase().max(254).regex(EMAIL_RE, 'Please enter a valid email address.').optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, 'Current password is required.').max(128),
  newPassword: z.string().min(8, 'New password must be at least 8 characters.').max(128),
});

const adminCreateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120),
  username: z.string().trim().toLowerCase().regex(USERNAME_RE).optional(),
  email: z.string().trim().toLowerCase().max(254).regex(EMAIL_RE),
  password: z.string().min(8).max(128),
  role: z.enum(['super_admin', 'admin', 'editor', 'contributor', 'user']).default('user'),
  position: z.string().trim().max(120).optional(),
  organization: z.string().trim().max(160).optional(),
  phone: z.string().trim().max(30).regex(PHONE_RE).optional(),
  country: z.string().trim().max(80).optional(),
  city: z.string().trim().max(80).optional(),
});

const adminUpdateUserSchema = z.object({
  fullName: z.string().trim().min(2).max(120).optional(),
  username: z.string().trim().toLowerCase().regex(USERNAME_RE).optional(),
  phone: z.string().trim().max(30).regex(PHONE_RE).optional(),
  country: z.string().trim().max(80).optional(),
  city: z.string().trim().max(80).optional(),
  organization: z.string().trim().max(160).optional(),
  position: z.string().trim().max(120).optional(),
  bio: z.string().trim().max(1500).optional(),
});

const adminRoleSchema = z.object({
  role: z.enum(['super_admin', 'admin', 'editor', 'contributor', 'user']),
});

const adminStatusSchema = z.object({
  status: z.enum(['active', 'suspended', 'deactivated']),
});

const forgotPasswordSchema = z.object({
  email: z.string().trim().toLowerCase().max(254).regex(EMAIL_RE, 'Please enter a valid email address.'),
});

const resetPasswordSchema = z.object({
  token: z.string().trim().min(16).max(256),
  newPassword: z.string().min(8, 'Password must be at least 8 characters.').max(128),
});

const verifyTokenSchema = z.object({
  token: z.string().trim().min(16).max(256),
});

const rolePermissionsSchema = z.object({
  permissions: z.array(z.string().trim().min(1).max(60)).max(50),
});

function isOptionalHttpUrl(val: string): boolean {
  if (!val) return true;
  try {
    const parsed = new URL(val);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

const siteSettingsSchema = z.object({
  institutionName: z.string().trim().min(2, 'Institution name is required.').max(160),
  shortName: z.string().trim().min(2, 'Short brand name is required.').max(80),
  tagline: z.string().trim().max(160).default(''),
  location: z.string().trim().max(120).default(''),
  email: z.string().trim().toLowerCase().max(254).regex(EMAIL_RE, 'Please provide a valid institutional email address.'),
  phone: z.string().trim().max(40).default(''),
  website: z
    .string()
    .trim()
    .max(254)
    .refine(isOptionalHttpUrl, 'Website URL must start with https:// or http://.')
    .default(''),
  footerDescription: z.string().trim().max(500).default(''),
  defaultSeoTitle: z.string().trim().max(160).optional(),
  defaultMetaDescription: z.string().trim().max(320).optional(),
  socialLinks: z
    .object({
      twitter: z.string().trim().max(300).refine(isOptionalHttpUrl, 'Twitter URL must start with https:// or http://.').optional(),
      linkedin: z.string().trim().max(300).refine(isOptionalHttpUrl, 'LinkedIn URL must start with https:// or http://.').optional(),
      facebook: z.string().trim().max(300).refine(isOptionalHttpUrl, 'Facebook URL must start with https:// or http://.').optional(),
      youtube: z.string().trim().max(300).refine(isOptionalHttpUrl, 'YouTube URL must start with https:// or http://.').optional(),
    })
    .optional(),
});

function createSession(req: Request, res: Response, userId: string): { token: string; sessionId: string } {
  const token = generateOpaqueToken(32);
  const tokenHash = hashToken(token);
  const sessionId = generateId('ses');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + SESSION_TTL_MS);

  db.prepare(`
    INSERT INTO sessions (id, token_hash, user_id, ip_address, user_agent, created_at, expires_at)
    VALUES (?, ?, ?, ?, ?, ?, ?)
  `).run(
    sessionId,
    tokenHash,
    userId,
    getClientIp(req),
    String(req.headers['user-agent'] ?? '').slice(0, 250),
    now.toISOString(),
    expiresAt.toISOString()
  );

  setSessionCookie(req, res, token);
  return { token, sessionId };
}

function resolveAuthenticatedUser(req: Request): {
  user: ReturnType<typeof formatUserResponse>;
  sessionId: string;
} | null {
  const token = extractSessionToken(req);
  if (!token) return null;
  const tokenHash = hashToken(token);

  const session = db
    .prepare(`
      SELECT id, user_id, expires_at, revoked_at
      FROM sessions
      WHERE token_hash = ?
    `)
    .get(tokenHash) as
    | { id: string; user_id: string; expires_at: string; revoked_at: string | null }
    | undefined;

  if (!session || session.revoked_at) return null;
  if (new Date(session.expires_at).getTime() <= Date.now()) {
    db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').run(new Date().toISOString(), session.id);
    return null;
  }

  const row = getUserWithProfileById(session.user_id);
  if (!row || row.status !== 'active') return null;

  return { user: formatUserResponse(row), sessionId: session.id };
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const resolved = resolveAuthenticatedUser(req);
  if (!resolved) {
    res.status(401).json({ error: 'Authentication required. Please sign in to continue.' });
    return;
  }
  req.authUser = resolved.user;
  req.authSessionId = resolved.sessionId;
  next();
}

function requireAdminTier(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const resolved = resolveAuthenticatedUser(req);
  if (!resolved) {
    res.status(401).json({ error: 'Authentication required. Please sign in to the Admin Portal.' });
    return;
  }
  if (!resolved.user.isAdminTier || !ADMIN_TIER_ROLES.has(resolved.user.role)) {
    writeAuditLog({
      actorUserId: resolved.user.id,
      actorName: resolved.user.fullName,
      actorRole: resolved.user.role,
      action: 'access_denied',
      entityType: 'admin_api',
      summary: `Blocked non-admin access attempt to ${req.method} ${req.path}`,
      ipAddress: getClientIp(req),
    });
    res.status(403).json({
      error: '403 Forbidden: Administrative privileges are required to access this resource.',
    });
    return;
  }
  req.authUser = resolved.user;
  req.authSessionId = resolved.sessionId;
  next();
}

function requirePermission(permission: string) {
  return (
    req: Request & { authUser?: { role: string; roleName: string; permissions: string[] } },
    res: Response,
    next: NextFunction
  ): void => {
    const user = req.authUser;
    if (!user) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    if (user.role === 'super_admin' || user.permissions.includes(permission)) {
      next();
      return;
    }
    res.status(403).json({
      error: `403 Forbidden: Your role (${user.roleName}) lacks permission (${permission}).`,
    });
  };
}

function saveAvatarBuffer(buffer: Buffer, ext: 'jpg' | 'png' | 'webp'): string {
  const fileName = `${generateId('avt').slice(4)}.${ext}`;
  const target = path.resolve(UPLOADS_DIR, fileName);
  if (!target.startsWith(UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid upload path.');
  }
  fs.writeFileSync(target, buffer);
  return `/api/uploads/${fileName}`;
}

function formatZodError(err: z.ZodError): string {
  return err.issues[0]?.message ?? 'Invalid input provided.';
}

async function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  const isProd = process.env.NODE_ENV === 'production';

  // Zero-dependency gzip compression for JSON API payloads >= 1 KB
  app.use('/api', (req, res, next) => {
    const accept = String(req.headers['accept-encoding'] ?? '');
    if (!accept.includes('gzip') || req.method === 'HEAD') {
      next();
      return;
    }
    const origJson = res.json.bind(res);
    res.json = (body: unknown) => {
      if (res.headersSent || res.getHeader('Content-Encoding')) {
        return origJson(body);
      }
      const serialized = JSON.stringify(body);
      if (serialized.length < 1024) {
        return origJson(body);
      }
      const buf = Buffer.from(serialized, 'utf8');
      zlib.gzip(buf, (err, compressed) => {
        if (err || res.headersSent) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(buf);
          return;
        }
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.setHeader('Content-Encoding', 'gzip');
        res.setHeader('Vary', 'Accept-Encoding');
        res.setHeader('Content-Length', String(compressed.length));
        res.end(compressed);
      });
      return res;
    };
    next();
  });

  // Security headers + strict same-origin CORS (no wildcard on authenticated APIs)
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (isProd) {
      res.setHeader('X-Frame-Options', 'DENY');
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self' https://*.supabase.co; frame-ancestors 'none'; object-src 'none'; base-uri 'self'; form-action 'self'"
      );
    }
    if (isHttpsRequest(req)) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }

    const origin = req.headers.origin;
    const host = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    if (typeof origin === 'string' && host) {
      try {
        if (new URL(origin).host.toLowerCase() === host) {
          res.setHeader('Access-Control-Allow-Origin', origin);
          res.setHeader('Access-Control-Allow-Credentials', 'true');
          res.setHeader('Vary', 'Origin');
        }
      } catch {
        // Ignore malformed Origin headers
      }
    }

    if (req.method === 'OPTIONS') {
      res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Requested-With');
      res.status(204).end();
      return;
    }
    next();
  });

  // Safe uploaded profile photo route (path-confined, extension-validated)
  app.get('/api/uploads/:filename', (req, res) => {
    const filename = String(req.params.filename ?? '');
    if (!/^[a-f0-9-]{36}\.(jpg|png|webp|pdf)$/.test(filename)) {
      res.status(404).end();
      return;
    }
    const resolved = path.resolve(UPLOADS_DIR, filename);
    if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).end();
      return;
    }
    const ext = filename.split('.').pop();
    const mime =
      ext === 'png'
        ? 'image/png'
        : ext === 'webp'
        ? 'image/webp'
        : ext === 'pdf'
        ? 'application/pdf'
        : 'image/jpeg';
    res.setHeader('Content-Type', mime);
    if (ext === 'pdf') {
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`);
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'");
    res.setHeader('Cache-Control', 'public, max-age=86400');
    res.sendFile(resolved);
  });

  // Image & PDF upload endpoints need larger JSON caps (base64 overhead)
  const avatarJson = express.json({ limit: '3.5mb' });
  const mediaJson = express.json({ limit: '7.5mb' });
  app.use('/api/profile/avatar', avatarJson);
  app.use('/api/admin/users/:id/avatar', avatarJson);
  app.use('/api/admin/settings/logo', avatarJson);
  app.use('/api/admin/content/media', mediaJson);
  app.use('/api/admin/content/publications', mediaJson);
  app.use('/api/admin/content/gallery', mediaJson);

  // Default tight JSON cap for all other API endpoints
  app.use('/api', express.json({ limit: '256kb' }));

  // CSRF check on cookie-authenticated mutations
  app.use('/api', (req, res, next) => {
    if (!verifyCsrfHeaderOrOrigin(req)) {
      res.status(403).json({ error: 'Cross-site request blocked.' });
      return;
    }
    next();
  });

  /* ==================== HEALTH & PUBLIC BRANDING / SITE SETTINGS ==================== */

  app.get('/api/health', async (req, res) => {
    try {
      db.prepare('SELECT 1 AS ok').get();
      const rawUrl = (process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL || '').trim().replace(/\/+$/, '');
      const rawKey = (
        process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
        process.env.VITE_SUPABASE_ANON_KEY ||
        process.env.SUPABASE_PUBLISHABLE_KEY ||
        process.env.SUPABASE_ANON_KEY ||
        ''
      ).trim();
      let supabaseUrlValid = false;
      let supabaseOrigin = '';
      if (rawUrl) {
        try {
          const parsed = new URL(rawUrl);
          const isLocalHttp =
            parsed.protocol === 'http:' &&
            (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1');
          if (parsed.protocol === 'https:' || isLocalHttp) {
            supabaseUrlValid = true;
            supabaseOrigin = parsed.origin;
          }
        } catch {
          supabaseUrlValid = false;
        }
      }
      const supabaseConfigured = Boolean(supabaseUrlValid && rawKey.length >= 20);
      let supabaseStatus: { reachable: boolean; status?: number; reason?: string } | undefined;

      if (req.query.verify === 'supabase' && supabaseConfigured) {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        try {
          const pingHeaders: Record<string, string> = {
            apikey: rawKey,
            Accept: 'application/json',
          };
          if (rawKey.startsWith('eyJ')) {
            pingHeaders.Authorization = `Bearer ${rawKey}`;
          }
          const ping = await fetch(`${supabaseOrigin}/rest/v1/site_settings?select=id&limit=1`, {
            headers: pingHeaders,
            signal: controller.signal,
          });
          if (ping.ok) {
            const publicTables = [
              'site_settings',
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
            ];
            const counts: Record<string, number | string> = {};
            await Promise.all(
              publicTables.map(async (tbl) => {
                try {
                  const r = await fetch(`${supabaseOrigin}/rest/v1/${tbl}?select=*&limit=0`, {
                    method: 'HEAD',
                    headers: { ...pingHeaders, Prefer: 'count=exact' },
                    signal: controller.signal,
                  });
                  if (!r.ok) {
                    counts[tbl] = `HTTP_${r.status}`;
                    return;
                  }
                  const cr = r.headers.get('content-range') || '';
                  const m = cr.match(/\/(\d+)$/);
                  counts[tbl] = m ? Number(m[1]) : 0;
                } catch {
                  counts[tbl] = 'ERR';
                }
              })
            );
            const driftTables: string[] = [];
            const sqliteCountSql: Record<string, string> = {
              site_settings: 'SELECT COUNT(*) AS c FROM site_settings',
              work_areas: "SELECT COUNT(*) AS c FROM work_areas WHERE deleted_at IS NULL AND status = 'published'",
              faqs: "SELECT COUNT(*) AS c FROM faqs WHERE deleted_at IS NULL AND status = 'published'",
              navigation_items: 'SELECT COUNT(*) AS c FROM navigation_items WHERE is_active = 1',
              pages: "SELECT COUNT(*) AS c FROM pages WHERE deleted_at IS NULL AND status = 'published'",
              research_categories: 'SELECT COUNT(*) AS c FROM research_categories',
              research_projects: "SELECT COUNT(*) AS c FROM research_projects WHERE deleted_at IS NULL AND publish_status = 'published'",
              publication_categories: 'SELECT COUNT(*) AS c FROM publication_categories',
              publications: "SELECT COUNT(*) AS c FROM publications WHERE deleted_at IS NULL AND status = 'published'",
              programs: "SELECT COUNT(*) AS c FROM programs WHERE deleted_at IS NULL AND publish_status = 'published'",
              news_articles: "SELECT COUNT(*) AS c FROM news_articles WHERE deleted_at IS NULL AND status = 'published'",
              events: "SELECT COUNT(*) AS c FROM events WHERE deleted_at IS NULL AND publish_status = 'published'",
              gallery_items: "SELECT COUNT(*) AS c FROM gallery_items WHERE deleted_at IS NULL AND status = 'published'",
              team_members: "SELECT COUNT(*) AS c FROM team_members WHERE deleted_at IS NULL AND status = 'published'",
            };
            for (const tbl of publicTables) {
              const localCount = Number((db.prepare(sqliteCountSql[tbl]).get() as { c: number }).c);
              if (typeof counts[tbl] === 'number' && counts[tbl] !== localCount) {
                driftTables.push(`${tbl}:sqlite=${localCount},supabase=${counts[tbl]}`);
              }
            }
            supabaseStatus = {
              reachable: true,
              status: ping.status,
              ...({
                publicTables: counts,
                authoritative: 'sqlite',
                inSync: driftTables.length === 0,
                driftTables,
              } as Record<string, unknown>),
            };
          } else {
            supabaseStatus = {
              reachable: false,
              status: ping.status,
              reason: ping.status === 404 ? 'schema_missing' : 'http_error',
            };
          }
        } catch {
          supabaseStatus = { reachable: false, reason: 'network_error' };
        } finally {
          clearTimeout(timer);
        }
      }

      const superAdminCount = countAllSuperAdmins();
      const envBootstrapConfigured = Boolean(
        process.env.ADMIN_BOOTSTRAP_EMAIL?.trim() &&
          (process.env.ADMIN_BOOTSTRAP_PASSWORD ?? '').length >= 8
      );

      res.setHeader('Cache-Control', 'no-store');
      res.json({
        ok: true,
        database: 'sqlite',
        authoritativeAuth: 'sqlite',
        dataDirMode: IS_CUSTOM_DATA_DIR ? 'custom' : 'default',
        authInitialized: superAdminCount > 0,
        envBootstrapConfigured,
        emailConfigured: isEmailConfigured(),
        supabaseConfigured,
        supabaseUrlValid,
        ...(supabaseStatus ? { supabaseStatus } : {}),
      });
    } catch {
      res.status(503).json({ ok: false, error: 'Database check failed.' });
    }
  });

  // Dynamic sitemap.xml driven directly by published database records (excludes drafts & private routes)
  app.get('/sitemap.xml', (req, res) => {
    const base = buildPublicBaseUrl(String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '')).replace(/\/+$/, '');
    const escapeXml = (s: string) =>
      s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&apos;');

    const staticPaths = [
      '/',
      '/about',
      '/about/history',
      '/about/mission-vision',
      '/about/values',
      '/about/leadership',
      '/our-work',
      '/research',
      '/research/ongoing',
      '/research/completed',
      '/publications',
      '/publications/research-papers',
      '/publications/reports',
      '/publications/policy-briefs',
      '/publications/academic-articles',
      '/publications/educational-resources',
      '/programs',
      '/news',
      '/events',
      '/gallery',
      '/team',
      '/contact',
      '/search',
      '/faq',
      '/privacy-policy',
      '/terms',
    ];

    const urlSet = new Map<string, string | undefined>();
    for (const p of staticPaths) urlSet.set(p, undefined);

    const safeAdd = (rows: Array<{ slug: string; updated_at?: string }>, prefix: string) => {
      for (const r of rows) {
        if (!r.slug) continue;
        const lastmod = r.updated_at ? String(r.updated_at).slice(0, 10) : undefined;
        urlSet.set(`${prefix}/${encodeURIComponent(r.slug)}`, lastmod);
      }
    };

    safeAdd(db.prepare("SELECT slug, updated_at FROM work_areas WHERE deleted_at IS NULL AND status = 'published' ORDER BY display_order ASC").all() as Array<{ slug: string; updated_at?: string }>, '/our-work');
    safeAdd(db.prepare("SELECT slug, updated_at FROM research_projects WHERE deleted_at IS NULL AND publish_status = 'published' ORDER BY updated_at DESC").all() as Array<{ slug: string; updated_at?: string }>, '/research');
    safeAdd(db.prepare("SELECT slug, updated_at FROM publications WHERE deleted_at IS NULL AND status = 'published' ORDER BY updated_at DESC").all() as Array<{ slug: string; updated_at?: string }>, '/publications');
    safeAdd(db.prepare("SELECT slug, updated_at FROM programs WHERE deleted_at IS NULL AND publish_status = 'published' ORDER BY updated_at DESC").all() as Array<{ slug: string; updated_at?: string }>, '/programs');
    safeAdd(db.prepare("SELECT slug, updated_at FROM news_articles WHERE deleted_at IS NULL AND status = 'published' ORDER BY updated_at DESC").all() as Array<{ slug: string; updated_at?: string }>, '/news');
    safeAdd(db.prepare("SELECT slug, updated_at FROM events WHERE deleted_at IS NULL AND publish_status = 'published' ORDER BY updated_at DESC").all() as Array<{ slug: string; updated_at?: string }>, '/events');
    safeAdd(db.prepare("SELECT slug, updated_at FROM team_members WHERE deleted_at IS NULL AND status = 'published' ORDER BY display_order ASC").all() as Array<{ slug: string; updated_at?: string }>, '/team');

    const entries = Array.from(urlSet.entries()).map(([p, lastmod]) =>
      lastmod
        ? `  <url><loc>${escapeXml(`${base}${p}`)}</loc><lastmod>${escapeXml(lastmod)}</lastmod></url>`
        : `  <url><loc>${escapeXml(`${base}${p}`)}</loc></url>`
    );

    const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`;
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
    res.send(xml);
  });

  app.get('/api/settings', (req, res) => {
    const row = getSiteSettingsRow();
    const etag = `W/"settings-${row.updated_at}"`;
    res.setHeader('ETag', etag);
    res.setHeader('Cache-Control', 'public, max-age=0, must-revalidate');
    if (req.headers['if-none-match'] === etag) {
      res.status(304).end();
      return;
    }
    res.json({ siteSettings: formatSiteSettingsResponse(row) });
  });

  /* ==================== PUBLIC AUTH ENDPOINTS ==================== */

  app.get('/api/auth/setup-status', (_req, res) => {
    const hasEnvBootstrap = Boolean(
      process.env.ADMIN_BOOTSTRAP_EMAIL && process.env.ADMIN_BOOTSTRAP_PASSWORD
    );
    res.json({
      needsAdminSetup: countAllSuperAdmins() === 0 && !hasEnvBootstrap,
    });
  });

  app.post('/api/auth/setup-super-admin', (req, res) => {
    if (process.env.ADMIN_BOOTSTRAP_EMAIL && process.env.ADMIN_BOOTSTRAP_PASSWORD) {
      res.status(409).json({
        error: 'Super Administrator bootstrap is managed by server environment configuration.',
      });
      return;
    }
    const ip = getClientIp(req);
    if (!checkRateLimit('setup', ip, 10, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many requests. Please try again later.' });
      return;
    }
    const parsed = setupAdminSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }

    const { fullName, email, password } = parsed.data;
    const { hash, salt } = hashPassword(password);
    const now = new Date().toISOString();
    const id = generateId('usr');
    const username = ensureUniqueUsername(sanitizeUsernameBase(email.split('@')[0] || 'admin'));

    try {
      db.exec('BEGIN IMMEDIATE');
      if (countAllSuperAdmins() > 0) {
        db.exec('ROLLBACK');
        res.status(409).json({ error: 'A Super Administrator account has already been initialized.' });
        return;
      }
      const existingEmail = db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(email);
      if (existingEmail) {
        db.exec('ROLLBACK');
        res.status(409).json({ error: 'An account with this email already exists.' });
        return;
      }

      db.prepare(`
        INSERT INTO users (id, email, username, password_hash, password_salt, role_slug, status, email_verified, created_at, updated_at, last_login_at)
        VALUES (?, ?, ?, ?, ?, 'super_admin', 'active', 1, ?, ?, ?)
      `).run(id, email, username, hash, salt, now, now, now);

      db.prepare(`
        INSERT INTO profiles (user_id, full_name, position, updated_at)
        VALUES (?, ?, 'Super Administrator', ?)
      `).run(id, fullName, now);

      writeAuditLog({
        actorUserId: id,
        actorName: fullName,
        actorRole: 'super_admin',
        action: 'setup_super_admin',
        entityType: 'user',
        entityId: id,
        summary: `Initial Super Administrator claimed (${maskEmail(email)}).`,
        ipAddress: ip,
      });

      db.exec('COMMIT');
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // Ignore rollback failure if transaction closed
      }
      res.status(500).json({ error: 'Unable to initialize Super Administrator account.' });
      return;
    }

    const { token } = createSession(req, res, id);
    const userRow = getUserWithProfileById(id)!;
    res.status(201).json({ user: formatUserResponse(userRow), token });
  });

  // Public self-registration is disabled; accounts must be provisioned by authorised administrators
  app.post('/api/auth/register', (req, res) => {
    const ip = getClientIp(req);
    writeAuditLog({
      actorUserId: null,
      actorName: 'Public Visitor',
      actorRole: 'anonymous',
      action: 'access_denied',
      entityType: 'auth',
      summary: 'Blocked disabled public registration attempt on /api/auth/register.',
      ipAddress: ip,
    });
    res.status(403).json({
      error: 'Public self-registration is disabled. Accounts are provisioned by authorised institutional administrators.',
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit('login', ip, 20, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many sign-in attempts from this network. Please wait before trying again.' });
      return;
    }

    const parsed = loginSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }

    const { email, password, portal } = parsed.data;
    const found = db
      .prepare(`
        SELECT u.id, u.email, u.password_hash, u.password_salt, u.role_slug, u.status,
               u.failed_login_attempts, u.locked_until, r.is_admin_tier,
               COALESCE(p.full_name, u.username, u.email) AS full_name
        FROM users u
        JOIN roles r ON r.slug = u.role_slug
        LEFT JOIN profiles p ON p.user_id = u.id
        WHERE LOWER(u.email) = ?
      `)
      .get(email) as
      | {
          id: string;
          email: string;
          password_hash: string;
          password_salt: string;
          role_slug: RoleSlug;
          status: AccountStatus;
          failed_login_attempts: number;
          locked_until: string | null;
          is_admin_tier: number;
          full_name: string;
        }
      | undefined;

    if (!found) {
      equalizeLoginTiming(password);
      res.status(401).json({ error: 'Invalid email address or password.' });
      return;
    }

    if (found.locked_until && new Date(found.locked_until).getTime() > Date.now()) {
      equalizeLoginTiming(password);
      res.status(401).json({ error: 'Invalid email address or password.' });
      return;
    }

    const valid = verifyPassword(password, found.password_salt, found.password_hash);
    if (!valid) {
      const nextAttempts = found.failed_login_attempts + 1;
      const shouldLock = nextAttempts >= MAX_FAILED_LOGINS;
      const lockUntil = shouldLock ? new Date(Date.now() + LOCKOUT_MS).toISOString() : null;
      db.prepare(`
        UPDATE users
        SET failed_login_attempts = ?, locked_until = ?, updated_at = ?
        WHERE id = ?
      `).run(shouldLock ? 0 : nextAttempts, lockUntil, new Date().toISOString(), found.id);

      writeAuditLog({
        actorUserId: found.id,
        actorName: found.full_name,
        actorRole: found.role_slug,
        action: shouldLock ? 'account_locked' : 'login_failed',
        entityType: shouldLock ? 'user' : 'auth',
        entityId: found.id,
        summary: shouldLock
          ? `Account locked for 15 minutes after ${MAX_FAILED_LOGINS} failed sign-in attempts.`
          : `Failed sign-in attempt (${nextAttempts}/${MAX_FAILED_LOGINS}) via ${portal === 'admin' ? 'Admin Portal' : 'Member Portal'}.`,
        ipAddress: ip,
      });
      res.status(401).json({ error: 'Invalid email address or password.' });
      return;
    }

    if (found.status !== 'active') {
      res.status(403).json({
        error: 'This account is currently unable to sign in. Please contact the institute administrator.',
      });
      return;
    }

    // Strict portal separation: ordinary users cannot sign in via Admin Portal
    if (portal === 'admin' && found.is_admin_tier !== 1) {
      writeAuditLog({
        actorUserId: found.id,
        actorName: found.full_name,
        actorRole: found.role_slug,
        action: 'access_denied',
        entityType: 'admin_login',
        entityId: found.id,
        summary: 'Ordinary user account denied sign-in on Admin Portal.',
        ipAddress: ip,
      });
      res.status(403).json({
        error: '403 Forbidden: This account does not have administrative access. Please use the Member Login page.',
      });
      return;
    }

    const now = new Date().toISOString();
    db.prepare(`
      UPDATE users
      SET failed_login_attempts = 0, locked_until = NULL, last_login_at = ?, updated_at = ?
      WHERE id = ?
    `).run(now, now, found.id);

    const { token } = createSession(req, res, found.id);
    const userRow = getUserWithProfileById(found.id)!;

    writeAuditLog({
      actorUserId: found.id,
      actorName: found.full_name,
      actorRole: found.role_slug,
      action: 'login',
      entityType: 'auth',
      entityId: found.id,
      summary: `Signed in via ${portal === 'admin' ? 'Admin Portal' : 'Member Portal'}.`,
      ipAddress: ip,
    });

    res.json({ user: formatUserResponse(userRow), token });
  });

  app.post('/api/auth/logout', (req, res) => {
    const token = extractSessionToken(req);
    const resolved = resolveAuthenticatedUser(req);
    if (token) {
      db.prepare('UPDATE sessions SET revoked_at = ? WHERE token_hash = ?').run(
        new Date().toISOString(),
        hashToken(token)
      );
    }
    if (resolved) {
      writeAuditLog({
        actorUserId: resolved.user.id,
        actorName: resolved.user.fullName,
        actorRole: resolved.user.role,
        action: 'logout',
        entityType: 'auth',
        entityId: resolved.user.id,
        summary: 'Signed out and revoked session.',
        ipAddress: getClientIp(req),
      });
    }
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.get('/api/auth/me', (req, res) => {
    const resolved = resolveAuthenticatedUser(req);
    if (!resolved) {
      res.status(401).json({ error: 'Not authenticated.' });
      return;
    }
    res.json({ user: resolved.user, sessionId: resolved.sessionId });
  });

  app.get('/api/auth/session', (req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const resolved = resolveAuthenticatedUser(req);
    if (!resolved) {
      res.json({ authenticated: false, user: null, sessionId: null });
      return;
    }
    res.json({ authenticated: true, user: resolved.user, sessionId: resolved.sessionId });
  });

  app.post('/api/auth/forgot-password', async (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit('forgot', ip, 8, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many requests. Please wait before trying again.' });
      return;
    }
    const parsed = forgotPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }

    const found = db
      .prepare(
        `SELECT u.id, u.email, u.role_slug, COALESCE(p.full_name, u.username, u.email) AS full_name
         FROM users u
         LEFT JOIN profiles p ON p.user_id = u.id
         WHERE LOWER(u.email) = ? AND u.status = 'active'`
      )
      .get(parsed.data.email) as { id: string; email: string; role_slug: string; full_name: string } | undefined;

    if (found) {
      const resetToken = generateOpaqueToken(24);
      const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS).toISOString();
      db.prepare(
        'UPDATE users SET reset_token_hash = ?, reset_token_expires_at = ?, updated_at = ? WHERE id = ?'
      ).run(hashToken(resetToken), expiresAt, new Date().toISOString(), found.id);

      const baseUrl = buildPublicBaseUrl(String(req.headers['x-forwarded-host'] ?? req.headers.host ?? ''));
      const resetUrl = `${baseUrl}/reset-password?token=${encodeURIComponent(resetToken)}`;
      const expiresMinutes = Math.max(1, Math.round(RESET_TOKEN_TTL_MS / 60000));
      const mailResult = await sendPasswordResetEmail({
        to: found.email,
        fullName: found.full_name,
        resetUrl,
        expiresMinutes,
      });

      writeAuditLog({
        actorUserId: found.id,
        actorName: found.full_name,
        actorRole: found.role_slug,
        action: 'password_reset_requested',
        entityType: 'auth',
        entityId: found.id,
        summary: mailResult.delivered
          ? `Password reset email dispatched via ${mailResult.provider}${mailResult.messageId ? ` (id: ${mailResult.messageId})` : ''}.`
          : `Password reset token generated (email delivery: ${mailResult.reason ?? 'unavailable'}).`,
        ipAddress: ip,
      });
    } else {
      // Equalize timing slightly when account does not exist
      equalizeLoginTiming('dummy-reset-timing-pad');
    }

    // Generic response prevents account enumeration regardless of account existence or email status
    res.json({
      ok: true,
      emailConfigured: isEmailConfigured(),
      message: isEmailConfigured()
        ? 'If an active account matches that email, a one-time password reset link has been sent.'
        : 'If an active account matches that email, a password reset token has been prepared. Configure RESEND_API_KEY on the server to enable automatic email delivery, or ask a Super Administrator to issue a one-time reset link.',
    });
  });

  app.post('/api/auth/reset-password', (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit('reset', ip, 10, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many reset attempts. Please try again later.' });
      return;
    }
    const parsed = resetPasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }

    const tokenHash = hashToken(parsed.data.token);
    const found = db
      .prepare(
        `SELECT u.id, u.role_slug, u.status, u.reset_token_expires_at,
                COALESCE(p.full_name, u.username, u.email) AS full_name
         FROM users u
         LEFT JOIN profiles p ON p.user_id = u.id
         WHERE u.reset_token_hash = ?`
      )
      .get(tokenHash) as
      | {
          id: string;
          role_slug: string;
          status: string;
          reset_token_expires_at: string | null;
          full_name: string;
        }
      | undefined;

    if (
      !found ||
      found.status !== 'active' ||
      !found.reset_token_expires_at ||
      new Date(found.reset_token_expires_at).getTime() <= Date.now()
    ) {
      res.status(400).json({ error: 'This password reset link is invalid or has expired.' });
      return;
    }

    const { hash, salt } = hashPassword(parsed.data.newPassword);
    const now = new Date().toISOString();
    db.exec('BEGIN');
    try {
      const upd = db
        .prepare(`
          UPDATE users
          SET password_hash = ?, password_salt = ?, reset_token_hash = NULL, reset_token_expires_at = NULL,
              failed_login_attempts = 0, locked_until = NULL, updated_at = ?
          WHERE id = ? AND reset_token_hash = ? AND status = 'active'
        `)
        .run(hash, salt, now, found.id, tokenHash);
      if (upd.changes !== 1) {
        db.exec('ROLLBACK');
        res.status(400).json({ error: 'This password reset link is invalid or has expired.' });
        return;
      }
      // Revoke all existing sessions after password reset
      db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(
        now,
        found.id
      );
      writeAuditLog({
        actorUserId: found.id,
        actorName: found.full_name,
        actorRole: found.role_slug,
        action: 'password_reset_completed',
        entityType: 'auth',
        entityId: found.id,
        summary: 'Password reset completed; previous sessions revoked.',
        ipAddress: ip,
      });
      db.exec('COMMIT');
    } catch (err) {
      try {
        db.exec('ROLLBACK');
      } catch {
        // Ignore rollback failure if transaction closed
      }
      console.error('[auth] password_reset_db_error', {
        errorType: err instanceof Error ? err.name : 'unknown',
      });
      res.status(500).json({ error: 'Failed to reset password.' });
      return;
    }

    res.json({ ok: true, message: 'Password updated successfully. You may now sign in.' });
  });

  app.post('/api/auth/verify-email', (req, res) => {
    const ip = getClientIp(req);
    if (!checkRateLimit('verify_email', ip, 15, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many verification attempts. Please wait before trying again.' });
      return;
    }
    const parsed = verifyTokenSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid verification token.' });
      return;
    }
    const tokenHash = hashToken(parsed.data.token);
    const found = db
      .prepare(`
        SELECT u.id, u.pending_email, u.status, u.email_verify_expires_at, u.role_slug,
               COALESCE(p.full_name, u.username, u.email) AS full_name
        FROM users u
        LEFT JOIN profiles p ON p.user_id = u.id
        WHERE u.email_verify_token_hash = ?
      `)
      .get(tokenHash) as
      | {
          id: string;
          pending_email: string | null;
          status: string;
          email_verify_expires_at: string | null;
          role_slug: string;
          full_name: string;
        }
      | undefined;

    if (
      !found ||
      found.status !== 'active' ||
      !found.email_verify_expires_at ||
      new Date(found.email_verify_expires_at).getTime() <= Date.now()
    ) {
      res.status(400).json({ error: 'Verification link is invalid or has expired.' });
      return;
    }

    const now = new Date().toISOString();
    db.exec('BEGIN');
    try {
      if (found.pending_email) {
        const taken = db
          .prepare('SELECT id FROM users WHERE LOWER(email) = ? AND id != ?')
          .get(found.pending_email.toLowerCase(), found.id);
        if (taken) {
          db.exec('ROLLBACK');
          res.status(409).json({ error: 'That email address is already registered to another account.' });
          return;
        }
        const upd = db
          .prepare(`
            UPDATE users
            SET email = ?, pending_email = NULL, email_verified = 1,
                email_verify_token_hash = NULL, email_verify_expires_at = NULL, updated_at = ?
            WHERE id = ? AND email_verify_token_hash = ? AND status = 'active'
          `)
          .run(found.pending_email, now, found.id, tokenHash);
        if (upd.changes !== 1) {
          db.exec('ROLLBACK');
          res.status(400).json({ error: 'Verification link is invalid or has expired.' });
          return;
        }
      } else {
        const upd = db
          .prepare(`
            UPDATE users
            SET email_verified = 1, email_verify_token_hash = NULL, email_verify_expires_at = NULL, updated_at = ?
            WHERE id = ? AND email_verify_token_hash = ? AND status = 'active'
          `)
          .run(now, found.id, tokenHash);
        if (upd.changes !== 1) {
          db.exec('ROLLBACK');
          res.status(400).json({ error: 'Verification link is invalid or has expired.' });
          return;
        }
      }

      writeAuditLog({
        actorUserId: found.id,
        actorName: found.full_name,
        actorRole: found.role_slug,
        action: 'email_verified',
        entityType: 'user',
        entityId: found.id,
        summary: 'Verified email address.',
        ipAddress: ip,
      });
      db.exec('COMMIT');
    } catch {
      db.exec('ROLLBACK');
      res.status(500).json({ error: 'Failed to verify email address.' });
      return;
    }
    res.json({ ok: true, message: 'Email address verified successfully.' });
  });

  /* ==================== AUTHENTICATED USER PROFILE ENDPOINTS ==================== */

  app.get('/api/profile', requireAuth, (req: AuthenticatedRequest, res) => {
    const fresh = getUserWithProfileById(req.authUser!.id);
    if (!fresh) {
      res.status(404).json({ error: 'Profile not found.' });
      return;
    }
    res.json({ user: formatUserResponse(fresh) });
  });

  app.patch('/api/profile', requireAuth, async (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }

    const { fullName, username, phone, country, city, organization, position, bio, email } = parsed.data;

    // Enforce unique username excluding self
    const usernameTaken = db
      .prepare('SELECT id FROM users WHERE username = ? AND id != ?')
      .get(username, userId);
    if (usernameTaken) {
      res.status(409).json({ error: 'That username is already in use by another account.' });
      return;
    }

    const currentRow = getUserWithProfileById(userId)!;
    const now = new Date().toISOString();
    let pendingEmailNotice = '';
    let stagedVerify: { to: string; token: string } | null = null;

    db.exec('BEGIN');
    try {
      // Strictly updates only permitted user profile fields (never role, status, or id)
      db.prepare('UPDATE users SET username = ?, updated_at = ? WHERE id = ?').run(
        username,
        now,
        userId
      );

      db.prepare(`
        UPDATE profiles
        SET full_name = ?, phone = ?, country = ?, city = ?, organization = ?, position = ?, bio = ?, updated_at = ?
        WHERE user_id = ?
      `).run(fullName, phone, country, city, organization, position, bio, now, userId);

      // Email changes require verification and are staged in pending_email
      if (email && email !== currentRow.email) {
        const emailTaken = db
          .prepare('SELECT id FROM users WHERE LOWER(email) = ? AND id != ?')
          .get(email, userId);
        if (emailTaken) {
          db.exec('ROLLBACK');
          res.status(409).json({ error: 'That email address is already registered to another account.' });
          return;
        }
        const verifyToken = generateOpaqueToken(24);
        const verifyExpires = new Date(Date.now() + VERIFY_TOKEN_TTL_MS).toISOString();
        db.prepare(`
          UPDATE users
          SET pending_email = ?, email_verify_token_hash = ?, email_verify_expires_at = ?, updated_at = ?
          WHERE id = ?
        `).run(email, hashToken(verifyToken), verifyExpires, now, userId);
        stagedVerify = { to: email, token: verifyToken };
        pendingEmailNotice =
          ' Your new email address is staged pending verification and will take effect once verified.';
      }

      writeAuditLog({
        actorUserId: userId,
        actorName: fullName,
        actorRole: currentRow.role_slug,
        action: 'profile_updated',
        entityType: 'profile',
        entityId: userId,
        summary: 'User updated own profile information.',
        ipAddress: getClientIp(req),
      });

      db.exec('COMMIT');
    } catch {
      db.exec('ROLLBACK');
      res.status(500).json({ error: 'Failed to save profile changes.' });
      return;
    }

    if (stagedVerify) {
      const baseUrl = buildPublicBaseUrl(String(req.headers['x-forwarded-host'] ?? req.headers.host ?? ''));
      const verifyUrl = `${baseUrl}/verify-email?token=${encodeURIComponent(stagedVerify.token)}`;
      const expiresHours = Math.max(1, Math.round(VERIFY_TOKEN_TTL_MS / 3600000));
      const mailResult = await sendEmailVerificationEmail({
        to: stagedVerify.to,
        fullName,
        verifyUrl,
        expiresHours,
      });
      pendingEmailNotice = mailResult.delivered
        ? ' A verification link has been sent from no-reply@xaladhalay.so to your new email address.'
        : ' Your new email address is staged pending verification.';
      writeAuditLog({
        actorUserId: userId,
        actorName: fullName,
        actorRole: currentRow.role_slug,
        action: 'email_verification_requested',
        entityType: 'auth',
        entityId: userId,
        summary: mailResult.delivered
          ? `Email change verification sent via ${mailResult.provider}${mailResult.messageId ? ` (id: ${mailResult.messageId})` : ''}.`
          : `Email change verification staged (email delivery: ${mailResult.reason ?? 'unavailable'}).`,
        ipAddress: getClientIp(req),
      });
    }

    const updated = getUserWithProfileById(userId)!;
    res.json({
      user: formatUserResponse(updated),
      message: `Profile updated successfully.${pendingEmailNotice}`,
    });
  });

  app.post('/api/profile/avatar', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    if (!checkRateLimit('avatar_upload', `${userId}:${getClientIp(req)}`, 20, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many upload attempts. Please wait before trying again.' });
      return;
    }
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const decoded = validateAndDecodeAvatar(dataUrl);
    if (!decoded.ok) {
      res.status(400).json({ error: decoded.error });
      return;
    }

    const existing = getUserWithProfileById(userId);
    const newUrl = saveAvatarBuffer(decoded.data.buffer, decoded.data.ext);
    const now = new Date().toISOString();

    db.prepare('UPDATE profiles SET avatar_url = ?, updated_at = ? WHERE user_id = ?').run(
      newUrl,
      now,
      userId
    );
    removeAvatarFileIfLocal(existing?.avatar_url);

    writeAuditLog({
      actorUserId: userId,
      actorName: req.authUser!.fullName,
      actorRole: req.authUser!.role,
      action: 'avatar_updated',
      entityType: 'profile',
      entityId: userId,
      summary: 'Updated profile photograph.',
      ipAddress: getClientIp(req),
    });

    const updated = getUserWithProfileById(userId)!;
    res.json({ user: formatUserResponse(updated), message: 'Profile photograph updated.' });
  });

  app.delete('/api/profile/avatar', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const existing = getUserWithProfileById(userId);
    const now = new Date().toISOString();
    db.prepare('UPDATE profiles SET avatar_url = NULL, updated_at = ? WHERE user_id = ?').run(
      now,
      userId
    );
    removeAvatarFileIfLocal(existing?.avatar_url);

    const updated = getUserWithProfileById(userId)!;
    res.json({ user: formatUserResponse(updated), message: 'Profile photograph removed.' });
  });

  app.post('/api/profile/change-password', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    if (!checkRateLimit('change_password', `${userId}:${getClientIp(req)}`, 10, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many password change attempts. Please try again later.' });
      return;
    }
    const parsed = changePasswordSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }

    const creds = db
      .prepare('SELECT password_hash, password_salt FROM users WHERE id = ?')
      .get(userId) as { password_hash: string; password_salt: string } | undefined;

    if (!creds || !verifyPassword(parsed.data.currentPassword, creds.password_salt, creds.password_hash)) {
      res.status(400).json({ error: 'Current password is incorrect.' });
      return;
    }
    if (parsed.data.currentPassword === parsed.data.newPassword) {
      res.status(400).json({ error: 'New password must be different from your current password.' });
      return;
    }

    const { hash, salt } = hashPassword(parsed.data.newPassword);
    const now = new Date().toISOString();
    db.exec('BEGIN');
    try {
      db.prepare('UPDATE users SET password_hash = ?, password_salt = ?, updated_at = ? WHERE id = ?').run(
        hash,
        salt,
        now,
        userId
      );
      // Revoke all other sessions on password change and rotate current session
      db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(
        now,
        userId
      );
      writeAuditLog({
        actorUserId: userId,
        actorName: req.authUser!.fullName,
        actorRole: req.authUser!.role,
        action: 'password_changed',
        entityType: 'auth',
        entityId: userId,
        summary: 'User changed password; prior sessions revoked.',
        ipAddress: getClientIp(req),
      });
      db.exec('COMMIT');
    } catch {
      db.exec('ROLLBACK');
      res.status(500).json({ error: 'Failed to update password.' });
      return;
    }

    const { token, sessionId } = createSession(req, res, userId);
    res.json({
      ok: true,
      token,
      sessionId,
      message: 'Password changed successfully. Other active sessions have been signed out.',
    });
  });

  app.get('/api/profile/activity', requireAuth, (req: AuthenticatedRequest, res) => {
    const userId = req.authUser!.id;
    const logs = db
      .prepare(`
        SELECT id, timestamp, action, entity_type, summary, ip_address
        FROM audit_logs
        WHERE actor_user_id = ? OR (entity_type IN ('user', 'profile') AND entity_id = ?)
        ORDER BY timestamp DESC
        LIMIT 30
      `)
      .all(userId, userId);

    const sessions = db
      .prepare(`
        SELECT id, ip_address, user_agent, created_at, expires_at
        FROM sessions
        WHERE user_id = ? AND revoked_at IS NULL AND expires_at > ?
        ORDER BY created_at DESC
      `)
      .all(userId, new Date().toISOString()) as Array<{
      id: string;
      ip_address: string;
      user_agent: string;
      created_at: string;
      expires_at: string;
    }>;

    res.json({
      activity: logs,
      sessions: sessions.map((s) => ({
        id: s.id,
        ipAddress: s.ip_address,
        userAgent: s.user_agent,
        createdAt: s.created_at,
        expiresAt: s.expires_at,
        isCurrent: s.id === req.authSessionId,
      })),
    });
  });

  app.delete('/api/profile/sessions/:id', requireAuth, (req: AuthenticatedRequest, res) => {
    const sessionId = String(req.params.id ?? '');
    const owned = db
      .prepare('SELECT id FROM sessions WHERE id = ? AND user_id = ?')
      .get(sessionId, req.authUser!.id);
    if (!owned) {
      res.status(404).json({ error: 'Session not found.' });
      return;
    }
    db.prepare('UPDATE sessions SET revoked_at = ? WHERE id = ?').run(
      new Date().toISOString(),
      sessionId
    );
    res.json({ ok: true });
  });

  app.post('/api/profile/request-email-verification', requireAuth, async (req: AuthenticatedRequest, res) => {
    const authUser = req.authUser!;
    const userId = authUser.id;
    if (!checkRateLimit('req_verify_email', `${userId}:${getClientIp(req)}`, 6, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many verification requests. Please wait before trying again.' });
      return;
    }
    const token = generateOpaqueToken(24);
    const expiresAt = new Date(Date.now() + VERIFY_TOKEN_TTL_MS).toISOString();
    const row = db
      .prepare('SELECT email, pending_email FROM users WHERE id = ?')
      .get(userId) as { email: string; pending_email: string | null } | undefined;
    if (!row) {
      res.status(404).json({ error: 'Account not found.' });
      return;
    }
    db.prepare(
      'UPDATE users SET email_verify_token_hash = ?, email_verify_expires_at = ?, updated_at = ? WHERE id = ?'
    ).run(hashToken(token), expiresAt, new Date().toISOString(), userId);

    const baseUrl = buildPublicBaseUrl(String(req.headers['x-forwarded-host'] ?? req.headers.host ?? ''));
    const verifyUrl = `${baseUrl}/verify-email?token=${encodeURIComponent(token)}`;
    const expiresHours = Math.max(1, Math.round(VERIFY_TOKEN_TTL_MS / 3600000));
    const mailResult = await sendEmailVerificationEmail({
      to: row.pending_email || row.email,
      fullName: authUser.fullName,
      verifyUrl,
      expiresHours,
    });

    writeAuditLog({
      actorUserId: userId,
      actorName: authUser.fullName,
      actorRole: authUser.role,
      action: 'email_verification_requested',
      entityType: 'auth',
      entityId: userId,
      summary: mailResult.delivered
        ? `Email verification sent via ${mailResult.provider}${mailResult.messageId ? ` (id: ${mailResult.messageId})` : ''}.`
        : `Email verification token prepared (email delivery: ${mailResult.reason ?? 'unavailable'}).`,
      ipAddress: getClientIp(req),
    });

    res.json({
      ok: true,
      delivered: mailResult.delivered,
      message: mailResult.delivered
        ? 'A verification link has been sent to your email address from no-reply@xaladhalay.so.'
        : 'Verification token prepared, but email delivery is currently unavailable. Please try again later.',
    });
  });

  /* ==================== ADMIN-ONLY API ENDPOINTS ==================== */

  app.use('/api/admin', requireAdminTier);

  app.get('/api/admin/dashboard', (_req, res) => {
    const agg = db
      .prepare(`
        SELECT
          COUNT(*) AS total_users,
          SUM(CASE WHEN u.status = 'active' THEN 1 ELSE 0 END) AS active_users,
          SUM(CASE WHEN u.status = 'suspended' THEN 1 ELSE 0 END) AS suspended_users,
          SUM(CASE WHEN u.status = 'deactivated' THEN 1 ELSE 0 END) AS deactivated_users,
          SUM(CASE WHEN r.is_admin_tier = 1 THEN 1 ELSE 0 END) AS admin_accounts
        FROM users u
        JOIN roles r ON r.slug = u.role_slug
      `)
      .get() as {
      total_users: number;
      active_users: number | null;
      suspended_users: number | null;
      deactivated_users: number | null;
      admin_accounts: number | null;
    };

    const totalUsers = agg.total_users ?? 0;
    const adminAccounts = agg.admin_accounts ?? 0;
    const activeSessions = (
      db
        .prepare('SELECT COUNT(*) AS cnt FROM sessions WHERE revoked_at IS NULL AND expires_at > ?')
        .get(new Date().toISOString()) as { cnt: number }
    ).cnt;
    const recentLogs = db
      .prepare(
        `SELECT id, timestamp, actor_name, actor_role, action, entity_type, summary FROM audit_logs ORDER BY timestamp DESC LIMIT 8`
      )
      .all();

    res.json({
      stats: {
        totalUsers,
        activeUsers: agg.active_users ?? 0,
        suspendedUsers: agg.suspended_users ?? 0,
        deactivatedUsers: agg.deactivated_users ?? 0,
        adminAccounts,
        memberAccounts: totalUsers - adminAccounts,
        activeSessions,
      },
      recentLogs,
    });
  });

  function queryDirectory(req: Request) {
    const search = String(req.query.search ?? '').trim().toLowerCase();
    const roleFilter = String(req.query.role ?? '').trim();
    const statusFilter = String(req.query.status ?? '').trim();
    const rawPage = Number(req.query.page);
    const rawPageSize = Number(req.query.pageSize);
    const page = Number.isFinite(rawPage) ? Math.min(10000, Math.max(1, Math.floor(rawPage))) : 1;
    const pageSize = Number.isFinite(rawPageSize) ? Math.min(50, Math.max(1, Math.floor(rawPageSize))) : 10;
    const offset = (page - 1) * pageSize;

    const where: string[] = [];
    const params: Array<string | number> = [];

    if (search) {
      where.push(
        '(LOWER(p.full_name) LIKE ? OR LOWER(u.email) LIKE ? OR LOWER(u.username) LIKE ? OR LOWER(p.organization) LIKE ?)'
      );
      const pattern = `%${search}%`;
      params.push(pattern, pattern, pattern, pattern);
    }
    if (roleFilter && ['super_admin', 'admin', 'editor', 'contributor', 'user'].includes(roleFilter)) {
      where.push('u.role_slug = ?');
      params.push(roleFilter);
    }
    if (statusFilter && ['active', 'suspended', 'deactivated'].includes(statusFilter)) {
      where.push('u.status = ?');
      params.push(statusFilter);
    }

    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const total = (
      db
        .prepare(`SELECT COUNT(*) AS cnt FROM users u JOIN profiles p ON p.user_id = u.id ${whereSql}`)
        .get(...params) as { cnt: number }
    ).cnt;

    const rows = db
      .prepare(`
        SELECT
          u.id, u.email, u.username, u.role_slug, r.name AS role_name, r.is_admin_tier,
          u.status, u.email_verified, u.pending_email, u.created_at, u.updated_at, u.last_login_at,
          p.full_name, p.phone, p.country, p.city, p.organization, p.position, p.bio,
          p.avatar_url, p.updated_at AS profile_updated_at
        FROM users u
        JOIN roles r ON r.slug = u.role_slug
        JOIN profiles p ON p.user_id = u.id
        ${whereSql}
        ORDER BY u.created_at DESC
        LIMIT ? OFFSET ?
      `)
      .all(...params, pageSize, offset) as unknown as UserWithProfileRow[];

    const permsMap = getAllRolePermissionsMap();

    return {
      items: rows.map((row) => formatUserResponse(row, permsMap.get(row.role_slug) ?? [])),
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    };
  }

  app.get('/api/admin/users', requirePermission('manage_users'), (req, res) => {
    res.json(queryDirectory(req));
  });

  app.get('/api/admin/profiles', requirePermission('manage_profiles'), (req, res) => {
    res.json(queryDirectory(req));
  });

  app.get('/api/admin/users/:id', requirePermission('manage_users'), (req, res) => {
    const row = getUserWithProfileById(String(req.params.id ?? ''));
    if (!row) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }
    const activity = db
      .prepare(`
        SELECT id, timestamp, actor_name, action, entity_type, summary, ip_address
        FROM audit_logs
        WHERE actor_user_id = ? OR (entity_type IN ('user', 'profile') AND entity_id = ?)
        ORDER BY timestamp DESC
        LIMIT 25
      `)
      .all(row.id, row.id);
    res.json({ user: formatUserResponse(row), activity });
  });

  app.post('/api/admin/users', requirePermission('manage_users'), (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const parsed = adminCreateUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }

    const {
      fullName,
      email,
      password,
      role,
      position = '',
      organization = '',
      phone = '',
      country = '',
      city = '',
    } = parsed.data;

    // Only Super Admin may create admin or super_admin accounts
    if ((role === 'super_admin' || role === 'admin') && actor.role !== 'super_admin') {
      res.status(403).json({
        error: '403 Forbidden: Only Super Administrators can create Administrator or Super Administrator accounts.',
      });
      return;
    }

    if (db.prepare('SELECT id FROM users WHERE LOWER(email) = ?').get(email)) {
      res.status(409).json({ error: 'An account with this email address already exists.' });
      return;
    }

    let username = parsed.data.username;
    if (username) {
      if (db.prepare('SELECT id FROM users WHERE username = ?').get(username)) {
        res.status(409).json({ error: 'That username is already taken.' });
        return;
      }
    } else {
      username = ensureUniqueUsername(sanitizeUsernameBase(email.split('@')[0] || fullName));
    }

    const { hash, salt } = hashPassword(password);
    const now = new Date().toISOString();
    const id = generateId('usr');

    db.exec('BEGIN');
    try {
      db.prepare(`
        INSERT INTO users (id, email, username, password_hash, password_salt, role_slug, status, email_verified, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 'active', 1, ?, ?)
      `).run(id, email, username, hash, salt, role, now, now);

      db.prepare(`
        INSERT INTO profiles (user_id, full_name, phone, country, city, organization, position, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `).run(id, fullName, phone, country, city, organization, position, now);

      writeAuditLog({
        actorUserId: actor.id,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: 'create',
        entityType: 'user',
        entityId: id,
        summary: `Created ${role.replace(/_/g, ' ')} account for ${fullName} (${maskEmail(email)}).`,
        ipAddress: getClientIp(req),
      });
      db.exec('COMMIT');
    } catch {
      db.exec('ROLLBACK');
      res.status(500).json({ error: 'Failed to create user account.' });
      return;
    }

    const created = getUserWithProfileById(id)!;
    res.status(201).json({ user: formatUserResponse(created) });
  });

  app.patch('/api/admin/users/:id', requirePermission('manage_profiles'), (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const targetId = String(req.params.id ?? '');
    const target = getUserWithProfileById(targetId);
    if (!target) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }

    // Non-Super Admins cannot modify Super Admin records
    if (target.role_slug === 'super_admin' && actor.role !== 'super_admin') {
      res.status(403).json({
        error: '403 Forbidden: Only a Super Administrator may edit a Super Administrator account.',
      });
      return;
    }

    const parsed = adminUpdateUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }

    const d = parsed.data;
    const nextUsername = d.username ?? target.username;
    if (nextUsername !== target.username) {
      const taken = db
        .prepare('SELECT id FROM users WHERE username = ? AND id != ?')
        .get(nextUsername, targetId);
      if (taken) {
        res.status(409).json({ error: 'That username is already taken.' });
        return;
      }
    }

    const now = new Date().toISOString();
    db.exec('BEGIN');
    try {
      db.prepare('UPDATE users SET username = ?, updated_at = ? WHERE id = ?').run(
        nextUsername,
        now,
        targetId
      );
      db.prepare(`
        UPDATE profiles
        SET full_name = ?, phone = ?, country = ?, city = ?, organization = ?, position = ?, bio = ?, updated_at = ?
        WHERE user_id = ?
      `).run(
        d.fullName ?? target.full_name,
        d.phone ?? target.phone,
        d.country ?? target.country,
        d.city ?? target.city,
        d.organization ?? target.organization,
        d.position ?? target.position,
        d.bio ?? target.bio,
        now,
        targetId
      );

      writeAuditLog({
        actorUserId: actor.id,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: 'update',
        entityType: 'profile',
        entityId: targetId,
        summary: `Updated profile details for ${d.fullName ?? target.full_name}.`,
        ipAddress: getClientIp(req),
      });
      db.exec('COMMIT');
    } catch {
      db.exec('ROLLBACK');
      res.status(500).json({ error: 'Failed to update user profile.' });
      return;
    }

    res.json({ user: formatUserResponse(getUserWithProfileById(targetId)!) });
  });

  app.patch('/api/admin/users/:id/role', requirePermission('manage_roles'), (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const targetId = String(req.params.id ?? '');
    const target = getUserWithProfileById(targetId);
    if (!target) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }

    const parsed = adminRoleSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }

    const newRole = parsed.data.role;
    if (
      (newRole === 'super_admin' || newRole === 'admin' || target.role_slug === 'super_admin') &&
      actor.role !== 'super_admin'
    ) {
      res.status(403).json({
        error: '403 Forbidden: Only Super Administrators can modify Administrator or Super Administrator role assignments.',
      });
      return;
    }
    if (actor.id === targetId && newRole !== 'super_admin' && actor.role === 'super_admin') {
      res.status(400).json({ error: 'You cannot demote your own Super Administrator account.' });
      return;
    }
    if (target.role_slug === 'super_admin' && newRole !== 'super_admin' && target.status === 'active') {
      if (countActiveSuperAdmins() <= 1) {
        res.status(400).json({ error: 'At least one active Super Administrator must remain.' });
        return;
      }
    }

    const now = new Date().toISOString();
    db.exec('BEGIN');
    try {
      db.prepare('UPDATE users SET role_slug = ?, updated_at = ? WHERE id = ?').run(newRole, now, targetId);
      // Revoke active sessions so permission changes take effect immediately on next request
      db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(
        now,
        targetId
      );
      writeAuditLog({
        actorUserId: actor.id,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: 'role_change',
        entityType: 'user',
        entityId: targetId,
        summary: `Changed role for ${target.full_name} from ${target.role_slug.replace(/_/g, ' ')} to ${newRole.replace(/_/g, ' ')}; active sessions revoked.`,
        ipAddress: getClientIp(req),
      });
      db.exec('COMMIT');
    } catch {
      db.exec('ROLLBACK');
      res.status(500).json({ error: 'Failed to update user role.' });
      return;
    }

    res.json({ user: formatUserResponse(getUserWithProfileById(targetId)!) });
  });

  app.patch('/api/admin/users/:id/status', requirePermission('manage_users'), (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const targetId = String(req.params.id ?? '');
    const target = getUserWithProfileById(targetId);
    if (!target) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }

    if (target.role_slug === 'super_admin' && actor.role !== 'super_admin') {
      res.status(403).json({ error: '403 Forbidden: Cannot modify a Super Administrator account status.' });
      return;
    }

    const parsed = adminStatusSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }

    const newStatus = parsed.data.status;
    if (actor.id === targetId && newStatus !== 'active') {
      res.status(400).json({ error: 'You cannot suspend or deactivate your own account.' });
      return;
    }
    if (target.role_slug === 'super_admin' && target.status === 'active' && newStatus !== 'active') {
      if (countActiveSuperAdmins() <= 1) {
        res.status(400).json({ error: 'At least one active Super Administrator must remain.' });
        return;
      }
    }

    const now = new Date().toISOString();
    db.exec('BEGIN');
    try {
      db.prepare('UPDATE users SET status = ?, updated_at = ? WHERE id = ?').run(newStatus, now, targetId);
      if (newStatus !== 'active') {
        db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(
          now,
          targetId
        );
      }
      writeAuditLog({
        actorUserId: actor.id,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: 'status_change',
        entityType: 'user',
        entityId: targetId,
        summary: `Updated account status for ${target.full_name} to ${newStatus}.`,
        ipAddress: getClientIp(req),
      });
      db.exec('COMMIT');
    } catch {
      db.exec('ROLLBACK');
      res.status(500).json({ error: 'Failed to update account status.' });
      return;
    }

    res.json({ user: formatUserResponse(getUserWithProfileById(targetId)!) });
  });

  app.post('/api/admin/users/:id/avatar', requirePermission('manage_profiles'), (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const targetId = String(req.params.id ?? '');
    const target = getUserWithProfileById(targetId);
    if (!target) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }
    if (target.role_slug === 'super_admin' && actor.role !== 'super_admin') {
      res.status(403).json({ error: '403 Forbidden: Cannot modify Super Administrator photo.' });
      return;
    }

    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const decoded = validateAndDecodeAvatar(dataUrl);
    if (!decoded.ok) {
      res.status(400).json({ error: decoded.error });
      return;
    }

    const newUrl = saveAvatarBuffer(decoded.data.buffer, decoded.data.ext);
    db.prepare('UPDATE profiles SET avatar_url = ?, updated_at = ? WHERE user_id = ?').run(
      newUrl,
      new Date().toISOString(),
      targetId
    );
    removeAvatarFileIfLocal(target.avatar_url);

    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'avatar_updated',
      entityType: 'profile',
      entityId: targetId,
      summary: `Administrator updated profile photograph for ${target.full_name}.`,
      ipAddress: getClientIp(req),
    });

    res.json({ user: formatUserResponse(getUserWithProfileById(targetId)!) });
  });

  app.delete('/api/admin/users/:id/avatar', requirePermission('manage_profiles'), (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const targetId = String(req.params.id ?? '');
    const target = getUserWithProfileById(targetId);
    if (!target) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }
    if (target.role_slug === 'super_admin' && actor.role !== 'super_admin') {
      res.status(403).json({ error: '403 Forbidden: Cannot modify Super Administrator photo.' });
      return;
    }
    db.prepare('UPDATE profiles SET avatar_url = NULL, updated_at = ? WHERE user_id = ?').run(
      new Date().toISOString(),
      targetId
    );
    removeAvatarFileIfLocal(target.avatar_url);
    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'avatar_removed',
      entityType: 'profile',
      entityId: targetId,
      summary: `Administrator removed profile photograph for ${target.full_name}.`,
      ipAddress: getClientIp(req),
    });
    res.json({ user: formatUserResponse(getUserWithProfileById(targetId)!) });
  });

  app.post('/api/admin/users/:id/reset-link', requirePermission('manage_admins'), (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const targetId = String(req.params.id ?? '');
    const target = getUserWithProfileById(targetId);
    if (!target) {
      res.status(404).json({ error: 'User account not found.' });
      return;
    }
    const token = generateOpaqueToken(24);
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS).toISOString();
    db.prepare(
      'UPDATE users SET reset_token_hash = ?, reset_token_expires_at = ?, updated_at = ? WHERE id = ?'
    ).run(hashToken(token), expiresAt, new Date().toISOString(), targetId);

    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'password_reset_issued',
      entityType: 'user',
      entityId: targetId,
      summary: `Super Administrator issued one-time password reset link for ${target.full_name}.`,
      ipAddress: getClientIp(req),
    });

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      resetPath: `/reset-password?token=${encodeURIComponent(token)}`,
      expiresAt,
    });
  });

  app.get('/api/admin/roles', requirePermission('manage_roles'), (_req, res) => {
    const roles = db
      .prepare('SELECT slug, name, description, is_admin_tier FROM roles ORDER BY is_admin_tier DESC, slug ASC')
      .all() as Array<{ slug: RoleSlug; name: string; description: string; is_admin_tier: number }>;
    const permissions = db
      .prepare('SELECT slug, label, category FROM permissions ORDER BY category, slug')
      .all();

    const permsMap = getAllRolePermissionsMap();
    const countRows = db
      .prepare('SELECT role_slug, COUNT(*) AS cnt FROM users GROUP BY role_slug')
      .all() as Array<{ role_slug: RoleSlug; cnt: number }>;
    const countMap = new Map(countRows.map((c) => [c.role_slug, c.cnt]));

    const mapped = roles.map((r) => ({
      slug: r.slug,
      name: r.name,
      description: r.description,
      isAdminTier: r.is_admin_tier === 1,
      permissions: permsMap.get(r.slug) ?? [],
      userCount: countMap.get(r.slug) ?? 0,
    }));

    res.json({ roles: mapped, permissions });
  });

  app.put('/api/admin/roles/:slug/permissions', requirePermission('manage_roles'), (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const roleSlug = String(req.params.slug ?? '') as RoleSlug;
    if (!['super_admin', 'admin', 'editor', 'contributor', 'user'].includes(roleSlug)) {
      res.status(404).json({ error: 'Role not found.' });
      return;
    }
    if (roleSlug === 'super_admin') {
      res.status(400).json({ error: 'Super Administrator permissions are locked for system safety.' });
      return;
    }
    if (roleSlug === 'user') {
      res.status(400).json({ error: 'Standard Client/User accounts cannot be granted administrative permissions.' });
      return;
    }

    const parsed = rolePermissionsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }

    const validPerms = new Set(
      (db.prepare('SELECT slug FROM permissions').all() as Array<{ slug: string }>).map((p) => p.slug)
    );
    const cleaned = Array.from(new Set(parsed.data.permissions.filter((p) => validPerms.has(p))));

    db.exec('BEGIN');
    try {
      db.prepare('DELETE FROM role_permissions WHERE role_slug = ?').run(roleSlug);
      const insert = db.prepare(
        'INSERT INTO role_permissions (role_slug, permission_slug) VALUES (?, ?)'
      );
      for (const perm of cleaned) {
        insert.run(roleSlug, perm);
      }
      writeAuditLog({
        actorUserId: actor.id,
        actorName: actor.fullName,
        actorRole: actor.role,
        action: 'permissions_updated',
        entityType: 'role',
        entityId: roleSlug,
        summary: `Updated permissions for role "${roleSlug}" (${cleaned.length} assigned).`,
        ipAddress: getClientIp(req),
      });
      db.exec('COMMIT');
    } catch {
      db.exec('ROLLBACK');
      res.status(500).json({ error: 'Failed to update role permissions.' });
      return;
    }

    res.json({ role: roleSlug, permissions: cleaned });
  });

  app.get('/api/admin/reports', requirePermission('view_reports'), (_req, res) => {
    const byRole = db
      .prepare(`
        SELECT r.slug, r.name, COUNT(u.id) AS count
        FROM roles r
        LEFT JOIN users u ON u.role_slug = r.slug
        GROUP BY r.slug, r.name
        ORDER BY r.is_admin_tier DESC, count DESC
      `)
      .all();

    const byStatus = db
      .prepare(`
        SELECT status, COUNT(*) AS count
        FROM users
        GROUP BY status
        ORDER BY status
      `)
      .all();

    const recentRegistrations = db
      .prepare(`
        SELECT substr(created_at, 1, 10) AS day, COUNT(*) AS count
        FROM users
        GROUP BY day
        ORDER BY day DESC
        LIMIT 14
      `)
      .all();

    const verificationSummary = db
      .prepare(`
        SELECT
          SUM(CASE WHEN email_verified = 1 THEN 1 ELSE 0 END) AS verified,
          SUM(CASE WHEN email_verified = 0 THEN 1 ELSE 0 END) AS unverified
        FROM users
      `)
      .get() as { verified: number | null; unverified: number | null };

    res.json({
      byRole,
      byStatus,
      recentRegistrations: (recentRegistrations as Array<{ day: string; count: number }>).reverse(),
      verification: {
        verified: verificationSummary.verified ?? 0,
        unverified: verificationSummary.unverified ?? 0,
      },
    });
  });

  app.get('/api/admin/audit-logs', requirePermission('view_audit_logs'), (req, res) => {
    const search = String(req.query.search ?? '').trim().toLowerCase();
    const action = String(req.query.action ?? '').trim();
    const rawPage = Number(req.query.page);
    const rawPageSize = Number(req.query.pageSize);
    const page = Number.isFinite(rawPage) ? Math.min(10000, Math.max(1, Math.floor(rawPage))) : 1;
    const pageSize = Number.isFinite(rawPageSize) ? Math.min(100, Math.max(1, Math.floor(rawPageSize))) : 20;
    const offset = (page - 1) * pageSize;

    const where: string[] = [];
    const params: Array<string | number> = [];

    if (search) {
      where.push('(LOWER(actor_name) LIKE ? OR LOWER(summary) LIKE ? OR LOWER(entity_type) LIKE ?)');
      const pat = `%${search}%`;
      params.push(pat, pat, pat);
    }
    if (action) {
      where.push('action = ?');
      params.push(action);
    }
    const whereSql = where.length > 0 ? `WHERE ${where.join(' AND ')}` : '';
    const total = (
      db.prepare(`SELECT COUNT(*) AS cnt FROM audit_logs ${whereSql}`).get(...params) as {
        cnt: number;
      }
    ).cnt;
    const items = db
      .prepare(`
        SELECT id, timestamp, actor_user_id, actor_name, actor_role, action, entity_type, entity_id, summary, ip_address
        FROM audit_logs
        ${whereSql}
        ORDER BY timestamp DESC
        LIMIT ? OFFSET ?
      `)
      .all(...params, pageSize, offset);

    res.json({
      items,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    });
  });

  /* ==================== SITE SETTINGS & INSTITUTIONAL LOGO (ADMIN) ==================== */

  app.get('/api/admin/email/status', requirePermission('manage_settings'), (req, res) => {
    const emailStatus = getEmailConfigStatus();
    const appUrlOrigin = buildPublicBaseUrl(String(req.headers['x-forwarded-host'] ?? req.headers.host ?? ''));
    res.setHeader('Cache-Control', 'no-store');
    res.json({
      ...emailStatus,
      appUrlOrigin,
    });
  });

  app.patch('/api/admin/settings', requirePermission('manage_settings'), (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const parsed = siteSettingsSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: formatZodError(parsed.error) });
      return;
    }

    const current = getSiteSettingsRow();
    const d = parsed.data;
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE site_settings
      SET
        institution_name = ?,
        short_name = ?,
        tagline = ?,
        location = ?,
        email = ?,
        phone = ?,
        website = ?,
        footer_description = ?,
        default_seo_title = ?,
        default_meta_description = ?,
        social_twitter = ?,
        social_linkedin = ?,
        social_facebook = ?,
        social_youtube = ?,
        updated_at = ?,
        updated_by_user_id = ?
      WHERE id = 1
    `).run(
      d.institutionName,
      d.shortName,
      d.tagline,
      d.location,
      d.email,
      d.phone,
      d.website,
      d.footerDescription,
      d.defaultSeoTitle ?? current.default_seo_title,
      d.defaultMetaDescription ?? current.default_meta_description,
      d.socialLinks?.twitter ?? current.social_twitter,
      d.socialLinks?.linkedin ?? current.social_linkedin,
      d.socialLinks?.facebook ?? current.social_facebook,
      d.socialLinks?.youtube ?? current.social_youtube,
      now,
      actor.id
    );

    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'settings_update',
      entityType: 'site_settings',
      entityId: '1',
      summary: 'Updated institutional site settings.',
      ipAddress: getClientIp(req),
    });

    res.json({
      siteSettings: formatSiteSettingsResponse(getSiteSettingsRow()),
      message: 'Institutional site settings saved.',
    });
  });

  app.post('/api/admin/settings/logo', requirePermission('manage_settings'), (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    if (!checkRateLimit('logo_upload', `${actor.id}:${getClientIp(req)}`, 20, 15 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many logo upload attempts. Please wait before trying again.' });
      return;
    }
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const decoded = validateAndDecodeImage(dataUrl, {
      maxBytes: MAX_LOGO_BYTES,
      label: 'Institutional logo',
    });
    if (!decoded.ok) {
      res.status(400).json({ error: decoded.error });
      return;
    }

    const current = getSiteSettingsRow();
    const newUrl = saveAvatarBuffer(decoded.data.buffer, decoded.data.ext);
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE site_settings
      SET logo_url = ?, updated_at = ?, updated_by_user_id = ?
      WHERE id = 1
    `).run(newUrl, now, actor.id);

    if (current.logo_url && current.logo_url !== newUrl) {
      removeAvatarFileIfLocal(current.logo_url);
    }

    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'settings_update',
      entityType: 'site_settings',
      entityId: '1',
      summary: current.logo_url
        ? 'Replaced institutional logo in Site Settings.'
        : 'Uploaded institutional logo in Site Settings.',
      ipAddress: getClientIp(req),
    });

    res.json({
      siteSettings: formatSiteSettingsResponse(getSiteSettingsRow()),
      message: current.logo_url
        ? 'Institutional logo replaced and saved.'
        : 'Institutional logo uploaded and saved.',
    });
  });

  app.delete('/api/admin/settings/logo', requirePermission('manage_settings'), (req: AuthenticatedRequest, res) => {
    const actor = req.authUser!;
    const current = getSiteSettingsRow();
    const now = new Date().toISOString();

    db.prepare(`
      UPDATE site_settings
      SET logo_url = '', updated_at = ?, updated_by_user_id = ?
      WHERE id = 1
    `).run(now, actor.id);

    if (current.logo_url) {
      removeAvatarFileIfLocal(current.logo_url);
    }

    writeAuditLog({
      actorUserId: actor.id,
      actorName: actor.fullName,
      actorRole: actor.role,
      action: 'settings_update',
      entityType: 'site_settings',
      entityId: '1',
      summary: 'Removed institutional logo in Site Settings.',
      ipAddress: getClientIp(req),
    });

    res.json({
      siteSettings: formatSiteSettingsResponse(getSiteSettingsRow()),
      message: 'Institutional logo removed.',
    });
  });

  // Centralized CMS API routes (public published read + contact/inquiry submission + RBAC admin CRUD)
  registerPublicCmsRoutes(app);
  registerAdminCmsRoutes(app, requirePermission);

  // Catch unknown /api routes cleanly (never return HTML for API requests)
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // Global JSON error handler (prevents HTML stack traces on malformed JSON or oversized payloads)
  app.use((err: Error & { status?: number; type?: string }, _req: Request, res: Response, next: NextFunction) => {
    if (res.headersSent) {
      next(err);
      return;
    }
    if (err.type === 'entity.too.large' || err.status === 413) {
      res.status(413).json({ error: 'Request payload is too large.' });
      return;
    }
    if (err instanceof SyntaxError && err.status === 400) {
      res.status(400).json({ error: 'Malformed JSON request body.' });
      return;
    }
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: false, ws: false },
      appType: 'spa',
    });
    // Vite 8 emits transport.connect(...) inside /@vite/client even when ws/hmr are false.
    // Disable that call in middleware mode while preserving all Vite client exports (styles, overlays, hot context).
    app.get('/@vite/client', async (_req, res, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code.replace(
          /transport\.connect\(createHMRHandler\(handleMessage\)\);/g,
          '/* HMR WebSocket disabled in middleware mode */'
        );
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.end(patched);
      } catch {
        next();
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(
      '/assets',
      express.static(path.join(distDir, 'assets'), {
        maxAge: '1y',
        immutable: true,
      })
    );
    app.use(
      express.static(distDir, {
        index: false,
        maxAge: '1h',
      })
    );
    app.get('*', (_req, res) => {
      res.setHeader('Cache-Control', 'no-cache');
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  const server = app.listen(port, '0.0.0.0', () => {
    console.log(`Xaladhalay server running on http://0.0.0.0:${port}`);
  });

  const handleShutdown = (signal: string) => {
    console.info(`[server] Received ${signal}; checkpointing database and closing gracefully.`);
    server.close(() => {
      checkpointAndCloseDatabase();
      process.exit(0);
    });
    setTimeout(() => {
      checkpointAndCloseDatabase();
      process.exit(0);
    }, 5000).unref();
  };

  process.once('SIGINT', () => handleShutdown('SIGINT'));
  process.once('SIGTERM', () => handleShutdown('SIGTERM'));
}

createApp().catch((err) => {
  console.error('Failed to start server:', err);
  checkpointAndCloseDatabase();
  process.exit(1);
});
