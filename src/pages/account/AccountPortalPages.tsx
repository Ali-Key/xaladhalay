import { useEffect, useRef, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Camera,
  CheckCircle2,
  KeyRound,
  LayoutDashboard,
  LogOut,
  Settings,
  ShieldCheck,
  Trash2,
  User,
  ExternalLink,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePlatform } from '../../context/PlatformContext';
import { apiRequest, setMemoryToken } from '../../services/api';
import type { AppUser, SessionEntry, UserActivityEntry } from '../../types/auth';
import { formatDateShort } from '../../utils/security';
import { RouteSeo } from '../../components/RouteSeo';
import { AlertBanner, BrandAccentBar } from '../../components/ui/InstitutionalUI';
import { UserAvatar } from '../../components/ui/UserAvatar';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { StatusBadge } from '../../components/admin/AdminPrimitives';

const ACCOUNT_NAV = [
  { label: 'Overview', to: '/dashboard', icon: LayoutDashboard, exact: true },
  { label: 'My Profile', to: '/dashboard/profile', icon: User },
  { label: 'Security & Password', to: '/dashboard/security', icon: KeyRound },
  { label: 'Account Settings', to: '/dashboard/settings', icon: Settings },
];

export function AccountLayout() {
  const { user, loading, logout } = useAuth();
  const { db } = usePlatform();
  const location = useLocation();
  const navigate = useNavigate();

  if (loading) {
    return (
      <div className="min-h-screen bg-surface-muted flex items-center justify-center p-6 text-sm text-ink-muted">
        Loading your account...
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const activeNav = ACCOUNT_NAV.find((n) =>
    n.exact ? location.pathname === n.to : location.pathname.startsWith(n.to)
  );

  const handleLogout = async () => {
    await logout();
    navigate('/', { replace: true });
  };

  return (
    <div className="min-h-screen bg-surface-muted flex flex-col">
      <RouteSeo title={`${activeNav?.label ?? 'Member Dashboard'} | Xaladhalay Institute`} noIndex />
      <a
        href="#account-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2.5 focus:rounded-md focus:bg-brand-green focus:text-white focus:text-sm focus:font-semibold focus:shadow-lg"
      >
        Skip to main content
      </a>
      <BrandAccentBar />
      <header className="bg-surface border-b border-border-hairline px-4 sm:px-6 h-[68px] flex items-center justify-between gap-4">
        <Link to="/" className="flex items-center gap-2.5 min-w-0">
          <BrandLogo
            eager
            className="w-9 h-9 rounded-sm border border-border-hairline bg-surface p-0.5"
          />
          <div className="min-w-0">
            <p className="font-headline text-sm font-bold text-ink truncate">
              {db.siteSettings.shortName}
            </p>
            <p className="text-xs font-medium text-brand-green truncate">Member Account</p>
          </div>
        </Link>

        <div className="flex items-center gap-3 shrink-0">
          <Link
            to="/"
            className="hidden sm:inline-flex items-center gap-1.5 text-xs font-medium text-ink-muted hover:text-brand-green"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            Public Site
          </Link>
          <div className="flex items-center gap-2 pl-3 border-l border-border-hairline">
            <UserAvatar src={user.avatarUrl} name={user.fullName} size="sm" />
            <div className="hidden md:block leading-tight">
              <p className="text-xs font-semibold text-ink">{user.fullName}</p>
              <p className="text-xs text-ink-subtle">{user.roleName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-border-control text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Sign Out</span>
          </button>
        </div>
      </header>

      <div className="max-w-6xl w-full mx-auto flex-1 px-4 sm:px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <aside
          aria-label="Member dashboard navigation"
          className="lg:col-span-3 bg-surface border border-border-hairline rounded-lg p-3 flex flex-row lg:flex-col gap-1 overflow-x-auto"
        >
          {ACCOUNT_NAV.map((item) => {
            const Icon = item.icon;
            const active = item.exact
              ? location.pathname === item.to
              : location.pathname.startsWith(item.to);
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={active ? 'page' : undefined}
                className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md text-xs font-semibold whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-brand-green-tint text-brand-green border border-brand-green/30'
                    : 'text-ink-subtle hover:bg-surface-muted hover:text-ink border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </aside>

        <main id="account-main-content" tabIndex={-1} className="lg:col-span-9 min-w-0 focus:outline-none">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

/* ==================== USER DASHBOARD OVERVIEW (/dashboard) ==================== */
export function AccountDashboardPage() {
  const { user } = useAuth();
  const [activity, setActivity] = useState<UserActivityEntry[]>([]);
  const [loadingActivity, setLoadingActivity] = useState(true);
  const [activityError, setActivityError] = useState<string | null>(null);

  const loadDashboardActivity = async () => {
    setLoadingActivity(true);
    setActivityError(null);
    try {
      const res = await apiRequest<{ activity: UserActivityEntry[] }>('/api/profile/activity');
      if (res.ok && res.data) {
        setActivity(res.data.activity.slice(0, 6));
      } else {
        setActivityError(res.error ?? 'Unable to load recent account activity.');
      }
    } finally {
      setLoadingActivity(false);
    }
  };

  useEffect(() => {
    void loadDashboardActivity();
  }, []);

  if (!user) return null;

  const fields = [user.fullName, user.username, user.phone, user.country, user.city, user.organization, user.position, user.bio, user.avatarUrl];
  const completed = fields.filter(Boolean).length;
  const pct = Math.round((completed / fields.length) * 100);

  return (
    <div className="flex flex-col gap-6">
      <div className="bg-surface border border-border-hairline rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
        <div className="flex items-center gap-4 min-w-0">
          <UserAvatar src={user.avatarUrl} name={user.fullName} size="lg" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-headline text-xl sm:text-2xl font-bold text-ink truncate">
                {user.fullName}
              </h1>
              <StatusBadge status={user.status} />
            </div>
            <p className="text-sm text-ink-muted truncate">{user.email}</p>
            <p className="text-xs text-ink-subtle mt-1">
              @{user.username} · {user.roleName} · Member since {formatDateShort(user.createdAt)}
            </p>
          </div>
        </div>
        <Link
          to="/dashboard/profile"
          className="inline-flex items-center justify-center px-4 py-2.5 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover whitespace-nowrap"
        >
          Edit Profile
        </Link>
      </div>

      {!user.emailVerified && (
        <AlertBanner tone="warning" title="Email verification pending">
          Your email address has not yet been verified. Visit{' '}
          <Link to="/dashboard/settings" className="underline font-semibold">
            Account Settings
          </Link>{' '}
          to review your verification status.
        </AlertBanner>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-surface border border-border-hairline rounded-lg p-5">
          <p className="text-xs font-medium text-ink-subtle">Profile Completion</p>
          <p className="text-2xl font-bold text-ink tabular-nums mt-1">{pct}%</p>
          <progress
            value={pct}
            max={100}
            aria-label={`Profile completion ${pct} percent`}
            className="profile-progress mt-3 w-full h-2 block"
          />
        </div>
        <div className="bg-surface border border-border-hairline rounded-lg p-5">
          <p className="text-xs font-medium text-ink-subtle">Account Role</p>
          <p className="text-xl font-bold text-ink mt-1">{user.roleName}</p>
          <p className="text-xs text-ink-muted mt-2">
            {user.isAdminTier ? 'Authorised institutional role' : 'Personal member account'}
          </p>
        </div>
        <div className="bg-surface border border-border-hairline rounded-lg p-5">
          <p className="text-xs font-medium text-ink-subtle">Last Sign In</p>
          <p className="text-lg font-bold text-ink mt-1">
            {user.lastLoginAt ? formatDateShort(user.lastLoginAt) : 'First session'}
          </p>
          <p className="text-xs text-ink-muted mt-2">
            Email: {user.emailVerified ? 'Verified' : 'Unverified'}
          </p>
        </div>
      </div>

      <div className="bg-surface border border-border-hairline rounded-lg p-6 flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-ink">Recent Account Activity</h2>
          <Link to="/dashboard/security" className="text-xs font-semibold text-brand-green hover:underline">
            View Security Settings
          </Link>
        </div>
        {loadingActivity ? (
          <p className="text-xs text-ink-muted" role="status">Loading recent account activity…</p>
        ) : activityError ? (
          <AlertBanner tone="danger">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>{activityError}</span>
              <button
                type="button"
                onClick={() => void loadDashboardActivity()}
                className="font-semibold underline hover:no-underline cursor-pointer"
              >
                Retry
              </button>
            </div>
          </AlertBanner>
        ) : activity.length === 0 ? (
          <p className="text-xs text-ink-subtle">No recent account events recorded yet.</p>
        ) : (
          <ul className="divide-y divide-border-hairline text-xs">
            {activity.map((item) => (
              <li key={item.id} className="py-2.5 flex items-start justify-between gap-4">
                <span className="text-ink">{item.summary}</span>
                <span className="text-ink-subtle tabular-nums shrink-0">
                  {formatDateShort(item.timestamp)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/* ==================== EDIT PROFILE (/dashboard/profile & /admin/profile) ==================== */
export function AccountProfilePage({ embedded = false }: { embedded?: boolean }) {
  const { user, setUser } = useAuth();
  const { notify } = usePlatform();
  const fileRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState({
    fullName: user?.fullName ?? '',
    username: user?.username ?? '',
    phone: user?.phone ?? '',
    country: user?.country ?? '',
    city: user?.city ?? '',
    organization: user?.organization ?? '',
    position: user?.position ?? '',
    bio: user?.bio ?? '',
  });
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    setForm({
      fullName: user.fullName,
      username: user.username,
      phone: user.phone,
      country: user.country,
      city: user.city,
      organization: user.organization,
      position: user.position,
      bio: user.bio,
    });
  }, [user]);

  if (!user) return null;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    setSaving(true);
    try {
      const res = await apiRequest<{ user: AppUser; message: string }>('/api/profile', {
        method: 'PATCH',
        body: form,
      });
      if (!res.ok || !res.data) {
        setError(res.error ?? 'Failed to save profile.');
        return;
      }
      setUser(res.data.user);
      setSuccess(res.data.message);
      notify('Profile saved', 'Your profile updates have been stored.');
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setError(null);
    setSuccess(null);
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      setError('Profile photograph must be JPEG, PNG, or WebP.');
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setError('Profile photograph must be 2 MB or smaller.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      setUploading(true);
      try {
        const res = await apiRequest<{ user: AppUser; message: string }>('/api/profile/avatar', {
          method: 'POST',
          body: { dataUrl },
        });
        if (!res.ok || !res.data) {
          setError(res.error ?? 'Failed to upload profile photo.');
          return;
        }
        setUser(res.data.user);
        setSuccess(res.data.message);
      } finally {
        setUploading(false);
      }
    };
    reader.readAsDataURL(file);
  };

  const handlePhotoRemove = async () => {
    setError(null);
    setSuccess(null);
    setUploading(true);
    try {
      const res = await apiRequest<{ user: AppUser; message: string }>('/api/profile/avatar', {
        method: 'DELETE',
      });
      if (res.ok && res.data) {
        setUser(res.data.user);
        setSuccess(res.data.message);
      } else {
        setError(res.error ?? 'Failed to remove photo.');
      }
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        {embedded ? (
          <h2 className="font-headline text-xl font-bold text-ink">My Profile</h2>
        ) : (
          <h1 className="font-headline text-2xl font-bold text-ink">My Profile</h1>
        )}
        <p className="text-sm text-ink-muted mt-1">
          Manage your personal information and profile photograph.
        </p>
      </div>

      {error && <AlertBanner tone="danger">{error}</AlertBanner>}
      {success && <AlertBanner tone="success">{success}</AlertBanner>}

      <div className="bg-surface border border-border-hairline rounded-lg p-6 flex flex-col sm:flex-row sm:items-center gap-5">
        <UserAvatar src={user.avatarUrl} name={user.fullName} size="xl" />
        <div className="flex flex-col gap-2">
          <h2 className="text-sm font-semibold text-ink">Profile Photograph</h2>
          <p className="text-xs text-ink-muted">JPEG, PNG, or WebP up to 2 MB.</p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handlePhotoUpload}
              className="hidden"
            />
            <button
              type="button"
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-border-control bg-surface text-xs font-semibold text-ink hover:bg-surface-muted disabled:bg-surface-disabled disabled:text-ink-disabled disabled:border-border-disabled cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
              {uploading ? 'Uploading...' : 'Upload Photo'}
            </button>
            {user.avatarUrl && (
              <button
                type="button"
                disabled={uploading}
                onClick={handlePhotoRemove}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-status-danger/30 text-xs font-semibold text-status-danger hover:bg-status-danger-bg disabled:bg-surface-disabled disabled:text-ink-disabled disabled:border-border-disabled cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </button>
            )}
          </div>
        </div>
      </div>

      <form
        onSubmit={handleSave}
        className="bg-surface border border-border-hairline rounded-lg p-6 flex flex-col gap-4 text-xs"
      >
        <h2 className="text-sm font-semibold text-ink border-b border-border-hairline pb-3">
          Personal Information
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <label className="flex flex-col gap-1 font-semibold text-ink">
            Full Name *
            <input
              required
              minLength={2}
              maxLength={120}
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="rounded-md border border-border-control px-3 py-2 text-sm font-normal focus:border-brand-green"
            />
          </label>
          <label className="flex flex-col gap-1 font-semibold text-ink">
            Username *
            <input
              required
              minLength={3}
              maxLength={32}
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value })}
              className="rounded-md border border-border-control px-3 py-2 text-sm font-normal focus:border-brand-green"
            />
          </label>
          <label className="flex flex-col gap-1 font-semibold text-ink">
            Phone Number
            <input
              maxLength={30}
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="+252 ..."
              className="rounded-md border border-border-control px-3 py-2 text-sm font-normal focus:border-brand-green"
            />
          </label>
          <label className="flex flex-col gap-1 font-semibold text-ink">
            Email Address (read-only here)
            <input
              readOnly
              value={user.email}
              className="rounded-md border border-border-disabled bg-surface-muted px-3 py-2 text-sm font-normal text-ink-muted"
            />
          </label>
          <label className="flex flex-col gap-1 font-semibold text-ink">
            Country
            <input
              maxLength={80}
              value={form.country}
              onChange={(e) => setForm({ ...form, country: e.target.value })}
              placeholder="Somalia"
              className="rounded-md border border-border-control px-3 py-2 text-sm font-normal focus:border-brand-green"
            />
          </label>
          <label className="flex flex-col gap-1 font-semibold text-ink">
            City
            <input
              maxLength={80}
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              placeholder="Mogadishu"
              className="rounded-md border border-border-control px-3 py-2 text-sm font-normal focus:border-brand-green"
            />
          </label>
          <label className="flex flex-col gap-1 font-semibold text-ink">
            Organisation / Institution
            <input
              maxLength={160}
              value={form.organization}
              onChange={(e) => setForm({ ...form, organization: e.target.value })}
              className="rounded-md border border-border-control px-3 py-2 text-sm font-normal focus:border-brand-green"
            />
          </label>
          <label className="flex flex-col gap-1 font-semibold text-ink">
            Professional Position
            <input
              maxLength={120}
              value={form.position}
              onChange={(e) => setForm({ ...form, position: e.target.value })}
              className="rounded-md border border-border-control px-3 py-2 text-sm font-normal focus:border-brand-green"
            />
          </label>
        </div>

        <label className="flex flex-col gap-1 font-semibold text-ink">
          Biography / Description
          <textarea
            rows={4}
            maxLength={1500}
            value={form.bio}
            onChange={(e) => setForm({ ...form, bio: e.target.value })}
            placeholder="Share a brief professional or academic background..."
            className="rounded-md border border-border-control px-3 py-2 text-sm font-normal focus:border-brand-green"
          />
        </label>

        <div className="pt-3 border-t border-border-hairline flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-ink-subtle">
            Role: <strong className="text-ink">{user.roleName}</strong> · Registered{' '}
            {formatDateShort(user.createdAt)} · Status:{' '}
            <strong className="capitalize text-ink">{user.status}</strong>
          </p>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover disabled:bg-surface-disabled disabled:text-ink-disabled disabled:border-border-disabled cursor-pointer"
          >
            <CheckCircle2 className="w-4 h-4" />
            {saving ? 'Saving...' : 'Save Profile Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ==================== SECURITY & PASSWORD (/dashboard/security & /admin/security) ==================== */
export function AccountSecurityPage({ embedded = false }: { embedded?: boolean }) {
  const { notify } = usePlatform();
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [sessions, setSessions] = useState<SessionEntry[]>([]);
  const [activity, setActivity] = useState<UserActivityEntry[]>([]);
  const [loadingSecurity, setLoadingSecurity] = useState(true);
  const [securityError, setSecurityError] = useState<string | null>(null);

  const loadSecurity = async () => {
    setLoadingSecurity(true);
    setSecurityError(null);
    try {
      const res = await apiRequest<{ sessions: SessionEntry[]; activity: UserActivityEntry[] }>(
        '/api/profile/activity'
      );
      if (res.ok && res.data) {
        setSessions(res.data.sessions);
        setActivity(res.data.activity);
      } else {
        setSecurityError(res.error ?? 'Unable to load active sessions and account activity.');
      }
    } finally {
      setLoadingSecurity(false);
    }
  };

  useEffect(() => {
    void loadSecurity();
  }, []);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    if (newPassword !== confirmPassword) {
      setError('New passwords do not match.');
      return;
    }
    setSaving(true);
    try {
      const res = await apiRequest<{ ok: boolean; token?: string; message: string }>(
        '/api/profile/change-password',
        {
          method: 'POST',
          body: { currentPassword, newPassword },
        }
      );
      if (!res.ok || !res.data) {
        setError(res.error ?? 'Password update failed.');
        return;
      }
      if (res.data.token) setMemoryToken(res.data.token);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setSuccess(res.data.message);
      notify('Password updated', 'Other active sessions have been signed out.');
      await loadSecurity();
    } finally {
      setSaving(false);
    }
  };

  const revokeSession = async (id: string) => {
    const res = await apiRequest(`/api/profile/sessions/${encodeURIComponent(id)}`, {
      method: 'DELETE',
    });
    if (res.ok) {
      await loadSecurity();
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        {embedded ? (
          <h2 className="font-headline text-xl font-bold text-ink">Security &amp; Password</h2>
        ) : (
          <h1 className="font-headline text-2xl font-bold text-ink">Security &amp; Password</h1>
        )}
        <p className="text-sm text-ink-muted mt-1">
          Update your password, review active sessions, and inspect recent account activity.
        </p>
      </div>

      {error && <AlertBanner tone="danger">{error}</AlertBanner>}
      {success && <AlertBanner tone="success">{success}</AlertBanner>}

      <form
        onSubmit={handlePasswordChange}
        className="bg-surface border border-border-hairline rounded-lg p-6 flex flex-col gap-4 text-xs"
      >
        <div className="flex items-center gap-2 border-b border-border-hairline pb-3">
          <ShieldCheck className="w-4 h-4 text-brand-green" />
          <h2 className="text-sm font-semibold text-ink">Change Password</h2>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <label className="flex flex-col gap-1 font-semibold text-ink">
            Current Password *
            <input
              required
              type="password"
              maxLength={128}
              autoComplete="current-password"
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="rounded-md border border-border-control px-3 py-2 text-sm font-normal focus:border-brand-green"
            />
          </label>
          <label className="flex flex-col gap-1 font-semibold text-ink">
            New Password *
            <input
              required
              type="password"
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimum 8 characters"
              className="rounded-md border border-border-control px-3 py-2 text-sm font-normal focus:border-brand-green"
            />
          </label>
          <label className="flex flex-col gap-1 font-semibold text-ink">
            Confirm New Password *
            <input
              required
              type="password"
              minLength={8}
              maxLength={128}
              autoComplete="new-password"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              className="rounded-md border border-border-control px-3 py-2 text-sm font-normal focus:border-brand-green"
            />
          </label>
        </div>
        <div>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2.5 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover disabled:bg-surface-disabled disabled:text-ink-disabled disabled:border-border-disabled cursor-pointer"
          >
            {saving ? 'Updating...' : 'Update Password'}
          </button>
        </div>
      </form>

      <div className="bg-surface border border-border-hairline rounded-lg p-6 flex flex-col gap-4">
        <h2 className="text-sm font-semibold text-ink">Active Sessions</h2>
        {loadingSecurity ? (
          <p className="text-xs text-ink-muted" role="status">Loading active sessions…</p>
        ) : securityError ? (
          <AlertBanner tone="danger">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>{securityError}</span>
              <button
                type="button"
                onClick={() => void loadSecurity()}
                className="font-semibold underline hover:no-underline cursor-pointer"
              >
                Retry
              </button>
            </div>
          </AlertBanner>
        ) : sessions.length === 0 ? (
          <p className="text-xs text-ink-subtle">No active browser sessions found.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-xs">
              <thead className="bg-surface-subtle border-b border-border-hairline text-ink-muted">
                <tr>
                  <th className="px-3 py-2.5 font-semibold">Device / Browser</th>
                  <th className="px-3 py-2.5 font-semibold">Started</th>
                  <th className="px-3 py-2.5 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline">
                {sessions.map((s) => (
                  <tr key={s.id}>
                    <td className="px-3 py-2.5">
                      <p className="text-ink font-medium truncate max-w-xs">
                        {s.userAgent || 'Browser session'}
                      </p>
                      <p className="text-xs text-ink-subtle font-mono">{s.ipAddress}</p>
                    </td>
                    <td className="px-3 py-2.5 text-ink-muted tabular-nums">
                      {formatDateShort(s.createdAt)}
                    </td>
                    <td className="px-3 py-2.5">
                      {s.isCurrent ? (
                        <span className="text-brand-green font-semibold">Current</span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void revokeSession(s.id)}
                          className="text-status-danger font-semibold hover:underline cursor-pointer"
                        >
                          Revoke
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="bg-surface border border-border-hairline rounded-lg p-6 flex flex-col gap-3">
        <h2 className="text-sm font-semibold text-ink">Account Activity</h2>
        {loadingSecurity ? (
          <p className="text-xs text-ink-muted" role="status">Loading account activity…</p>
        ) : securityError ? (
          <AlertBanner tone="danger">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span>{securityError}</span>
              <button
                type="button"
                onClick={() => void loadSecurity()}
                className="font-semibold underline hover:no-underline cursor-pointer"
              >
                Retry
              </button>
            </div>
          </AlertBanner>
        ) : activity.length === 0 ? (
          <p className="text-xs text-ink-subtle">No account activity recorded yet.</p>
        ) : (
          <ul className="divide-y divide-border-hairline text-xs">
            {activity.map((item) => (
              <li key={item.id} className="py-2.5 flex items-start justify-between gap-4">
                <div>
                  <p className="text-ink">{item.summary}</p>
                  <p className="text-xs text-ink-subtle capitalize">
                    {item.action.replace(/_/g, ' ')}
                  </p>
                </div>
                <span className="text-ink-subtle tabular-nums shrink-0">
                  {formatDateShort(item.timestamp)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

/* ==================== ACCOUNT SETTINGS (/dashboard/settings & /admin/account-settings) ==================== */
export function AccountSettingsPage({ embedded = false }: { embedded?: boolean }) {
  const { user, setUser, logout } = useAuth();
  const navigate = useNavigate();
  const [newEmail, setNewEmail] = useState(user?.email ?? '');
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!user) return null;

  const handleEmailChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setMessage(null);
    setSaving(true);
    try {
      const res = await apiRequest<{ user: AppUser; message: string }>('/api/profile', {
        method: 'PATCH',
        body: {
          fullName: user.fullName,
          username: user.username,
          phone: user.phone,
          country: user.country,
          city: user.city,
          organization: user.organization,
          position: user.position,
          bio: user.bio,
          email: newEmail,
        },
      });
      if (!res.ok || !res.data) {
        setError(res.error ?? 'Failed to request email change.');
        return;
      }
      setUser(res.data.user);
      setMessage(res.data.message);
    } finally {
      setSaving(false);
    }
  };

  const handleResendVerification = async () => {
    setError(null);
    setMessage(null);
    const res = await apiRequest<{ ok: boolean; message: string }>(
      '/api/profile/request-email-verification',
      { method: 'POST' }
    );
    if (res.ok && res.data) setMessage(res.data.message);
    else setError(res.error ?? 'Failed to prepare verification token.');
  };

  return (
    <div className="flex flex-col gap-6">
      <div>
        {embedded ? (
          <h2 className="font-headline text-xl font-bold text-ink">Account Settings</h2>
        ) : (
          <h1 className="font-headline text-2xl font-bold text-ink">Account Settings</h1>
        )}
        <p className="text-sm text-ink-muted mt-1">
          Manage your email address, verification state, and session preferences.
        </p>
      </div>

      {error && <AlertBanner tone="danger">{error}</AlertBanner>}
      {message && <AlertBanner tone="info">{message}</AlertBanner>}

      <div className="bg-surface border border-border-hairline rounded-lg p-6 flex flex-col gap-4 text-xs">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-hairline pb-3">
          <h2 className="text-sm font-semibold text-ink">Email Address &amp; Verification</h2>
          <StatusBadge status={user.emailVerified ? 'active' : 'draft'} />
        </div>
        <p className="text-ink-muted">
          Current email: <strong className="text-ink">{user.email}</strong>{' '}
          ({user.emailVerified ? 'Verified' : 'Pending verification'})
        </p>
        {user.pendingEmail && (
          <AlertBanner tone="warning">
            Email change pending verification: <strong>{user.pendingEmail}</strong>
          </AlertBanner>
        )}
        <form onSubmit={handleEmailChange} className="flex flex-col sm:flex-row sm:items-end gap-3 pt-1">
          <label className="flex-1 flex flex-col gap-1 text-xs font-semibold text-ink">
            New Email Address
            <input
              required
              type="email"
              maxLength={254}
              autoComplete="email"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="name@xaladhalay.so"
              className="w-full rounded-md border border-border-control px-3 py-2 text-sm font-normal focus:border-brand-green"
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="px-4 h-10 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover disabled:bg-surface-disabled disabled:text-ink-disabled disabled:border-border-disabled cursor-pointer whitespace-nowrap"
          >
            {saving ? 'Requesting...' : 'Request Email Change'}
          </button>
        </form>
        {!user.emailVerified && (
          <div>
            <button
              type="button"
              onClick={() => void handleResendVerification()}
              className="text-xs font-semibold text-brand-green hover:underline cursor-pointer"
            >
              Prepare Verification Link
            </button>
          </div>
        )}
      </div>

      <div className="bg-surface border border-border-hairline rounded-lg p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-ink">Sign Out</h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Revoke your current browser session and return to the public website.
          </p>
        </div>
        <button
          type="button"
          onClick={async () => {
            await logout();
            navigate('/', { replace: true });
          }}
          className="px-4 py-2 rounded-md border border-status-danger/40 text-status-danger text-xs font-semibold hover:bg-status-danger-bg cursor-pointer whitespace-nowrap"
        >
          Sign Out Now
        </button>
      </div>
    </div>
  );
}
