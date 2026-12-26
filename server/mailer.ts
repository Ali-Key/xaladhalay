/**
 * Centralized server-side transactional email delivery helper for Xaladhalay Institute.
 * Uses Resend HTTPS API (zero extra dependencies) with a single official domain
 * (xaladhalay.so), centralized sender (no-reply@xaladhalay.so), and reply-to
 * (info@xaladhalay.so). Never logs API keys, reset tokens, verification tokens, or URLs.
 */

export const OFFICIAL_DOMAIN = 'xaladhalay.so';
export const OFFICIAL_WEBSITE_URL = 'https://xaladhalay.so';
export const DEFAULT_EMAIL_FROM = 'no-reply@xaladhalay.so';
export const DEFAULT_EMAIL_REPLY_TO = 'info@xaladhalay.so';

// Obsolete / sandbox sender domains that must never be used for outbound mail
const LEGACY_BLOCKED_SENDER_DOMAINS = new Set(['resend.dev', 'mtii.edu.so']);

export interface MailSendResult {
  delivered: boolean;
  provider: 'resend' | 'none';
  reason?: string;
  httpStatus?: number;
  errorName?: string;
  messageId?: string;
  fromDomain?: string;
}

export interface EmailConfigStatus {
  configured: boolean;
  officialDomain: string;
  websiteUrl: string;
  fromDomain: string;
  fromAddress: string;
  replyToAddress: string;
  usingOfficialDomain: boolean;
  usingLegacyOverride: boolean;
}

const SIMPLE_EMAIL_ADDR_RE = /<([^<>]+)>|(\S+@\S+)/;
const EMAIL_VALUE_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SAFE_PROVIDER_ID_RE = /^[a-zA-Z0-9_-]{6,80}$/;
const ALLOWED_HOST_RE = /^(?:[a-z0-9-]+\.)*(?:xaladhalay\.so|run\.app)$/i;
const PRODUCTION_HOST_RE = /^(?:www\.)?xaladhalay\.so$/i;
const PREVIEW_HOST_RE = /^ais-(?:dev|pre)-[^.]+\.run\.app$/i;
const LOCAL_HOST_RE = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i;

