/**
 * Server-side transactional email delivery helper.
 * Supports Resend HTTPS API (zero extra dependencies) with safe fallback
 * when credentials are not configured. Never logs sensitive tokens or URLs.
 */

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
  usingSandboxSender: boolean;
  fromDomain: string;
}

function escapeHtml(raw: string): string {
  return raw
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

const DEFAULT_RESEND_FROM = 'onboarding@resend.dev';
const SIMPLE_EMAIL_ADDR_RE = /<([^<>]+)>|(\S+@\S+)/;
const SAFE_PROVIDER_ID_RE = /^[a-zA-Z0-9_-]{6,80}$/;

export function getEmailFromAddress(): string {
  const configured = (process.env.EMAIL_FROM ?? '')
    .trim()
    .replace(/^(["'])(.*)\1$/, '$2')
    .trim();
  if (!configured) return DEFAULT_RESEND_FROM;
  const match = configured.match(SIMPLE_EMAIL_ADDR_RE);
  const addr = (match?.[1] ?? match?.[2] ?? '').trim();
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr) ? configured : DEFAULT_RESEND_FROM;
}

function extractEmailDomain(fromHeader: string): string {
  const match = fromHeader.match(SIMPLE_EMAIL_ADDR_RE);
  const addr = (match?.[1] ?? match?.[2] ?? fromHeader).trim();
  const atIdx = addr.lastIndexOf('@');
  if (atIdx === -1) return 'unknown';
  return addr.slice(atIdx + 1).toLowerCase().replace(/[^a-z0-9.-]/g, '').slice(0, 120) || 'unknown';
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

export function isEmailConfigured(): boolean {
  const apiKey = (process.env.RESEND_API_KEY ?? '').trim();
  return apiKey.length >= 10;
}

export function getEmailConfigStatus(): EmailConfigStatus {
  const from = getEmailFromAddress();
  const fromDomain = extractEmailDomain(from);
  return {
    configured: isEmailConfigured(),
    usingSandboxSender: fromDomain === 'resend.dev',
    fromDomain,
  };
}

const ALLOWED_HOST_RE = /^(?:[a-z0-9-]+\.)*(?:xaladhalay\.so|run\.app|pages\.dev|netlify\.app|vercel\.app)$/i;
const LOCAL_HOST_RE = /^(?:localhost|127\.0\.0\.1|\[::1\])(?::\d{1,5})?$/i;

const PRODUCTION_HOST_RE = /^(?:www\.)?xaladhalay\.so$/i;
const PREVIEW_HOST_RE = /^ais-(?:dev|pre)-[^.]+\.run\.app$/i;

export function buildPublicBaseUrl(fallbackHost?: string): string {
  const cleanHost = fallbackHost ? fallbackHost.split(',')[0].trim() : '';
  const hostnameOnly = cleanHost.replace(/:\d{1,5}$/, '');
  const isProductionHost =
    cleanHost === hostnameOnly && PRODUCTION_HOST_RE.test(hostnameOnly);

  const configured = (process.env.APP_URL ?? '').trim().replace(/\/+$/, '');
  if (configured && !configured.includes('MY_APP_URL')) {
    try {
      const parsed = new URL(configured);
      const isLocal = LOCAL_HOST_RE.test(parsed.host);
      if (parsed.protocol === 'https:' || (parsed.protocol === 'http:' && isLocal)) {
        // Never send a preview *.run.app link to users requesting resets on xaladhalay.so
        if (isProductionHost && PREVIEW_HOST_RE.test(parsed.hostname)) {
          return 'https://xaladhalay.so';
        }
        return parsed.origin;
      }
    } catch {
      // Ignore malformed APP_URL and fall through to validated fallback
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
  return 'https://xaladhalay.so';
}

export async function sendPasswordResetEmail(input: {
  to: string;
  fullName: string;
  resetUrl: string;
  expiresMinutes: number;
}): Promise<MailSendResult> {
  const apiKey = (process.env.RESEND_API_KEY ?? '').trim();
  const from = getEmailFromAddress();
  const fromDomain = extractEmailDomain(from);

  if (!apiKey || apiKey.length < 10) {
    console.warn('[mailer] password_reset_skipped: RESEND_API_KEY is not configured.');
    return { delivered: false, provider: 'none', reason: 'email_not_configured', fromDomain };
  }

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
  ].join('\n');

  const html = `
    <div style="font-family:Inter,Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;color:#111827;">
      <h2 style="margin:0 0 12px;color:#08783D;font-size:20px;">Password Reset Request</h2>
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
    </div>
  `;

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
        to: [input.to],
        subject,
        text,
        html,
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
          ? ` Verify sender domain "${fromDomain}" in Resend and set EMAIL_FROM to a verified address (e.g. no-reply@xaladhalay.so).`
          : res.status === 401
            ? ' Check that RESEND_API_KEY is active and valid.'
            : '';
      console.error(
        `[mailer] password_reset_failed (provider=resend, status=${res.status}, error=${errorName ?? 'unknown'}, fromDomain=${fromDomain}): ${errorDetail ?? 'Resend rejected the email request.'}${hint}`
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
    console.info('[mailer] password_reset_sent', {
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
    console.error('[mailer] password_reset_failed', {
      provider: 'resend',
      reason,
      fromDomain,
    });
    return { delivered: false, provider: 'resend', reason, fromDomain };
  } finally {
    clearTimeout(timer);
  }
}
