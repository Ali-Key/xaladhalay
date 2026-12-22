import { useMemo, useState } from 'react';
import { Upload, Trash2, FileText, UserPlus, RotateCcw, Pencil } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import type { MediaAsset, SiteSettings, UserRole } from '../../types/platform';
import {
  formatBytes,
  formatDateShort,
  generateId,
  validateUploadFile,
} from '../../utils/security';
import { SafeImage } from '../../components/SafeImage';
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
        <label className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-brand-blue-dark text-white text-xs font-semibold hover:bg-brand-blue-hover cursor-pointer">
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
                <FileText className="w-10 h-10 text-brand-blue-dark/70" aria-hidden="true" />
              )}
            </div>
            <div className="p-3.5 flex flex-col gap-1.5">
              <p className="text-xs font-semibold text-ink truncate" title={asset.title}>{asset.title}</p>
              <p className="text-[11px] text-ink-subtle tabular-nums truncate">
                {formatBytes(asset.sizeBytes)} · {asset.category}
              </p>
              <div className="pt-2 border-t border-border-hairline flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditing({ ...asset })}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-brand-blue-dark hover:underline cursor-pointer"
                >
                  <Pencil className="w-3 h-3" aria-hidden="true" /> Edit
                </button>
                {can('delete_content') && (
                  <button
                    type="button"
                    onClick={() => setDeletingId(asset.id)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-status-danger hover:underline cursor-pointer"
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
                <p className="text-[11px] text-ink-subtle tabular-nums">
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
              <button type="submit" className="px-4 py-2 rounded-md bg-brand-blue-dark text-white font-semibold hover:bg-brand-blue-hover cursor-pointer">Save Changes</button>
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
        <button type="submit" className="mt-1 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-brand-blue-dark text-white font-semibold hover:bg-brand-blue-hover cursor-pointer">
          <UserPlus className="w-4 h-4" /> Create Account
        </button>
      </form>

      <div className="lg:col-span-7 bg-surface border border-border-hairline rounded-lg overflow-x-auto">
        <table className="w-full text-left text-xs">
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
                  <p className="text-[11px] text-ink-subtle">{u.email}</p>
                </td>
                <td className="px-4 py-3">
                  <select
                    disabled={isSelf}
                    aria-label={`Role for ${u.fullName}`}
                    value={u.role}
                    onChange={(e) => updateUserRole(u.id, e.target.value as UserRole, u.active)}
                    className="rounded border border-border-control px-2 py-1 bg-surface text-xs disabled:opacity-60"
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
                    className="cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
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
export function AdminSettingsModule() {
  const { db, can, updateSiteSettings, resetDemoContent } = usePlatform();
  const [form, setForm] = useState<SiteSettings>(db.siteSettings);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!can('manage_settings')) {
    return (
      <div className="bg-surface border border-border-hairline rounded-lg p-8 text-sm text-ink-muted">
        Access restricted to <strong>Super Administrators</strong>.
      </div>
    );
  }

  return (
    <>
    <form
      onSubmit={(e) => {
        e.preventDefault();
        updateSiteSettings(form);
      }}
      className="bg-surface border border-border-hairline rounded-lg p-6 max-w-3xl flex flex-col gap-5 text-xs"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-hairline pb-4">
        <div>
          <h2 className="text-base font-semibold text-ink">Institutional Site Settings</h2>
          <p className="text-ink-subtle mt-0.5">Changes reflect immediately across the public website header and footer.</p>
        </div>
        <button
          type="button"
          onClick={() => setConfirmReset(true)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border-control font-semibold text-ink-muted hover:text-ink cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" /> Restore Baseline Content
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="flex flex-col gap-1 font-semibold">Institution Name
          <input value={form.institutionName} onChange={(e) => setForm({ ...form, institutionName: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
        </label>
        <label className="flex flex-col gap-1 font-semibold">Short Brand Name
          <input value={form.shortName} onChange={(e) => setForm({ ...form, shortName: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
        </label>
        <label className="flex flex-col gap-1 font-semibold">Location
          <input value={form.location} onChange={(e) => setForm({ ...form, location: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
        </label>
        <label className="flex flex-col gap-1 font-semibold">Official Email
          <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
        </label>
        <label className="flex flex-col gap-1 font-semibold">Telephone
          <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-mono font-normal" />
        </label>
        <label className="flex flex-col gap-1 font-semibold">Website URL
          <input type="url" value={form.website} onChange={(e) => setForm({ ...form, website: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
        </label>
        <label className="flex flex-col gap-1 font-semibold sm:col-span-2">Official Facebook Page URL
          <input
            type="url"
            value={form.socialLinks.facebook ?? ''}
            onChange={(e) =>
              setForm({
                ...form,
                socialLinks: { ...form.socialLinks, facebook: e.target.value },
              })
            }
            placeholder="https://www.facebook.com/xaladhalay4peacestudies/"
            className="rounded-md border border-border-control px-3 py-2 font-normal"
          />
        </label>
      </div>

      <label className="flex flex-col gap-1 font-semibold">Footer Description
        <textarea rows={2} value={form.footerDescription} onChange={(e) => setForm({ ...form, footerDescription: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
      </label>

      <div className="flex justify-end pt-2">
        <button type="submit" className="px-5 py-2.5 rounded-md bg-brand-blue-dark text-white font-semibold hover:bg-brand-blue-hover cursor-pointer">
          Save Settings
        </button>
      </div>
    </form>
    {confirmReset && (
      <ConfirmDialog
        title="Restore Baseline Content?"
        message="This replaces edited pages, research, publications, news, events, and settings with the default baseline records. Staff accounts will be preserved."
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
        <table className="w-full text-left text-xs">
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
                <td className="px-4 py-3 font-mono text-[11px] text-ink-muted whitespace-nowrap tabular-nums">
                  {formatDateShort(l.timestamp)}
                </td>
                <td className="px-4 py-3">
                  <p className="font-medium text-ink">{l.actorName}</p>
                  <p className="text-[11px] text-ink-subtle capitalize">{l.actorRole.replace('_', ' ')}</p>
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
