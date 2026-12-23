import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, ShieldCheck } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { RouteSeo } from '../../components/RouteSeo';
import { AlertBanner, BrandAccentBar } from '../../components/ui/InstitutionalUI';

import { useAuth } from '../../context/AuthContext';

export function AdminLoginPage() {
  const { user, loading: authLoading, isAdminTier } = useAuth();
  const { db, needsAdminSetup, login, setupSuperAdmin } = usePlatform();
  const navigate = useNavigate();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showForgotInfo, setShowForgotInfo] = useState(false);

  if (!authLoading && user && isAdminTier) {
    return <Navigate to="/admin" replace />;
  }

  if (!authLoading && user && !isAdminTier) {
    return (
      <div className="min-h-screen bg-surface-muted flex items-center justify-center p-4">
        <RouteSeo title="403 Forbidden | Admin Portal" noIndex />
        <div className="max-w-md w-full bg-surface border border-border-hairline rounded-lg overflow-hidden shadow-xs text-center">
          <BrandAccentBar />
          <div className="p-8 flex flex-col items-center gap-4">
            <ShieldCheck className="w-10 h-10 text-status-danger" />
            <h1 className="font-headline text-xl font-bold text-ink">403 — Administrators Only</h1>
            <p className="text-sm text-ink-muted">
              You are signed in as <strong>{user.email}</strong> ({user.roleName}). Ordinary member accounts cannot enter the Administration Portal.
            </p>
            <div className="flex gap-2.5">
              <Link to="/dashboard" className="px-4 py-2 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover">
                Go to Dashboard
              </Link>
              <Link to="/" className="px-4 py-2 rounded-md border border-border-control text-xs font-semibold text-ink hover:bg-surface-muted">
                Public Site
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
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
    <div className="min-h-screen bg-surface-muted flex flex-col justify-center items-center p-4 sm:p-6">
      <RouteSeo title="Admin Sign In | Xaladhalay Institute" noIndex />
      <div className="w-full max-w-md flex flex-col gap-6">
        <div className="flex flex-col items-center text-center gap-3">
          <BrandLogo
            eager
            className="w-14 h-14 rounded-md border border-border-hairline bg-surface p-1"
            fallbackTextClassName="text-base font-bold tracking-tight"
          />
          <div>
            <h1 className="font-headline text-2xl font-bold text-ink">
              {needsAdminSetup ? 'Initialize Admin Portal' : 'Administration Sign In'}
            </h1>
            <p className="text-sm text-ink-subtle mt-1">
              {db.siteSettings.institutionName}
            </p>
          </div>
        </div>

        <div className="bg-surface border border-border-hairline rounded-lg overflow-hidden shadow-xs">
          <BrandAccentBar />
          <div className="p-6 sm:p-8 flex flex-col gap-5">
            {needsAdminSetup && (
              <div className="rounded-md bg-brand-green-tint border border-brand-green/30 p-3.5 text-xs text-ink leading-relaxed flex gap-2.5">
                <ShieldCheck className="w-4 h-4 shrink-0 mt-0.5 text-brand-green" aria-hidden="true" />
                <span>
                  First-run setup: create the initial <strong>Super Admin</strong> account to lock and manage the portal. Public admin registration is disabled once configured.
                </span>
              </div>
            )}

            {error && <AlertBanner tone="danger">{error}</AlertBanner>}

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
                    className="rounded-md border border-border-control px-3 py-2.5 text-sm font-normal focus:border-brand-green"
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
                  className="rounded-md border border-border-control px-3 py-2.5 text-sm font-normal focus:border-brand-green"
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
                    className="w-full rounded-md border border-border-control pl-3 pr-10 py-2.5 text-sm font-normal focus:border-brand-green"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((p) => !p)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                    className="absolute right-0.5 inline-flex items-center justify-center w-10 h-10 rounded-md text-ink-subtle hover:text-ink cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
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
                    className="rounded-md border border-border-control px-3 py-2.5 text-sm font-normal focus:border-brand-green"
                  />
                </label>
              )}

              {!needsAdminSetup && (
                <div className="flex items-center justify-end">
                  <button
                    type="button"
                    onClick={() => setShowForgotInfo((p) => !p)}
                    className="text-xs font-medium text-brand-green hover:underline cursor-pointer"
                  >
                    Forgot password?
                  </button>
                </div>
              )}

              {showForgotInfo && (
                <p className="text-xs text-ink-subtle bg-surface-muted rounded-md p-3 border border-border-hairline">
                  Contact the institute’s Super Administrator to reset your credentials or update your password from <strong>User Management</strong>.
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="mt-1 w-full inline-flex items-center justify-center gap-2 h-11 rounded-md bg-brand-green text-white text-sm font-semibold hover:bg-brand-green-hover disabled:bg-surface-disabled disabled:text-ink-disabled disabled:border-border-disabled transition-colors cursor-pointer"
              >
                <Lock className="w-4 h-4" aria-hidden="true" />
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
