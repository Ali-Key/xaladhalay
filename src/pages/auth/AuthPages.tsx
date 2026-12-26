import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Eye, EyeOff, KeyRound, Loader2, Lock, MailCheck } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { apiRequest } from '../../services/api';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { RouteSeo } from '../../components/RouteSeo';
import { AlertBanner, BrandAccentBar } from '../../components/ui/InstitutionalUI';

function AuthCardShell({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle: string;
  children: React.ReactNode;
}) {
  return (
    <div className="min-h-screen bg-surface-muted flex flex-col justify-center items-center p-4 sm:p-6">
      <div className="w-full max-w-md flex flex-col gap-6">
        <div className="flex flex-col items-center text-center gap-3">
          <Link to="/">
            <BrandLogo
              eager
              className="w-14 h-14 rounded-md border border-border-hairline bg-surface p-1"
              fallbackTextClassName="text-base font-bold tracking-tight"
            />
          </Link>
          <div>
            <h1 className="font-headline text-2xl font-bold text-ink">{title}</h1>
            <p className="text-sm text-ink-subtle mt-1">{subtitle}</p>
          </div>
        </div>

        <div className="bg-surface border border-border-hairline rounded-lg overflow-hidden shadow-xs">
          <BrandAccentBar />
          <div className="p-6 sm:p-8 flex flex-col gap-5">{children}</div>
        </div>

        <div className="text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-subtle hover:text-brand-green"
          >
            Return to public website
          </Link>
        </div>
      </div>
    </div>
  );
}

