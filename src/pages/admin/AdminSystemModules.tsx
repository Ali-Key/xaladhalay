import { useEffect, useMemo, useRef, useState } from 'react';
import { Upload, Trash2, FileText, UserPlus, RotateCcw, Pencil, RefreshCw, X, Database } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import type { MediaAsset, SiteSettings, UserRole } from '../../types/platform';
import {
  formatBytes,
  formatDateShort,
  generateId,
  validateUploadFile,
} from '../../utils/security';
import { SafeImage } from '../../components/SafeImage';
import { BrandLogo } from '../../components/ui/BrandLogo';
import { AlertBanner } from '../../components/ui/InstitutionalUI';
import { AdminModal, ConfirmDialog, StatusBadge } from '../../components/admin/AdminPrimitives';

/* ==================== MEDIA LIBRARY (/admin/media) ==================== */
export function AdminMediaModule() {
  const { db, currentUser, can, addMediaAsset, updateMediaAsset, deleteMediaAsset, notify } = usePlatform();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [editing, setEditing] = useState<MediaAsset | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const categories = ['All', ...Array.from(new Set(db.mediaAssets.map((m) => m.category)))];
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return db.mediaAssets.filter((m) => {
      const mQ = !q || m.title.toLowerCase().includes(q) || m.fileName.toLowerCase().includes(q);
      const mC = category === 'All' || m.category === category;
      return mQ && mC;
    });
  }, [db.mediaAssets, query, category]);

  const handleUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const err = validateUploadFile(file);
    if (err) {
      notify('Upload rejected', err, 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      addMediaAsset({
        id: generateId('med'),
        title: file.name.replace(/\.[^.]+$/, ''),
        fileName: file.name,
        mimeType: file.type,
        sizeBytes: file.size,
        url: typeof reader.result === 'string' ? reader.result : '',
        category: file.type === 'application/pdf' ? 'Documents' : 'Uploads',
        altText: file.name,
        caption: '',
        uploadedAt: new Date().toISOString(),
        uploadedBy: currentUser?.fullName ?? 'Admin',
      });
    };
    reader.readAsDataURL(file);
  };

  const handleReplaceFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editing) return;
    const err = validateUploadFile(file);
    if (err) {
      notify('Replacement rejected', err, 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setEditing((prev) =>
        prev
          ? {
              ...prev,
              fileName: file.name,
              mimeType: file.type,
              sizeBytes: file.size,
              url: typeof reader.result === 'string' ? reader.result : prev.url,
            }
          : null
      );
    };
    reader.readAsDataURL(file);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search files..."
            aria-label="Search media files"
            className="rounded-md border border-border-control bg-surface px-3 py-2 text-xs"
          />
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            aria-label="Filter media by category"
            className="rounded-md border border-border-control bg-surface px-3 py-2 text-xs"
          >
            {categories.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover cursor-pointer">
          <Upload className="w-4 h-4" aria-hidden="true" /> Upload Image / PDF
          <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only" onChange={handleUpload} />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {filtered.map((asset) => (
          <div key={asset.id} className="bg-surface border border-border-hairline rounded-lg overflow-hidden flex flex-col justify-between">
            <div className="h-36 bg-surface-muted flex items-center justify-center overflow-hidden border-b border-border-hairline">
              {asset.mimeType.startsWith('image/') ? (
                <SafeImage src={asset.url} alt={asset.altText} className="w-full h-full object-cover" />
              ) : (
                <FileText className="w-10 h-10 text-brand-green/70" aria-hidden="true" />
              )}
            </div>
            <div className="p-3.5 flex flex-col gap-1.5">
              <p className="text-xs font-semibold text-ink truncate" title={asset.title}>{asset.title}</p>
              <p className="text-xs text-ink-subtle tabular-nums truncate">
                {formatBytes(asset.sizeBytes)} · {asset.category}
              </p>
              <div className="pt-2 border-t border-border-hairline flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditing({ ...asset })}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-green hover:underline cursor-pointer"
                >
                  <Pencil className="w-3 h-3" aria-hidden="true" /> Edit
                </button>
                {can('delete_content') && (
                  <button
                    type="button"
                    onClick={() => setDeletingId(asset.id)}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-status-danger hover:underline cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" aria-hidden="true" /> Delete
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {editing && (
        <AdminModal title="Edit Media Metadata & Replace File" onClose={() => setEditing(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (updateMediaAsset(editing)) setEditing(null);
            }}
            className="flex flex-col gap-3 text-xs"
          >
            <div className="flex items-center justify-between gap-3 rounded-md bg-surface-subtle border border-border-hairline p-3">
              <div className="min-w-0">
                <p className="font-semibold text-ink truncate">{editing.fileName}</p>
                <p className="text-xs text-ink-subtle tabular-nums">
                  {editing.mimeType} · {formatBytes(editing.sizeBytes)}
                </p>
              </div>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border-control bg-surface font-semibold text-ink hover:bg-surface-muted cursor-pointer shrink-0">
                <Upload className="w-3.5 h-3.5" aria-hidden="true" /> Replace
                <input type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="sr-only" onChange={handleReplaceFile} />
              </label>
            </div>
            <label className="flex flex-col gap-1 font-semibold">Title *
              <input required maxLength={160} value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 font-semibold">Category
                <input maxLength={60} value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
              </label>
              <label className="flex flex-col gap-1 font-semibold">Alt Text *
                <input required maxLength={200} value={editing.altText} onChange={(e) => setEditing({ ...editing, altText: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
              </label>
            </div>
            <label className="flex flex-col gap-1 font-semibold">Caption
              <textarea rows={2} maxLength={400} value={editing.caption} onChange={(e) => setEditing({ ...editing, caption: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-md border border-border-control font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-md bg-brand-green text-white font-semibold hover:bg-brand-green-hover cursor-pointer">Save Changes</button>
            </div>
          </form>
        </AdminModal>
      )}

      {deletingId && (
        <ConfirmDialog
          title="Delete Media Asset"
          message="Permanently delete this file from the Media Library? Any pages referencing it will fall back to the default placeholder."
          onCancel={() => setDeletingId(null)}
          onConfirm={() => {
            deleteMediaAsset(deletingId);
            setDeletingId(null);
          }}
        />
      )}
    </div>
  );
}

/* ==================== USER MANAGEMENT (/admin/users) ==================== */
export function AdminUsersModule() {
  const { db, currentUser, can, createStaffUser, updateUserRole } = usePlatform();
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    title: '',
    role: 'editor' as UserRole,
    password: '',
  });
  const [err, setErr] = useState<string | null>(null);

  if (!can('manage_users')) {
    return (
      <div className="bg-surface border border-border-hairline rounded-lg p-8 text-sm text-ink-muted">
        Access restricted to <strong>Super Administrators</strong>.
      </div>
    );
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErr(null);
    const res = await createStaffUser(form);
    if (!res.ok) {
      setErr(res.error ?? 'Failed to add user.');
      return;
    }
    setForm({ fullName: '', email: '', title: '', role: 'editor', password: '' });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      <form onSubmit={handleCreate} className="lg:col-span-5 bg-surface border border-border-hairline rounded-lg p-5 flex flex-col gap-3 text-xs">
        <h2 className="text-sm font-semibold text-ink">Add Authorised Staff Account</h2>
        {err && <p className="text-status-danger bg-status-danger-bg px-3 py-2 rounded">{err}</p>}
        <label className="flex flex-col gap-1 font-semibold">Full Name *
          <input required maxLength={120} autoComplete="name" value={form.fullName} onChange={(e) => setForm({ ...form, fullName: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
        </label>
        <label className="flex flex-col gap-1 font-semibold">Email *
          <input required maxLength={254} type="email" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
        </label>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="flex flex-col gap-1 font-semibold">Role
            <select value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value as UserRole })} className="rounded-md border border-border-control px-3 py-2 bg-surface font-normal">
              <option value="super_admin">Super Admin</option>
              <option value="editor">Editor</option>
              <option value="contributor">Contributor</option>
            </select>
          </label>
          <label className="flex flex-col gap-1 font-semibold">Initial Password *
            <input required type="password" minLength={8} maxLength={128} autoComplete="new-password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} placeholder="8–128 chars" className="rounded-md border border-border-control px-3 py-2 font-normal" />
          </label>
        </div>
        <button type="submit" className="mt-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-brand-green text-white font-semibold hover:bg-brand-green-hover cursor-pointer">
          <UserPlus className="w-4 h-4" /> Create Account
        </button>
      </form>

      <div className="lg:col-span-7 bg-surface border border-border-hairline rounded-lg overflow-x-auto">
        <p className="sm:hidden px-4 py-1.5 text-xs text-ink-muted border-b border-border-hairline bg-surface-subtle">Scroll horizontally to view all columns.</p>
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="bg-surface-subtle border-b border-border-hairline text-ink-muted">
            <tr>
              <th className="px-4 py-3 font-semibold">User</th>
              <th className="px-4 py-3 font-semibold">Role</th>
              <th className="px-4 py-3 font-semibold">State</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {db.profiles.map((u) => {
              const isSelf = u.id === currentUser?.id;
              return (
              <tr key={u.id}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-ink">
                    {u.fullName}{isSelf ? ' (You)' : ''}
                  </p>
                  <p className="text-xs text-ink-subtle">{u.email}</p>
                </td>
                <td className="px-4 py-3">
                  <select
                    disabled={isSelf}
                    aria-label={`Role for ${u.fullName}`}
                    value={u.role}
                    onChange={(e) => updateUserRole(u.id, e.target.value as UserRole, u.active)}
                    className="rounded border border-border-control px-2 py-1 bg-surface text-xs disabled:bg-surface-disabled disabled:text-ink-disabled disabled:border-border-disabled"
                  >
                    <option value="super_admin">Super Admin</option>
                    <option value="editor">Editor</option>
                    <option value="contributor">Contributor</option>
                  </select>
                </td>
                <td className="px-4 py-3">
                  <button
                    type="button"
                    disabled={isSelf}
                    aria-label={`Toggle active status for ${u.fullName}`}
                    onClick={() => updateUserRole(u.id, u.role, !u.active)}
                    className="cursor-pointer disabled:bg-surface-disabled disabled:text-ink-disabled disabled:border-border-disabled disabled:cursor-not-allowed"
                  >
                    <StatusBadge status={u.active ? 'active' : 'archived'} />
                  </button>
                </td>
              </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ==================== SITE SETTINGS (/admin/settings) ==================== */
const ALLOWED_LOGO_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const ALLOWED_LOGO_EXTS = ['.jpg', '.jpeg', '.png', '.webp'];
const MAX_LOGO_SIZE_BYTES = 2 * 1024 * 1024;

export function AdminSettingsModule() {
  const {
    db,
    can,
    updateSiteSettings,
    uploadSiteLogo,
    removeSiteLogo,
    createDatabaseBackup,
    resetDemoContent,
  } = usePlatform();

  const [form, setForm] = useState<SiteSettings>(db.siteSettings);
  const [formDirty, setFormDirty] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [confirmRemoveLogo, setConfirmRemoveLogo] = useState(false);

  const logoInputRef = useRef<HTMLInputElement>(null);
  const [stagedLogo, setStagedLogo] = useState<{ dataUrl: string; name: string; size: number } | null>(null);
  const [logoBusy, setLogoBusy] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [backupStatus, setBackupStatus] = useState<{ tone: 'success' | 'danger'; message: string } | null>(null);
  const [savingSettings, setSavingSettings] = useState(false);
  const [brandingError, setBrandingError] = useState<string | null>(null);
  const [brandingSuccess, setBrandingSuccess] = useState<string | null>(null);
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [settingsSuccess, setSettingsSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!formDirty) {
      setForm(db.siteSettings);
    }
  }, [db.siteSettings, formDirty]);

  if (!can('manage_settings')) {
    return (
      <div className="bg-surface border border-border-hairline rounded-lg p-8 text-sm text-ink-muted">
        Access restricted to <strong>Super Administrators</strong>.
      </div>
    );
  }

  const hasStoredLogo = Boolean(db.siteSettings.logoUrl);

  const updateField = <K extends keyof SiteSettings>(key: K, value: SiteSettings[K]) => {
    setFormDirty(true);
    setSettingsError(null);
    setSettingsSuccess(null);
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSelectLogo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBrandingError(null);
    setBrandingSuccess(null);

    const lowerName = file.name.toLowerCase();
    if (!ALLOWED_LOGO_TYPES.includes(file.type) || !ALLOWED_LOGO_EXTS.some((ext) => lowerName.endsWith(ext))) {
      setBrandingError('Institutional logo must be a PNG, JPG, JPEG, or WebP image.');
      return;
    }
    if (file.size <= 0) {
      setBrandingError('Selected image file is empty.');
      return;
    }
    if (file.size > MAX_LOGO_SIZE_BYTES) {
      setBrandingError('Institutional logo exceeds the 2 MB size limit.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (!result) {
        setBrandingError('Unable to read the selected image file.');
        return;
      }
      setStagedLogo({ dataUrl: result, name: file.name, size: file.size });
    };
    reader.onerror = () => {
      setBrandingError('Unable to read the selected image file.');
    };
    reader.readAsDataURL(file);
  };

  const handleSaveLogo = async (): Promise<boolean> => {
    if (!stagedLogo) return true;
    setBrandingError(null);
    setBrandingSuccess(null);
    setLogoBusy(true);
    try {
      const res = await uploadSiteLogo(stagedLogo.dataUrl);
      if (!res.ok) {
        setBrandingError(res.error ?? 'Failed to upload institutional logo.');
        return false;
      }
      setStagedLogo(null);
      if (res.siteSettings) {
        setForm((prev) => ({ ...prev, logoUrl: res.siteSettings!.logoUrl, updatedAt: res.siteSettings!.updatedAt }));
      }
      setBrandingSuccess(res.message ?? 'Institutional logo saved.');
      return true;
    } finally {
      setLogoBusy(false);
    }
  };

  const handleConfirmRemoveLogo = async () => {
    setConfirmRemoveLogo(false);
    setBrandingError(null);
    setBrandingSuccess(null);
    setLogoBusy(true);
    try {
      const res = await removeSiteLogo();
      if (!res.ok) {
        setBrandingError(res.error ?? 'Failed to remove institutional logo.');
        return;
      }
      setStagedLogo(null);
      if (res.siteSettings) {
        setForm((prev) => ({ ...prev, logoUrl: '', updatedAt: res.siteSettings!.updatedAt }));
      }
      setBrandingSuccess(res.message ?? 'Institutional logo removed.');
    } finally {
      setLogoBusy(false);
    }
  };

  const handleSubmitSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSettingsError(null);
    setSettingsSuccess(null);
    setSavingSettings(true);
    try {
      if (stagedLogo) {
        const logoOk = await handleSaveLogo();
        if (!logoOk) return;
      }
      const res = await updateSiteSettings(form);
      if (!res.ok) {
        setSettingsError(res.error ?? 'Failed to save institutional site settings.');
        return;
      }
      setFormDirty(false);
      setSettingsSuccess('Institutional site settings saved.');
    } finally {
      setSavingSettings(false);
    }
  };

  return (
    <>
    <div className="flex flex-col gap-6 max-w-3xl">
      <section className="bg-surface border border-border-hairline rounded-lg p-6 flex flex-col gap-4 text-xs">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border-hairline pb-4">
          <div>
            <h2 className="text-base font-semibold text-ink">Institutional Branding</h2>
            <p className="text-ink-subtle mt-0.5">
              Upload, replace, or remove the official logo displayed across the public site, login pages, and dashboards.
            </p>
          </div>
          <span className="text-xs font-medium px-2.5 py-1 rounded-sm border border-border-hairline bg-surface-subtle text-ink-muted">
            {hasStoredLogo ? 'Logo configured' : 'Monogram fallback active'}
          </span>
        </div>

        {brandingError && <AlertBanner tone="danger">{brandingError}</AlertBanner>}
        {brandingSuccess && <AlertBanner tone="success">{brandingSuccess}</AlertBanner>}

        <div className="flex flex-col sm:flex-row sm:items-center gap-5">
          <div className="flex flex-col items-center gap-1.5 shrink-0">
            <BrandLogo
              srcOverride={stagedLogo ? stagedLogo.dataUrl : db.siteSettings.logoUrl}
              eager
              className="w-24 h-24 rounded-md border border-border-hairline bg-surface p-2 shadow-2xs"
              fallbackTextClassName="text-2xl font-bold tracking-tight"
              alt={`${db.siteSettings.shortName} Logo Preview`}
            />
            <span className="text-xs text-ink-subtle">
              {stagedLogo ? 'Unsaved preview' : hasStoredLogo ? 'Active logo' : 'No logo uploaded'}
            </span>
          </div>

          <div className="flex-1 flex flex-col gap-3 min-w-0">
            <div className="text-ink-muted leading-relaxed">
              <p className="font-semibold text-ink">
                {stagedLogo
                  ? `Selected file: ${stagedLogo.name} (${formatBytes(stagedLogo.size)})`
                  : hasStoredLogo
                  ? 'Current institutional emblem is stored on the server and synced globally.'
                  : 'No institutional logo is currently uploaded. A monogram emblem is shown in branding slots.'}
              </p>
              <p className="text-xs text-ink-subtle mt-1">
                Accepted formats: PNG, JPG, JPEG, WebP. Maximum file size: 2 MB.
              </p>
            </div>

            <input
              ref={logoInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleSelectLogo}
              className="hidden"
              aria-label="Choose institutional logo image"
            />

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={logoBusy || savingSettings}
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-border-control bg-surface font-semibold text-ink hover:bg-surface-muted disabled:bg-surface-disabled disabled:text-ink-disabled disabled:border-border-disabled cursor-pointer"
              >
                {hasStoredLogo || stagedLogo ? (
                  <>
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    Replace Logo
                  </>
                ) : (
                  <>
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    Upload New Logo
                  </>
                )}
              </button>

              {stagedLogo && (
                <>
                  <button
                    type="button"
                    disabled={logoBusy || savingSettings}
                    onClick={() => void handleSaveLogo()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-brand-green text-white font-semibold hover:bg-brand-green-hover disabled:bg-surface-disabled disabled:text-ink-disabled disabled:border-border-disabled cursor-pointer"
                  >
                    {logoBusy ? 'Saving...' : 'Save Changes'}
                  </button>
                  <button
                    type="button"
                    disabled={logoBusy || savingSettings}
                    onClick={() => {
                      setStagedLogo(null);
                      setBrandingError(null);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border border-border-hairline font-semibold text-ink-muted hover:text-ink disabled:bg-surface-disabled disabled:text-ink-disabled disabled:border-border-disabled cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    Cancel
                  </button>
                </>
              )}

              {hasStoredLogo && !stagedLogo && (
                <button
                  type="button"
                  disabled={logoBusy || savingSettings}
                  onClick={() => setConfirmRemoveLogo(true)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-status-danger/35 font-semibold text-status-danger hover:bg-status-danger-bg disabled:bg-surface-disabled disabled:text-ink-disabled disabled:border-border-disabled cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Remove Logo
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      <form
        onSubmit={(e) => void handleSubmitSettings(e)}
        className="bg-surface border border-border-hairline rounded-lg p-6 flex flex-col gap-5 text-xs"
      >
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline pb-4">
          <div>
            <h2 className="text-base font-semibold text-ink">Institutional Site Settings</h2>
            <p className="text-ink-subtle mt-0.5">Changes persist in the database and reflect immediately across the public website and portals.</p>
          </div>
          <button
            type="button"
            onClick={() => setConfirmReset(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border-control font-semibold text-ink-muted hover:text-ink cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Restore Baseline Content
          </button>
        </div>

        {settingsError && <AlertBanner tone="danger">{settingsError}</AlertBanner>}
        {settingsSuccess && <AlertBanner tone="success">{settingsSuccess}</AlertBanner>}

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="flex flex-col gap-1 font-semibold">Institution Name
          <input required minLength={2} maxLength={160} value={form.institutionName} onChange={(e) => updateField('institutionName', e.target.value)} className="rounded-md border border-border-control px-3 py-2 font-normal" />
        </label>
        <label className="flex flex-col gap-1 font-semibold">Short Brand Name
          <input required minLength={2} maxLength={80} value={form.shortName} onChange={(e) => updateField('shortName', e.target.value)} className="rounded-md border border-border-control px-3 py-2 font-normal" />
        </label>
        <label className="flex flex-col gap-1 font-semibold">Location
          <input maxLength={120} value={form.location} onChange={(e) => updateField('location', e.target.value)} className="rounded-md border border-border-control px-3 py-2 font-normal" />
        </label>
        <label className="flex flex-col gap-1 font-semibold">Official Email
          <input required type="email" maxLength={254} value={form.email} onChange={(e) => updateField('email', e.target.value)} className="rounded-md border border-border-control px-3 py-2 font-normal" />
        </label>
        <label className="flex flex-col gap-1 font-semibold">Telephone
          <input maxLength={40} value={form.phone} onChange={(e) => updateField('phone', e.target.value)} className="rounded-md border border-border-control px-3 py-2 font-mono font-normal" />
        </label>
        <label className="flex flex-col gap-1 font-semibold">Website URL
          <input type="url" maxLength={254} value={form.website} onChange={(e) => updateField('website', e.target.value)} className="rounded-md border border-border-control px-3 py-2 font-normal" />
        </label>
        <label className="flex flex-col gap-1 font-semibold sm:col-span-2">Official Facebook Page URL
          <input
            type="url"
            maxLength={300}
            value={form.socialLinks.facebook ?? ''}
            onChange={(e) => {
              setFormDirty(true);
              setSettingsError(null);
              setSettingsSuccess(null);
              setForm({
                ...form,
                socialLinks: { ...form.socialLinks, facebook: e.target.value },
              });
            }}
            placeholder="https://www.facebook.com/xaladhalay4peacestudies/"
            className="rounded-md border border-border-control px-3 py-2 font-normal"
          />
        </label>
      </div>

      <label className="flex flex-col gap-1 font-semibold">Footer Description
        <textarea rows={2} maxLength={500} value={form.footerDescription} onChange={(e) => updateField('footerDescription', e.target.value)} className="rounded-md border border-border-control px-3 py-2 font-normal" />
      </label>

      <div className="flex justify-end pt-2">
        <button
          type="submit"
          disabled={savingSettings || logoBusy}
          className="px-5 py-2.5 rounded-md bg-brand-green text-white font-semibold hover:bg-brand-green-hover disabled:bg-surface-disabled disabled:text-ink-disabled disabled:border-border-disabled cursor-pointer"
        >
          {savingSettings ? 'Saving...' : 'Save Settings'}
        </button>
      </div>
    </form>

      <section className="bg-surface border border-border-hairline rounded-lg p-6 flex flex-col gap-4 text-xs">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-ink">Database Backup</h2>
            <p className="text-ink-subtle mt-0.5">
              Create an online snapshot of the centralized database (verified via SQLite integrity check).
            </p>
          </div>
          <button
            type="button"
            disabled={backupBusy}
            onClick={async () => {
              setBackupStatus(null);
              setBackupBusy(true);
              try {
                const res = await createDatabaseBackup();
                if (!res.ok) {
                  setBackupStatus({ tone: 'danger', message: res.error ?? 'Backup failed.' });
                } else {
                  setBackupStatus({
                    tone: 'success',
                    message: `Snapshot saved: ${res.fileName} (${formatBytes(res.sizeBytes ?? 0)})`,
                  });
                }
              } finally {
                setBackupBusy(false);
              }
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border border-border-control bg-surface font-semibold text-ink hover:bg-surface-muted disabled:bg-surface-disabled disabled:text-ink-disabled cursor-pointer shrink-0"
          >
            <Database className="w-3.5 h-3.5" aria-hidden="true" />
            {backupBusy ? 'Creating Backup…' : 'Create Database Backup'}
          </button>
        </div>
        {backupStatus && <AlertBanner tone={backupStatus.tone}>{backupStatus.message}</AlertBanner>}
      </section>
    </div>
    {confirmRemoveLogo && (
      <ConfirmDialog
        title="Remove Institutional Logo?"
        message="This removes the stored logo image from Site Settings and switches the header, footer, login pages, and dashboards to the monogram fallback until a new logo is uploaded."
        confirmLabel="Remove Logo"
        onCancel={() => setConfirmRemoveLogo(false)}
        onConfirm={() => void handleConfirmRemoveLogo()}
      />
    )}
    {confirmReset && (
      <ConfirmDialog
        title="Restore Baseline Content?"
        message="This replaces edited pages, research, publications, news, and events with the default baseline records. Staff accounts and Site Settings will be preserved."
        confirmLabel="Restore Baseline"
        onCancel={() => setConfirmReset(false)}
        onConfirm={() => {
          resetDemoContent();
          setConfirmReset(false);
        }}
      />
    )}
    </>
  );
}

/* ==================== AUDIT LOGS (/admin/audit-logs) ==================== */
export function AdminAuditLogsModule() {
  const { db, can } = usePlatform();
  const [filterAction, setFilterAction] = useState('all');

  if (!can('view_audit_logs')) {
    return (
      <div className="bg-surface border border-border-hairline rounded-lg p-8 text-sm text-ink-muted">
        Audit logs are restricted to <strong>Super Administrators</strong>.
      </div>
    );
  }

  const logs =
    filterAction === 'all'
      ? db.auditLogs
      : db.auditLogs.filter((l) => l.action === filterAction);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-xs text-ink-muted tabular-nums">{logs.length} recorded event{logs.length === 1 ? '' : 's'}</p>
        <select
          value={filterAction}
          onChange={(e) => setFilterAction(e.target.value)}
          className="rounded-md border border-border-hairline bg-surface px-3 py-1.5 text-xs"
        >
          <option value="all">All Actions</option>
          <option value="login">Login</option>
          <option value="create">Create</option>
          <option value="update">Update</option>
          <option value="publish">Publish</option>
          <option value="delete">Delete</option>
          <option value="role_change">Role Change</option>
          <option value="settings_update">Settings Update</option>
        </select>
      </div>

      <div className="bg-surface border border-border-hairline rounded-lg overflow-x-auto">
        <p className="sm:hidden px-4 py-1.5 text-xs text-ink-muted border-b border-border-hairline bg-surface-subtle">Scroll horizontally to view all columns.</p>
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="bg-surface-subtle border-b border-border-hairline text-ink-muted">
            <tr>
              <th className="px-4 py-3 font-semibold">Timestamp</th>
              <th className="px-4 py-3 font-semibold">Actor</th>
              <th className="px-4 py-3 font-semibold">Action</th>
              <th className="px-4 py-3 font-semibold">Summary</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {logs.map((l) => (
              <tr key={l.id}>
                <td className="px-4 py-3 font-mono text-xs text-ink-muted whitespace-nowrap tabular-nums">
                  {formatDateShort(l.timestamp)}
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium text-ink">{l.actorName}</p>
                  <p className="text-xs text-ink-subtle capitalize">{l.actorRole.replace(/_/g, ' ')}</p>
                </td>
                <td className="px-4 py-3"><StatusBadge status={l.action} /></td>
                <td className="px-4 py-3 text-ink-muted">{l.summary}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