let warnedLegacySender = false;

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function stripOuterQuotes(value: string): string {
  return value.trim().replace(/^(["'])(.*)\1$/, '$2').trim();
}

function extractEmailAddress(header: string): string {
  const match = header.match(SIMPLE_EMAIL_ADDR_RE);
  return (match?.[1] ?? match?.[2] ?? header).trim();
}

function extractEmailDomain(fromHeader: string): string {
  const addr = extractEmailAddress(fromHeader);
  const atIdx = addr.lastIndexOf('@');
  if (atIdx === -1) return 'unknown';
  return addr.slice(atIdx + 1).toLowerCase().replace(/[^a-z0-9.-]/g, '').slice(0, 120) || 'unknown';
}

function isLegacyBlockedDomain(domain: string): boolean {
  const normalized = domain.toLowerCase();
  for (const blocked of LEGACY_BLOCKED_SENDER_DOMAINS) {
    if (normalized === blocked || normalized.endsWith(`.${blocked}`)) {
      return true;
    }
  }
  return false;
}

function sanitizeProviderText(raw: unknown, maxLen = 160): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const cleaned = raw
    .replace(/Bearer\s+\S+/gi, 'Bearer [redacted]')
    .replace(/\bre_[A-Za-z0-9_-]{8,}\b/g, '[redacted]')
    .replace(/https?:\/\/\S+/gi, '[url]')
    .replace(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[email]')
    .replace(/\b[a-f0-9]{32,}\b/gi, '[token]')
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned ? cleaned.slice(0, maxLen) : undefined;
}

function resolveSenderHeader(): { from: string; fromDomain: string; usingLegacyOverride: boolean } {
  const configured = stripOuterQuotes(process.env.EMAIL_FROM ?? '');
  if (!configured) {
    return {
      from: DEFAULT_EMAIL_FROM,
      fromDomain: OFFICIAL_DOMAIN,
      usingLegacyOverride: false,
    };
  }
  const addr = extractEmailAddress(configured);
  if (!EMAIL_VALUE_RE.test(addr)) {
    return {
      from: DEFAULT_EMAIL_FROM,
      fromDomain: OFFICIAL_DOMAIN,
      usingLegacyOverride: false,
    };
  }
  const domain = extractEmailDomain(addr);
  if (isLegacyBlockedDomain(domain)) {
    if (!warnedLegacySender) {
      warnedLegacySender = true;
      console.warn(
        `[mailer] Overriding obsolete EMAIL_FROM domain "${domain}" with official sender "${DEFAULT_EMAIL_FROM}". Please update EMAIL_FROM in server secrets.`
      );
    }
    return {
      from: DEFAULT_EMAIL_FROM,
      fromDomain: OFFICIAL_DOMAIN,
      usingLegacyOverride: true,
    };
  }
  return { from: configured, fromDomain: domain, usingLegacyOverride: false };
}

export function getEmailFromAddress(): string {
  return resolveSenderHeader().from;
}

export function getEmailReplyToAddress(): string {
  const configured = stripOuterQuotes(process.env.EMAIL_REPLY_TO ?? '');
  if (!configured) return DEFAULT_EMAIL_REPLY_TO;
  const addr = extractEmailAddress(configured);
  if (!EMAIL_VALUE_RE.test(addr)) return DEFAULT_EMAIL_REPLY_TO;
  const domain = extractEmailDomain(addr);
  return isLegacyBlockedDomain(domain) ? DEFAULT_EMAIL_REPLY_TO : addr;
}

export function isEmailConfigured(): boolean {
  const apiKey = (process.env.RESEND_API_KEY ?? '').trim();
  return apiKey.length >= 10;
}

export function getEmailConfigStatus(): EmailConfigStatus {
  const { from, fromDomain, usingLegacyOverride } = resolveSenderHeader();
  const replyToAddress = getEmailReplyToAddress();
  return {
    configured: isEmailConfigured(),
    officialDomain: OFFICIAL_DOMAIN,
    websiteUrl: OFFICIAL_WEBSITE_URL,
    fromDomain,
    fromAddress: extractEmailAddress(from),
    replyToAddress,
    usingOfficialDomain:
      fromDomain === OFFICIAL_DOMAIN || fromDomain.endsWith(`.${OFFICIAL_DOMAIN}`),
    usingLegacyOverride,
  };
}

export function buildPublicBaseUrl(fallbackHost?: string): string {
  const cleanHost = fallbackHost ? fallbackHost.split(',')[0].trim() : '';
  const hostnameOnly = cleanHost.replace(/:\d{1,5}$/, '');
  const isProductionHost =
    cleanHost === hostnameOnly && PRODUCTION_HOST_RE.test(hostnameOnly);

  const configured = (process.env.APP_URL ?? '').trim().replace(/\/+$/, '');
  if (configured) {
    try {
      const parsed = new URL(configured);
      const isLocal = LOCAL_HOST_RE.test(parsed.host);
      if (parsed.protocol === 'https:' || (parsed.protocol === 'http:' && isLocal)) {
        // Never emit a preview *.run.app URL when serving traffic on xaladhalay.so
        if (isProductionHost && PREVIEW_HOST_RE.test(parsed.hostname)) {
          return OFFICIAL_WEBSITE_URL;
        }
        if (isLegacyBlockedDomain(parsed.hostname)) {
          return OFFICIAL_WEBSITE_URL;
        }
        return parsed.origin;
      }
    } catch {
      // Ignore malformed APP_URL and fall through to validated host
    }
  }
  if (cleanHost) {
    if (LOCAL_HOST_RE.test(cleanHost)) {
      return `http://${cleanHost}`;
    }
    if (
      cleanHost === hostnameOnly &&
      hostnameOnly.length <= 253 &&
      ALLOWED_HOST_RE.test(hostnameOnly)
    ) {
      return `https://${hostnameOnly.toLowerCase()}`;
    }
  }
  return OFFICIAL_WEBSITE_URL;
}

export async function sendTransactionalEmail(input: {
  category: 'password_reset' | 'email_verification' | 'notification';
  to: string | string[];
  subject: string;
  text: string;
  html: string;
  replyTo?: string;
}): Promise<MailSendResult> {
  const apiKey = (process.env.RESEND_API_KEY ?? '').trim();
  const { from, fromDomain } = resolveSenderHeader();
  const replyTo = input.replyTo ?? getEmailReplyToAddress();
  const recipients = Array.isArray(input.to) ? input.to : [input.to];

  if (!apiKey || apiKey.length < 10) {
    console.warn(`[mailer] ${input.category}_skipped: RESEND_API_KEY is not configured.`);
    return { delivered: false, provider: 'none', reason: 'email_not_configured', fromDomain };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: recipients,
        reply_to: [replyTo],
        subject: input.subject,
        text: input.text,
        html: input.html,
      }),
      signal: controller.signal,
    });

    let payload: Record<string, unknown> | null = null;
    try {
      payload = (await res.json()) as Record<string, unknown>;
    } catch {
      payload = null;
    }

    if (!res.ok) {
      const errorName = sanitizeProviderText(payload?.name, 48)?.replace(/[^a-zA-Z0-9_-]/g, '_');
      const errorDetail = sanitizeProviderText(payload?.message, 160);
      const reason = errorName ? `http_${res.status}:${errorName}` : `http_${res.status}`;
      const hint =
        res.status === 403 && errorName === 'validation_error'
          ? ` Confirm "${fromDomain}" is verified in Resend and EMAIL_FROM uses ${DEFAULT_EMAIL_FROM}.`
          : res.status === 401
            ? ' Check that RESEND_API_KEY is active and valid.'
            : '';
      console.error(
        `[mailer] ${input.category}_failed (provider=resend, status=${res.status}, error=${errorName ?? 'unknown'}, fromDomain=${fromDomain}): ${errorDetail ?? 'Resend rejected the email request.'}${hint}`
      );
      return {
        delivered: false,
        provider: 'resend',
        reason,
        httpStatus: res.status,
        errorName,
        fromDomain,
      };
    }

    const rawId = typeof payload?.id === 'string' ? payload.id.trim() : '';
    const messageId = SAFE_PROVIDER_ID_RE.test(rawId) ? rawId : undefined;
    console.info('[mailer] email_sent', {
      category: input.category,
      provider: 'resend',
      httpStatus: res.status,
      messageId: messageId ?? 'none',
      fromDomain,
    });
    return {
      delivered: true,
      provider: 'resend',
      httpStatus: res.status,
      messageId,
      fromDomain,
    };
  } catch (err) {
    const isTimeout = err instanceof Error && err.name === 'AbortError';
    const reason = isTimeout ? 'timeout' : 'network_error';
    console.error(
      `[mailer] ${input.category}_failed (provider=resend, reason=${reason}, fromDomain=${fromDomain})`
    );
    return { delivered: false, provider: 'resend', reason, fromDomain };
  } finally {
    clearTimeout(timer);
  }
}

