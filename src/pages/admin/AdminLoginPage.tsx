import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, ArrowLeft, ShieldCheck } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import { SafeImage } from '../../components/SafeImage';

export function AdminLoginPage() {
  const { db, currentUser, needsAdminSetup, login, setupSuperAdmin } = usePlatform();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForgotInfo, setShowForgotInfo] = useState(false);

  if (currentUser) {
    return <Navigate to="/admin" replace />;
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (needsAdminSetup) {
        if (fullName.trim().length < 2) {
          setError('Please enter your full name.');
          return;
        }
        if (password !== confirmPassword) {
          setError('Passwords do not match.');
          return;
        }
        const res = await setupSuperAdmin(fullName, email, password);
        if (!res.ok) {
          setError(res.error ?? 'Setup failed.');
          return;
        }
      } else {
        const res = await login(email, password);
        if (!res.ok) {
          setError(res.error ?? 'Sign-in failed.');
          return;
        }
      }
      navigate('/admin', { replace: true });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg-page flex flex-col justify-center items-center p-4 sm:p-6">
      <div className="w-full max-w-md flex flex-col gap-6">
        <div className="flex flex-col items-center text-center gap-3">
          <SafeImage
            src={db.siteSettings.logoUrl}
            alt="Xaladhalay Institute Emblem"
            className="w-14 h-14 object-contain rounded-md border border-border-hairline bg-surface p-1"
            fallbackTitle="XI"
          />
          <div>
            <h1 className="font-headline text-2xl font-bold text-ink">
              {needsAdminSetup ? 'Initialize Admin Portal' : 'Administration Sign In'}
            </h1>
            <p className="text-sm text-ink-muted mt-1">
              {db.siteSettings.institutionName}
            </p>
          </div>
        </div>

        <div className="bg-surface border border-border-hairline rounded-lg shadow-xs p-6 sm:p-8 flex flex-col gap-5">
          {needsAdminSetup && (
            <div className="rounded-md bg-brand-blue-tint border border-brand-blue/25 p-3.5 text-xs text-brand-navy leading-relaxed flex gap-2.5">
              <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-brand-blue" />
              <span>
                First-run setup: create the initial <strong>Super Admin</strong> account to lock and manage the portal. Public admin registration is disabled once configured.
              </span>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-md bg-status-danger-bg border border-status-danger/25 px-3.5 py-2.5 text-xs font-medium text-status-danger"
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {needsAdminSetup && (
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
                Full Name
                <input
                  required
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Administrator name"
                  className="rounded-md border border-border-hairline px-3 py-2.5 text-sm font-normal focus:border-brand-green focus:ring-1 focus:ring-brand-green"
                />
              </label>
            )}

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
              Email Address
              <input
                required
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@xaladhalay.so"
                className="rounded-md border border-border-hairline px-3 py-2.5 text-sm font-normal focus:border-brand-green focus:ring-1 focus:ring-brand-green"
              />
            </label>

            <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
              Password
              <div className="relative flex items-center">
                <input
                  required
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={needsAdminSetup ? 'new-password' : 'current-password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={needsAdminSetup ? 'Minimum 8 characters' : 'Enter your password'}
                  className="w-full rounded-md border border-border-hairline pl-3 pr-10 py-2.5 text-sm font-normal focus:border-brand-green focus:ring-1 focus:ring-brand-green"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute right-0.5 inline-flex items-center justify-center w-10 h-10 rounded-md text-ink-subtle hover:text-ink cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" aria-hidden="true" /> : <Eye className="w-4 h-4" aria-hidden="true" />}
                </button>
              </div>
            </label>

            {needsAdminSetup && (
              <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
                Confirm Password
                <input
                  required
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Re-enter password"
                  className="rounded-md border border-border-hairline px-3 py-2.5 text-sm font-normal focus:border-brand-green focus:ring-1 focus:ring-brand-green"
                />
              </label>
            )}

            {!needsAdminSetup && (
              <div className="flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => setShowForgotInfo((p) => !p)}
                  className="text-xs font-medium text-brand-blue hover:underline cursor-pointer"
                >
                  Forgot password?
                </button>
              </div>
            )}

            {showForgotInfo && (
              <p className="text-xs text-ink-muted bg-surface-muted rounded-md p-3 border border-border-hairline">
                Contact the institute’s Super Administrator to reset your credentials or update your password from <strong>User Management</strong>.
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-1 w-full inline-flex items-center justify-center gap-2 h-11 rounded-md bg-brand-green text-white text-sm font-semibold hover:bg-brand-green-secondary disabled:opacity-60 transition-colors cursor-pointer"
            >
              <Lock className="w-4 h-4" />
              <span>
                {loading
                  ? 'Verifying...'
                  : needsAdminSetup
                  ? 'Create Super Admin & Enter Portal'
                  : 'Sign In to Dashboard'}
              </span>
            </button>
          </form>
        </div>

        <div className="text-center">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink-muted hover:text-brand-green"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Return to public website
          </Link>
        </div>
      </div>
    </div>
  );
}
