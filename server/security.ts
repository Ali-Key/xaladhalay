import crypto from 'node:crypto';
import type { Request, Response } from 'express';

export const SESSION_COOKIE_NAME = 'xi_session';
export const SESSION_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
export const RESET_TOKEN_TTL_MS = 30 * 60 * 1000; // 30 minutes
export const VERIFY_TOKEN_TTL_MS = 24 * 60 * 60 * 1000; // 24 hours
export const MAX_FAILED_LOGINS = 5;
export const LOCKOUT_MS = 15 * 60 * 1000; // 15 minutes
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

export type RoleSlug = 'super_admin' | 'admin' | 'editor' | 'contributor' | 'user';
export type AccountStatus = 'active' | 'suspended' | 'deactivated';

export const ADMIN_TIER_ROLES = new Set<RoleSlug>([
  'super_admin',
  'admin',
  'editor',
  'contributor',
]);

export function hashPassword(password: string, salt?: string): { hash: string; salt: string } {
  const usedSalt = salt ?? crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, usedSalt, 64, {
    N: 16384,
    r: 8,
    p: 1,
  });
  return { hash: derived.toString('hex'), salt: usedSalt };
}

const HEX_RE = /^[0-9a-f]+$/i;

export function verifyPassword(password: string, salt: string, expectedHash: string): boolean {
  if (
    typeof password !== 'string' ||
    typeof salt !== 'string' ||
    typeof expectedHash !== 'string' ||
    salt.length === 0 ||
    expectedHash.length !== 128 ||
    !HEX_RE.test(expectedHash)
  ) {
    return false;
  }
  const derived = crypto.scryptSync(password, salt, 64, {
    N: 16384,
    r: 8,
    p: 1,
  });
  const expectedBuf = Buffer.from(expectedHash, 'hex');
  if (derived.length !== expectedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, expectedBuf);
}

// Constant-time dummy derivation when an account does not exist
const DUMMY_SALT = '00000000000000000000000000000000';
const DUMMY_HASH = '0'.repeat(128);
export function equalizeLoginTiming(password: string): void {
  verifyPassword(password, DUMMY_SALT, DUMMY_HASH);
}

export function generateOpaqueToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString('hex');
}

export function hashToken(token: string): string {
  return crypto.createHash('sha256').update(token).digest('hex');
}

export function generateId(prefix: string): string {
  return `${prefix}-${crypto.randomUUID()}`;
}

export function isHttpsRequest(req: Request): boolean {
  const proto = String(req.headers['x-forwarded-proto'] ?? '').split(',')[0].trim();
  return req.secure || proto === 'https';
}

export function parseCookies(header: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!header) return out;
  for (const part of header.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        out[key] = decodeURIComponent(val);
      } catch {
        out[key] = val;
      }
    }
  }
  return out;
}

export function setSessionCookie(req: Request, res: Response, token: string): void {
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  if (isHttpsRequest(req)) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=None; Secure; Partitioned; Max-Age=${maxAge}`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}`
    );
  }
}

export function clearSessionCookie(req: Request, res: Response): void {
  if (isHttpsRequest(req)) {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=None; Secure; Partitioned; Max-Age=0`
    );
  } else {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`
    );
  }
}

export function extractSessionToken(req: Request): string | null {
  const authHeader = req.headers.authorization;
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const token = authHeader.slice(7).trim();
    if (token.length >= 32 && token.length <= 256) return token;
  }
  const cookies = parseCookies(req.headers.cookie);
  const cookieToken = cookies[SESSION_COOKIE_NAME];
  if (cookieToken && cookieToken.length >= 32 && cookieToken.length <= 256) {
    return cookieToken;
  }
  return null;
}

export function getClientIp(req: Request): string {
  return String(req.ip || req.socket?.remoteAddress || 'unknown').slice(0, 64);
}

/**
 * Verifies same-origin or explicit custom header on cookie-authenticated
 * state-changing requests to mitigate cross-site request forgery.
 */
export function verifyCsrfHeaderOrOrigin(req: Request): boolean {
  const method = req.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') return true;

  // Requests using Authorization: Bearer are not sent automatically by browsers
  if (typeof req.headers.authorization === 'string' && req.headers.authorization.startsWith('Bearer ')) {
    return true;
  }

  const cookies = parseCookies(req.headers.cookie);
  const hasSessionCookie = Boolean(cookies[SESSION_COOKIE_NAME]);

  // Block explicit browser-flagged cross-site cookie-authenticated mutations
  const secFetchSite = String(req.headers['sec-fetch-site'] ?? '').toLowerCase();
  if (hasSessionCookie && secFetchSite === 'cross-site') {
    return false;
  }

  const customHeader = req.headers['x-requested-with'];
  if (typeof customHeader === 'string' && customHeader.toLowerCase() === 'xmlhttprequest') {
    return true;
  }

  const origin = req.headers.origin;
  const host = String(req.headers['x-forwarded-host'] ?? req.headers.host ?? '')
    .split(',')[0]
    .trim()
    .toLowerCase();

  if (typeof origin === 'string' && host) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      return originHost === host;
    } catch {
      return false;
    }
  }

  // Non-browser API clients without cookies are unaffected; cookie-carrying cross-site requests fail
  return !hasSessionCookie;
}