/* ==================== MEMBER LOGIN (/login) ==================== */
export function UserLoginPage() {
  const { user, loading, isAdminTier, needsAdminSetup, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!loading && user) {
    return <Navigate to={isAdminTier ? '/admin' : '/dashboard'} replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await login(email, password, 'user');
      if (!res.ok) {
        setError(res.error ?? 'Sign-in failed.');
        return;
      }
      navigate(res.user?.isAdminTier ? '/admin' : '/dashboard', { replace: true });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCardShell
      title="Member Sign In"
      subtitle="Access your Xaladhalay Institute account and profile"
    >
      <RouteSeo title="Sign In | Xaladhalay Institute" noIndex />
      {needsAdminSetup && (
        <AlertBanner tone="info">
          No administrator account has been initialized in this database yet.{' '}
          <Link to="/admin/login" className="font-semibold underline">
            Complete initial Admin Portal setup
          </Link>{' '}
          before signing in.
        </AlertBanner>
      )}
      {error && <AlertBanner tone="danger">{error}</AlertBanner>}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
          Email Address
          <input
            required
            type="email"
            maxLength={254}
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@xaladhalay.so"
            className="rounded-md border border-border-control px-3 py-2.5 text-sm font-normal focus:border-brand-green"
          />
        </label>

        <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
          Password
          <div className="relative flex items-center">
            <input
              required
              type={showPassword ? 'text' : 'password'}
              maxLength={128}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              className="w-full rounded-md border border-border-control pl-3 pr-10 py-2.5 text-sm font-normal focus:border-brand-green"
            />
            <button
              type="button"
              onClick={() => setShowPassword((p) => !p)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              aria-pressed={showPassword}
              className="absolute right-0.5 inline-flex items-center justify-center w-10 h-10 rounded-md text-ink-subtle hover:text-ink cursor-pointer"
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </label>

        <div className="flex items-center justify-end">
          <Link to="/forgot-password" className="text-xs font-medium text-brand-green hover:underline">
            Forgot password?
          </Link>
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 h-11 rounded-md bg-brand-green text-white text-sm font-semibold hover:bg-brand-green-hover disabled:bg-surface-disabled disabled:text-ink-disabled disabled:border-border-disabled cursor-pointer"
        >
          <Lock className="w-4 h-4" aria-hidden="true" />
          <span>{submitting ? 'Signing in...' : 'Sign In'}</span>
        </button>
      </form>

      <div className="pt-4 border-t border-border-hairline text-center text-xs text-ink-muted">
        <p>
          Member accounts are provisioned by institutional administrators. Contact the institute if you need access.
        </p>
      </div>
    </AuthCardShell>
  );
}

/* ==================== FORGOT PASSWORD (/forgot-password) ==================== */
export function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSubmitting(true);
    try {
      const res = await apiRequest<{ ok: boolean; message: string }>('/api/auth/forgot-password', {
        method: 'POST',
        body: { email },
      });
      if (!res.ok) {
        setError(res.error ?? 'Request failed.');
        return;
      }
      setEmail('');
      setMessage(res.data?.message ?? 'If an account exists, password reset instructions have been prepared.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCardShell
      title="Reset Your Password"
      subtitle="Enter your registered email address to request a password reset"
    >
      <RouteSeo title="Forgot Password | Xaladhalay Institute" noIndex />
      {error && <AlertBanner tone="danger">{error}</AlertBanner>}
      {message && <AlertBanner tone="info">{message}</AlertBanner>}

      <form onSubmit={handleSubmit} className="flex flex-col gap-4">
        <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
          Email Address
          <input
            required
            type="email"
            maxLength={254}
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="you@xaladhalay.so"
            className="rounded-md border border-border-control px-3 py-2.5 text-sm font-normal focus:border-brand-green"
          />
        </label>
        <button
          type="submit"
          disabled={submitting}
          className="w-full inline-flex items-center justify-center gap-2 h-11 rounded-md bg-brand-green text-white text-sm font-semibold hover:bg-brand-green-hover disabled:bg-surface-disabled disabled:text-ink-disabled disabled:border-border-disabled cursor-pointer"
        >
          <KeyRound className="w-4 h-4" />
          <span>{submitting ? 'Submitting...' : 'Request Reset Link'}</span>
        </button>
      </form>

      <div className="pt-4 border-t border-border-hairline text-center text-xs text-ink-muted">
        <Link to="/login" className="font-semibold text-brand-green hover:underline">
          Back to Sign In
        </Link>
      </div>
    </AuthCardShell>
  );
}

/* ==================== RESET PASSWORD (/reset-password) ==================== */
export function ResetPasswordPage() {
  const [searchParams] = useSearchParams();
  const token = (searchParams.get('token') ?? '').trim();
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tokenFailed, setTokenFailed] = useState(false);
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setTokenFailed(false);
    if (!token) {
      setError('This password reset link is missing or incomplete.');
      setTokenFailed(true);
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await apiRequest<{ ok: boolean; message: string }>('/api/auth/reset-password', {
        method: 'POST',
        body: { token, newPassword },
      });
      if (!res.ok) {
        const msg = res.error ?? 'Reset failed.';
        setError(msg);
        if (/invalid|expired|missing/i.test(msg)) {
          setTokenFailed(true);
        }
        return;
      }
      setNewPassword('');
      setConfirmPassword('');
      setDone(true);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthCardShell
      title="Set New Password"
      subtitle="Choose a strong password for your account"
    >
      <RouteSeo title="Reset Password | Xaladhalay Institute" noIndex />
      {!token && !done ? (
        <div className="flex flex-col gap-4 items-center text-center py-2">
          <AlertBanner tone="danger">
            This password reset link is missing or incomplete. Please request a new reset link.
          </AlertBanner>
          <Link
            to="/forgot-password"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-md bg-brand-green text-white text-sm font-semibold hover:bg-brand-green-hover"
          >
            Request New Reset Link
          </Link>
          <Link to="/login" className="text-xs font-semibold text-brand-green hover:underline">
            Back to Sign In
          </Link>
        </div>
      ) : done ? (
        <div className="flex flex-col gap-4 items-center text-center py-2">
          <CheckCircle2 className="w-10 h-10 text-brand-green" />
          <p className="text-sm text-ink">
            Your password has been updated and all previous sessions have been signed out.
          </p>
          <Link
            to="/login"
            className="inline-flex items-center justify-center px-5 py-2.5 rounded-md bg-brand-green text-white text-sm font-semibold hover:bg-brand-green-hover"
          >
            Proceed to Sign In
          </Link>
        </div>
      ) : (
        <>
          {error && <AlertBanner tone="danger">{error}</AlertBanner>}
          {tokenFailed && (
            <div className="text-center">
              <Link to="/forgot-password" className="text-xs font-semibold text-brand-green hover:underline">
                Request a new reset link
              </Link>
            </div>
          )}
          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
              New Password *
              <div className="relative flex items-center">
                <input
                  required
                  type={showPassword ? 'text' : 'password'}
                  minLength={8}
                  maxLength={128}
                  autoComplete="new-password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Minimum 8 characters"
                  className="w-full rounded-md border border-border-control pl-3 pr-10 py-2.5 text-sm font-normal focus:border-brand-green"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute right-0.5 inline-flex items-center justify-center w-10 h-10 rounded-md text-ink-subtle hover:text-ink cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </label>
            <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
              Confirm New Password *
              <input
                required
                type={showPassword ? 'text' : 'password'}
                minLength={8}
                maxLength={128}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Re-enter new password"
                className="rounded-md border border-border-control px-3 py-2.5 text-sm font-normal focus:border-brand-green"
              />
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="w-full h-11 rounded-md bg-brand-green text-white text-sm font-semibold hover:bg-brand-green-hover disabled:bg-surface-disabled disabled:text-ink-disabled disabled:border-border-disabled cursor-pointer"
            >
              {submitting ? 'Updating...' : 'Update Password'}
            </button>
          </form>
          <div className="pt-4 border-t border-border-hairline text-center text-xs text-ink-muted">
            <Link to="/login" className="font-semibold text-brand-green hover:underline">
              Back to Sign In
            </Link>
          </div>
        </>
      )}
    </AuthCardShell>
  );
}