function wrapInstitutionalEmail(title: string, bodyHtml: string): string {
  const safeTitle = escapeHtml(title);
  return `
    <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#111827;border:1px solid #E5E7EB;border-radius:8px;">
      <div style="border-bottom:2px solid #08783D;padding-bottom:12px;margin-bottom:20px;">
        <p style="margin:0;font-size:12px;font-weight:700;color:#08783D;letter-spacing:0.04em;text-transform:uppercase;">
          Xaladhalay Institute
        </p>
        <h2 style="margin:6px 0 0;color:#111827;font-size:20px;">${safeTitle}</h2>
      </div>
      ${bodyHtml}
      <div style="border-top:1px solid #E5E7EB;margin-top:24px;padding-top:12px;font-size:11px;color:#6B7280;line-height:1.5;">
        Xaladhalay Institute of Peace Studies and Reconciliation &middot; Mogadishu, Somalia<br />
        <a href="${OFFICIAL_WEBSITE_URL}" style="color:#08783D;text-decoration:none;">${OFFICIAL_WEBSITE_URL}</a>
        &middot; Replies go to ${escapeHtml(getEmailReplyToAddress())}
      </div>
    </div>
  `;
}

export async function sendPasswordResetEmail(input: {
  to: string;
  fullName: string;
  resetUrl: string;
  expiresMinutes: number;
}): Promise<MailSendResult> {
  const safeName = escapeHtml(input.fullName || 'Member');
  const safeUrl = escapeHtml(input.resetUrl);
  const subject = 'Reset your Xaladhalay Institute password';
  const text = [
    `Hello ${input.fullName || 'Member'},`,
    '',
    'We received a request to reset your password for the Xaladhalay Institute platform.',
    `Open this one-time link within ${input.expiresMinutes} minutes to set a new password:`,
    input.resetUrl,
    '',
    'If you did not request this reset, you can safely ignore this email.',
    '',
    `Xaladhalay Institute — ${OFFICIAL_WEBSITE_URL}`,
  ].join('\n');

  const html = wrapInstitutionalEmail(
    'Password Reset Request',
    `
      <p style="margin:0 0 12px;font-size:14px;line-height:1.6;">Hello ${safeName},</p>
      <p style="margin:0 0 18px;font-size:14px;line-height:1.6;">
        We received a request to reset your password for Xaladhalay Institute of Peace Studies and Reconciliation.
        This one-time link expires in <strong>${input.expiresMinutes} minutes</strong>.
      </p>
      <p style="margin:0 0 20px;">
        <a href="${safeUrl}" style="display:inline-block;padding:12px 20px;background:#08783D;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:600;font-size:14px;">
          Reset Password
        </a>
      </p>
      <p style="margin:0;font-size:12px;color:#6B7280;line-height:1.5;">
        If you did not request a password reset, you can safely ignore this email.
      </p>
    `
  );

  return sendTransactionalEmail({
    category: 'password_reset',
    to: input.to,
    subject,
    text,
    html,
  });
}