export const MAX_LOGO_BYTES = 2 * 1024 * 1024; // 2 MB

export interface DecodedAvatar {
  buffer: Buffer;
  ext: 'jpg' | 'png' | 'webp';
  mimeType: 'image/jpeg' | 'image/png' | 'image/webp';
}

/**
 * Decodes a base64 data URL image and validates BOTH declared MIME type
 * AND actual binary file magic bytes to prevent disguised uploads or SVGs.
 */
export function validateAndDecodeImage(
  dataUrl: string,
  options?: { maxBytes?: number; label?: string }
): { ok: true; data: DecodedAvatar } | { ok: false; error: string } {
  const maxBytes = options?.maxBytes ?? MAX_AVATAR_BYTES;
  const label = options?.label ?? 'Image';

  if (typeof dataUrl !== 'string' || !dataUrl.startsWith('data:image/')) {
    return { ok: false, error: `${label} must be a JPG, JPEG, PNG, or WebP image.` };
  }

  const match = dataUrl.match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
  if (!match) {
    return { ok: false, error: 'Unsupported image format. Only JPG, JPEG, PNG, and WebP are permitted.' };
  }

  const declaredMime = match[1] as 'image/jpeg' | 'image/png' | 'image/webp';
  const base64Payload = match[2];
  const buffer = Buffer.from(base64Payload, 'base64');

  if (buffer.length === 0) {
    return { ok: false, error: 'Uploaded image is empty.' };
  }
  if (buffer.length > maxBytes) {
    const mb = (maxBytes / (1024 * 1024)).toFixed(0);
    return { ok: false, error: `${label} exceeds the ${mb} MB size limit.` };
  }

  // Verify magic bytes match declared format
  const isJpeg = buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  const isPng =
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a;
  const isWebp =
    buffer.length >= 12 &&
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP';

  if (declaredMime === 'image/jpeg' && isJpeg) {
    return { ok: true, data: { buffer, ext: 'jpg', mimeType: 'image/jpeg' } };
  }
  if (declaredMime === 'image/png' && isPng) {
    return { ok: true, data: { buffer, ext: 'png', mimeType: 'image/png' } };
  }
  if (declaredMime === 'image/webp' && isWebp) {
    return { ok: true, data: { buffer, ext: 'webp', mimeType: 'image/webp' } };
  }

  return { ok: false, error: 'Image content does not match its declared file type.' };
}

export function validateAndDecodeAvatar(
  dataUrl: string
): { ok: true; data: DecodedAvatar } | { ok: false; error: string } {
  return validateAndDecodeImage(dataUrl, { maxBytes: MAX_AVATAR_BYTES, label: 'Profile photo' });
}

/**
 * Simple in-memory sliding-window rate limiter keyed by client IP + bucket.
 */
const rateBuckets = new Map<string, number[]>();

export function checkRateLimit(bucket: string, key: string, maxRequests: number, windowMs: number): boolean {
  const fullKey = `${bucket}:${key}`;
  const now = Date.now();
  const cutoff = now - windowMs;
  const timestamps = (rateBuckets.get(fullKey) ?? []).filter((t) => t > cutoff);
  if (timestamps.length >= maxRequests) {
    rateBuckets.set(fullKey, timestamps);
    return false;
  }
  timestamps.push(now);
  rateBuckets.set(fullKey, timestamps);

  // Periodic lightweight cleanup to prevent unbounded growth
  if (rateBuckets.size > 5000) {
    for (const [k, list] of rateBuckets.entries()) {
      const fresh = list.filter((t) => t > cutoff);
      if (fresh.length === 0) rateBuckets.delete(k);
      else rateBuckets.set(k, fresh);
    }
  }
  return true;
}

export function sanitizeUsernameBase(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9._-]+/g, '-')
    .replace(/^[-._]+|[-._]+$/g, '')
    .slice(0, 32);
  return base.length >= 3 ? base : 'member';
}

export function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  if (local.length <= 2) return `${local[0] ?? '*'}***@${domain}`;
  return `${local.slice(0, 2)}***@${domain}`;
}