/* ==================== VERIFY EMAIL (/verify-email) ==================== */
export function VerifyEmailPage() {
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const { user, refreshSession } = useAuth();
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState('Verifying your email address...');

  useEffect(() => {
    if (!token) {
      setStatus('error');
      setMessage('Missing verification token.');
      return;
    }
    let active = true;
    (async () => {
      const res = await apiRequest<{ ok: boolean; message: string }>('/api/auth/verify-email', {
        method: 'POST',
        body: { token },
      });
      if (!active) return;
      if (res.ok) {
        await refreshSession();
        setStatus('success');
        setMessage(res.data?.message ?? 'Email address verified successfully.');
      } else {
        setStatus('error');
        setMessage(res.error ?? 'Verification link is invalid or has expired.');
      }
    })();
    return () => {
      active = false;
    };
  }, [token, refreshSession]);

  return (
    <AuthCardShell
      title="Email Verification"
      subtitle="Confirming your institutional member email address"
    >
      <RouteSeo title="Verify Email | Xaladhalay Institute" noIndex />
      <div className="flex flex-col items-center text-center gap-4 py-2" role="status" aria-live="polite">
        {status === 'loading' ? (
          <Loader2 className="w-10 h-10 text-brand-green animate-spin" aria-hidden="true" />
        ) : status === 'error' ? (
          <AlertCircle className="w-10 h-10 text-status-danger" aria-hidden="true" />
        ) : (
          <MailCheck className="w-10 h-10 text-brand-green" aria-hidden="true" />
        )}
        <p className="text-sm text-ink-muted">{message}</p>
        <Link
          to={user ? '/dashboard' : '/login'}
          className="inline-flex items-center justify-center px-5 py-2.5 rounded-md bg-brand-green text-white text-sm font-semibold hover:bg-brand-green-hover"
        >
          {user ? 'Go to Dashboard' : 'Proceed to Sign In'}
        </Link>
      </div>
    </AuthCardShell>
  );
}