export async function sendEmailVerificationEmail(input: {
  to: string;
  fullName: string;
  verifyUrl: string;
  expiresHours: number;
}): Promise<MailSendResult> {
  const safeName = escapeHtml(input.fullName || 'Member');
  const safeUrl = escapeHtml(input.verifyUrl);
  const subject = 'Verify your Xaladhalay Institute email address';
  const text = [
    `Hello ${input.fullName || 'Member'},`,
    '',
    'Please verify your email address for your Xaladhalay Institute account.',
    `Open this one-time link within ${input.expiresHours} hours to confirm your address:`,
    input.verifyUrl,
    '',
    'If you did not request this change, you can safely ignore this email.',
    '',
    `Xaladhalay Institute — ${OFFICIAL_WEBSITE_URL}`,
  ].join('\n');

  const html = wrapInstitutionalEmail(
    'Verify Your Email Address',
    `
      <p style="margin:0 0 12px;font-size:14px;line-height:1.6;">Hello ${safeName},</p>
      <p style="margin:0 0 18px;font-size:14px;line-height:1.6;">
        Please confirm this email address for your Xaladhalay Institute account.
        This one-time verification link expires in <strong>${input.expiresHours} hours</strong>.
      </p>
      <p style="margin:0 0 20px;">
        <a href="${safeUrl}" style="display:inline-block;padding:12px 20px;background:#08783D;color:#ffffff;text-decoration:none;border-radius:6px;font-weight:600;font-size:14px;">
          Verify Email Address
        </a>
      </p>
      <p style="margin:0;font-size:12px;color:#6B7280;line-height:1.5;">
        If you did not request this verification, you can safely ignore this email.
      </p>
    `
  );

  return sendTransactionalEmail({
    category: 'email_verification',
    to: input.to,
    subject,
    text,
    html,
  });
}

export async function sendNotificationEmail(input: {
  to: string | string[];
  subject: string;
  heading: string;
  message: string;
  replyTo?: string;
}): Promise<MailSendResult> {
  const safeMessage = escapeHtml(input.message).replace(/\n/g, '<br />');
  const html = wrapInstitutionalEmail(
    input.heading,
    `<p style="margin:0;font-size:14px;line-height:1.6;color:#111827;">${safeMessage}</p>`
  );
  return sendTransactionalEmail({
    category: 'notification',
    to: input.to,
    subject: input.subject,
    text: `${input.heading}\n\n${input.message}\n\n${OFFICIAL_WEBSITE_URL}`,
    html,
    replyTo: input.replyTo,
  });
}
