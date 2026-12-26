import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Calendar,
  Camera,
  ClipboardList,
  FileText,
  FlaskConical,
  FolderOpen,
  Images,
  KeyRound,
  Layers,
  Newspaper,
  Pencil,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePlatform } from '../../context/PlatformContext';
import { apiRequest } from '../../services/api';
import type {
  AccountStatus,
  AdminReportsResponse,
  AppRole,
  AppUser,
  AuditLogEntry,
  DirectoryResponse,
  PermissionDefinition,
  RoleDefinition,
} from '../../types/auth';
import { formatDateShort } from '../../utils/security';
import { AlertBanner, Pagination, SearchInput, TableEmptyRow } from '../../components/ui/InstitutionalUI';
import { UserAvatar } from '../../components/ui/UserAvatar';
import { AdminModal, ConfirmDialog, StatusBadge } from '../../components/admin/AdminPrimitives';

const ROLE_LABELS: Record<AppRole, string> = {
  super_admin: 'Super Admin',
  admin: 'Admin',
  editor: 'Editor',
  contributor: 'Contributor',
  user: 'Client / User',
};

function ForbiddenPanel({ required }: { required: string }) {
  return (
    <div className="bg-surface border border-border-hairline rounded-lg p-8 text-center flex flex-col items-center gap-2">
      <ShieldCheck className="w-8 h-8 text-status-danger" />
      <h2 className="text-base font-semibold text-ink">403 — Access Restricted</h2>
      <p className="text-sm text-ink-muted max-w-md">
        This module requires <strong>{required}</strong> permissions.
      </p>
    </div>
  );
}

/* ==================== USER MANAGEMENT (/admin/users) ==================== */
export function AdminUsersDirectoryModule() {
  const { user: actor, hasPermission } = useAuth();
  const { notify } = usePlatform();
  const canManageUsers = hasPermission('manage_users');
  const canManageRoles = hasPermission('manage_roles');
  const canManageAdmins = hasPermission('manage_admins');

  const [data, setData] = useState<DirectoryResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);

  const [showCreate, setShowCreate] = useState(false);
  const [createForm, setCreateForm] = useState({
    fullName: '',
    email: '',
    username: '',
    position: '',
    organization: '',
    role: 'user' as AppRole,
    password: '',
  });
  const [createErr, setCreateErr] = useState<string | null>(null);

  const [editing, setEditing] = useState<AppUser | null>(null);
  const [editForm, setEditForm] = useState({
    fullName: '',
    username: '',
    phone: '',
    country: '',
    city: '',
    organization: '',
    position: '',
    bio: '',
  });
  const [editErr, setEditErr] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const [statusConfirm, setStatusConfirm] = useState<{
    target: AppUser;
    nextStatus: AccountStatus;
  } | null>(null);
  const [resetLinkModal, setResetLinkModal] = useState<{
    name: string;
    resetUrl: string;
    expiresAt: string;
  } | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams({
      page: String(page),
      pageSize: '10',
    });
    if (search.trim()) params.set('search', search.trim());
    if (roleFilter) params.set('role', roleFilter);
    if (statusFilter) params.set('status', statusFilter);

    const res = await apiRequest<DirectoryResponse>(`/api/admin/users?${params.toString()}`);
    if (res.ok && res.data) {
      setData(res.data);
    } else {
      setError(res.error ?? 'Failed to load user accounts.');
    }
    setLoading(false);
  }, [page, search, roleFilter, statusFilter]);

  useEffect(() => {
    if (canManageUsers) {
      void loadUsers();
    }
  }, [canManageUsers, loadUsers]);

  if (!canManageUsers) {
    return <ForbiddenPanel required="Manage User Accounts" />;
  }

  const openEdit = (u: AppUser) => {
    setEditing(u);
    setEditErr(null);
    setEditForm({
      fullName: u.fullName,
      username: u.username,
      phone: u.phone,
      country: u.country,
      city: u.city,
      organization: u.organization,
      position: u.position,
      bio: u.bio,
    });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setCreateErr(null);
    const res = await apiRequest<{ user: AppUser }>('/api/admin/users', {
      method: 'POST',
      body: {
        ...createForm,
        username: createForm.username.trim() || undefined,
      },
    });
    if (!res.ok) {
      setCreateErr(res.error ?? 'Unable to create account.');
      return;
    }
    notify('Account created', `${createForm.fullName} added successfully.`);
    setShowCreate(false);
    setCreateForm({
      fullName: '',
      email: '',
      username: '',
      position: '',
      organization: '',
      role: 'user',
      password: '',
    });
    await loadUsers();
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setEditErr(null);
    const res = await apiRequest<{ user: AppUser }>(
      `/api/admin/users/${encodeURIComponent(editing.id)}`,
      { method: 'PATCH', body: editForm }
    );
    if (!res.ok || !res.data) {
      setEditErr(res.error ?? 'Unable to update user profile.');
      return;
    }
    notify('Profile updated', `${res.data.user.fullName}'s profile has been saved.`);
    setEditing(null);
    await loadUsers();
  };

  const handleAvatarUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !editing) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 2 * 1024 * 1024) {
      setEditErr('Upload a JPEG, PNG, or WebP image up to 2 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = async () => {
      const res = await apiRequest<{ user: AppUser }>(
        `/api/admin/users/${encodeURIComponent(editing.id)}/avatar`,
        { method: 'POST', body: { dataUrl: typeof reader.result === 'string' ? reader.result : '' } }
      );
      if (res.ok && res.data) {
        setEditing(res.data.user);
        notify('Photo updated', 'User profile photograph saved.');
        await loadUsers();
      } else {
        setEditErr(res.error ?? 'Photo upload failed.');
      }
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveAvatar = async () => {
    if (!editing) return;
    const res = await apiRequest<{ user: AppUser }>(
      `/api/admin/users/${encodeURIComponent(editing.id)}/avatar`,
      { method: 'DELETE' }
    );
    if (res.ok && res.data) {
      setEditing(res.data.user);
      notify('Photo removed', undefined, 'info');
      await loadUsers();
    }
  };

  const handleRoleChange = async (target: AppUser, nextRole: AppRole) => {
    const res = await apiRequest<{ user: AppUser }>(
      `/api/admin/users/${encodeURIComponent(target.id)}/role`,
      { method: 'PATCH', body: { role: nextRole } }
    );
    if (!res.ok) {
      notify('Role update blocked', res.error, 'error');
      return;
    }
    notify('Role updated', `${target.fullName} is now ${ROLE_LABELS[nextRole]}.`);
    await loadUsers();
  };

  const confirmStatusUpdate = async () => {
    if (!statusConfirm) return;
    const { target, nextStatus } = statusConfirm;
    const res = await apiRequest<{ user: AppUser }>(
      `/api/admin/users/${encodeURIComponent(target.id)}/status`,
      { method: 'PATCH', body: { status: nextStatus } }
    );
    setStatusConfirm(null);
    if (!res.ok) {
      notify('Status update blocked', res.error, 'error');
      return;
    }
    notify('Account status updated', `${target.fullName} is now ${nextStatus}.`);
    await loadUsers();
  };

  const issueResetLink = async (target: AppUser) => {
    const res = await apiRequest<{ resetPath: string; expiresAt: string }>(
      `/api/admin/users/${encodeURIComponent(target.id)}/reset-link`,
      { method: 'POST' }
    );
    if (!res.ok || !res.data) {
      notify('Reset link failed', res.error, 'error');
      return;
    }
    setResetLinkModal({
      name: target.fullName,
      resetUrl: `${window.location.origin}${res.data.resetPath}`,
      expiresAt: res.data.expiresAt,
    });
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">User Management</h2>
          <p className="text-xs text-ink-muted">
            Search, review, edit, suspend, or manage authorised accounts ({data?.total ?? 0} total).
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setCreateErr(null);
            setShowCreate(true);
          }}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          Add Account
        </button>
      </div>

      {error && <AlertBanner tone="danger">{error}</AlertBanner>}

      <div className="bg-surface border border-border-hairline rounded-lg p-4 flex flex-wrap gap-3 items-center">
        <SearchInput
          value={search}
          onChange={(v) => {
            setPage(1);
            setSearch(v);
          }}
          placeholder="Search name, email, username, or organisation..."
          ariaLabel="Search user accounts"
          className="flex-1 min-w-[220px]"
        />
        <select
          aria-label="Filter by role"
          value={roleFilter}
          onChange={(e) => {
            setPage(1);
            setRoleFilter(e.target.value);
          }}
          className="rounded-md border border-border-control bg-surface px-3 py-2 text-xs text-ink"
        >
          <option value="">All roles</option>
          <option value="super_admin">Super Admin</option>
          <option value="admin">Admin</option>
          <option value="editor">Editor</option>
          <option value="contributor">Contributor</option>
          <option value="user">Client / User</option>
        </select>
        <select
          aria-label="Filter by account status"
          value={statusFilter}
          onChange={(e) => {
            setPage(1);
            setStatusFilter(e.target.value);
          }}
          className="rounded-md border border-border-control bg-surface px-3 py-2 text-xs text-ink"
        >
          <option value="">All statuses</option>
          <option value="active">Active</option>
          <option value="suspended">Suspended</option>
          <option value="deactivated">Deactivated</option>
        </select>
      </div>

      <div className="bg-surface border border-border-hairline rounded-lg overflow-x-auto">
        <p className="sm:hidden px-4 py-1.5 text-xs text-ink-muted border-b border-border-hairline bg-surface-subtle">Scroll horizontally to view all columns.</p>
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="bg-surface-subtle border-b border-border-hairline text-ink-muted">
            <tr>
              <th className="px-4 py-3 font-semibold">User</th>
              <th className="px-4 py-3 font-semibold">Email</th>
              <th className="px-4 py-3 font-semibold">Role</th>
              <th className="px-4 py-3 font-semibold">Registered</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {loading ? (
              <TableEmptyRow colSpan={6} message="Loading accounts..." />
            ) : !data || data.items.length === 0 ? (
              <TableEmptyRow colSpan={6} message="No matching user accounts found." />
            ) : (
              data.items.map((u) => {
                const isSelf = u.id === actor?.id;
                const isProtectedSuperAdmin = u.role === 'super_admin' && actor?.role !== 'super_admin';
                return (
                  <tr key={u.id}>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2.5 min-w-[180px]">
                        <UserAvatar src={u.avatarUrl} name={u.fullName} size="sm" />
                        <div className="min-w-0">
                          <p className="font-semibold text-ink truncate">
                            {u.fullName}{isSelf ? ' (You)' : ''}
                          </p>
                          <p className="text-xs text-ink-subtle truncate">@{u.username}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-ink-muted whitespace-nowrap">
                      <p>{u.email}</p>
                      <p className="text-xs text-ink-subtle">
                        {u.emailVerified ? 'Verified' : 'Unverified'}
                      </p>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      {canManageRoles && !isSelf ? (
                        <select
                          aria-label={`Role for ${u.fullName}`}
                          value={u.role}
                          onChange={(e) => void handleRoleChange(u, e.target.value as AppRole)}
                          className="rounded border border-border-control px-2 py-1 bg-surface text-xs"
                        >
                          <option value="super_admin">Super Admin</option>
                          <option value="admin">Admin</option>
                          <option value="editor">Editor</option>
                          <option value="contributor">Contributor</option>
                          <option value="user">Client / User</option>
                        </select>
                      ) : (
                        <span className="font-medium text-ink">{ROLE_LABELS[u.role]}</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-ink-muted tabular-nums whitespace-nowrap">
                      {formatDateShort(u.createdAt)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <StatusBadge status={u.status} />
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        {!isProtectedSuperAdmin && (
                          <button
                            type="button"
                            onClick={() => openEdit(u)}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-border-control text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
                          >
                            <Pencil className="w-3 h-3" /> Edit
                          </button>
                        )}
                        {canManageAdmins && (
                          <button
                            type="button"
                            onClick={() => void issueResetLink(u)}
                            title="Issue one-time password reset link"
                            className="inline-flex items-center gap-1 px-2 py-1 rounded border border-border-control text-xs font-semibold text-brand-green hover:bg-brand-green-tint cursor-pointer"
                          >
                            <KeyRound className="w-3 h-3" /> Reset
                          </button>
                        )}
                        {!isSelf && !isProtectedSuperAdmin && (
                          <select
                            aria-label={`Change account status for ${u.fullName}`}
                            value=""
                            onChange={(e) => {
                              const next = e.target.value as AccountStatus;
                              if (next && next !== u.status) {
                                setStatusConfirm({ target: u, nextStatus: next });
                              }
                            }}
                            className="rounded border border-border-control px-2 py-1 bg-surface text-xs text-ink"
                          >
                            <option value="">Status…</option>
                            {u.status !== 'active' && <option value="active">Activate</option>}
                            {u.status !== 'suspended' && <option value="suspended">Suspend</option>}
                            {u.status !== 'deactivated' && <option value="deactivated">Deactivate</option>}
                          </select>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {data && (
        <Pagination
          page={data.page}
          totalPages={data.totalPages}
          onPageChange={setPage}
          ariaLabel="User accounts pagination"
        />
      )}

      {showCreate && (
        <AdminModal title="Create User Account" onClose={() => setShowCreate(false)}>
          <form onSubmit={handleCreate} className="flex flex-col gap-3 text-xs">
            {createErr && <AlertBanner tone="danger">{createErr}</AlertBanner>}
            <label className="flex flex-col gap-1 font-semibold">Full Name *
              <input required minLength={2} maxLength={120} value={createForm.fullName} onChange={(e) => setCreateForm({ ...createForm, fullName: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 font-semibold">Email *
                <input required type="email" maxLength={254} value={createForm.email} onChange={(e) => setCreateForm({ ...createForm, email: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
              </label>
              <label className="flex flex-col gap-1 font-semibold">Username (optional)
                <input maxLength={32} value={createForm.username} onChange={(e) => setCreateForm({ ...createForm, username: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 font-semibold">Role
                <select value={createForm.role} onChange={(e) => setCreateForm({ ...createForm, role: e.target.value as AppRole })} className="rounded-md border border-border-control px-3 py-2 bg-surface font-normal">
                  <option value="user">Client / User</option>
                  <option value="contributor">Contributor</option>
                  <option value="editor">Editor</option>
                  {actor?.role === 'super_admin' && <option value="admin">Admin</option>}
                  {actor?.role === 'super_admin' && <option value="super_admin">Super Admin</option>}
                </select>
              </label>
              <label className="flex flex-col gap-1 font-semibold">Temporary Password *
                <input required type="password" minLength={8} maxLength={128} autoComplete="new-password" value={createForm.password} onChange={(e) => setCreateForm({ ...createForm, password: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 font-semibold">Organisation
                <input maxLength={160} value={createForm.organization} onChange={(e) => setCreateForm({ ...createForm, organization: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
              </label>
              <label className="flex flex-col gap-1 font-semibold">Position
                <input maxLength={120} value={createForm.position} onChange={(e) => setCreateForm({ ...createForm, position: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-border-hairline">
              <button type="button" onClick={() => setShowCreate(false)} className="px-4 py-2 rounded-md border border-border-hairline font-semibold text-ink cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-md bg-brand-green text-white font-semibold hover:bg-brand-green-hover cursor-pointer">Create Account</button>
            </div>
          </form>
        </AdminModal>
      )}

      {editing && (
        <AdminModal wide title={`Edit Profile — ${editing.fullName}`} onClose={() => setEditing(null)}>
          <form onSubmit={handleSaveEdit} className="flex flex-col gap-4 text-xs">
            {editErr && <AlertBanner tone="danger">{editErr}</AlertBanner>}
            <div className="flex items-center gap-4 pb-3 border-b border-border-hairline">
              <UserAvatar src={editing.avatarUrl} name={editing.fullName} size="lg" />
              <div className="flex flex-wrap gap-2">
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp" onChange={handleAvatarUpload} className="hidden" />
                <button type="button" onClick={() => fileRef.current?.click()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border-control font-semibold text-ink hover:bg-surface-muted cursor-pointer">
                  <Camera className="w-3.5 h-3.5" /> Update Photo
                </button>
                {editing.avatarUrl && (
                  <button type="button" onClick={() => void handleRemoveAvatar()} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-status-danger/30 font-semibold text-status-danger hover:bg-status-danger-bg cursor-pointer">
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 font-semibold">Full Name *
                <input required minLength={2} maxLength={120} value={editForm.fullName} onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
              </label>
              <label className="flex flex-col gap-1 font-semibold">Username *
                <input required minLength={3} maxLength={32} value={editForm.username} onChange={(e) => setEditForm({ ...editForm, username: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
              </label>
              <label className="flex flex-col gap-1 font-semibold">Phone
                <input maxLength={30} value={editForm.phone} onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
              </label>
              <label className="flex flex-col gap-1 font-semibold">Country
                <input maxLength={80} value={editForm.country} onChange={(e) => setEditForm({ ...editForm, country: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
              </label>
              <label className="flex flex-col gap-1 font-semibold">City
                <input maxLength={80} value={editForm.city} onChange={(e) => setEditForm({ ...editForm, city: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
              </label>
              <label className="flex flex-col gap-1 font-semibold">Organisation
                <input maxLength={160} value={editForm.organization} onChange={(e) => setEditForm({ ...editForm, organization: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
              </label>
              <label className="flex flex-col gap-1 font-semibold sm:col-span-2">Position
                <input maxLength={120} value={editForm.position} onChange={(e) => setEditForm({ ...editForm, position: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
              </label>
            </div>
            <label className="flex flex-col gap-1 font-semibold">Biography
              <textarea rows={3} maxLength={1500} value={editForm.bio} onChange={(e) => setEditForm({ ...editForm, bio: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <div className="flex justify-end gap-2 pt-3 border-t border-border-hairline">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-md border border-border-hairline font-semibold text-ink cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-md bg-brand-green text-white font-semibold hover:bg-brand-green-hover cursor-pointer">Save Profile</button>
            </div>
          </form>
        </AdminModal>
      )}

      {statusConfirm && (
        <ConfirmDialog
          title={`Confirm Account ${statusConfirm.nextStatus === 'active' ? 'Activation' : statusConfirm.nextStatus === 'suspended' ? 'Suspension' : 'Deactivation'}`}
          message={`Are you sure you want to change ${statusConfirm.target.fullName}'s account status to "${statusConfirm.nextStatus}"? ${statusConfirm.nextStatus !== 'active' ? 'All active sessions for this user will be revoked immediately.' : ''}`}
          confirmLabel={statusConfirm.nextStatus === 'active' ? 'Activate' : statusConfirm.nextStatus === 'suspended' ? 'Suspend' : 'Deactivate'}
          onCancel={() => setStatusConfirm(null)}
          onConfirm={() => void confirmStatusUpdate()}
        />
      )}

      {resetLinkModal && (
        <AdminModal title={`One-Time Reset Link — ${resetLinkModal.name}`} onClose={() => setResetLinkModal(null)}>
          <div className="flex flex-col gap-3 text-xs">
            <p className="text-ink-muted">
              Share this single-use password reset link securely with the user. It expires at{' '}
              <strong>{new Date(resetLinkModal.expiresAt).toLocaleString()}</strong> and cannot be viewed again after closing this window.
            </p>
            <input
              readOnly
              autoComplete="off"
              aria-label="One-time password reset link"
              value={resetLinkModal.resetUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="rounded-md border border-border-control bg-surface-muted px-3 py-2 font-mono text-xs text-ink"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(resetLinkModal.resetUrl).catch(() => {});
                  notify('Link copied', 'Password reset link copied to clipboard.');
                }}
                className="px-4 py-2 rounded-md bg-brand-green text-white font-semibold hover:bg-brand-green-hover cursor-pointer"
              >
                Copy Link
              </button>
              <button
                type="button"
                onClick={() => setResetLinkModal(null)}
                className="px-4 py-2 rounded-md border border-border-hairline font-semibold text-ink cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </AdminModal>
      )}
    </div>
  );
}

/* ==================== USER PROFILES DIRECTORY (/admin/profiles) ==================== */
export function AdminProfilesModule() {
  const { hasPermission } = useAuth();
  const [data, setData] = useState<DirectoryResponse | null>(null);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);

  const canView = hasPermission('manage_profiles');

  useEffect(() => {
    if (!canView) return;
    let active = true;
    const params = new URLSearchParams({ page: String(page), pageSize: '12' });
    if (search.trim()) params.set('search', search.trim());
    (async () => {
      const res = await apiRequest<DirectoryResponse>(`/api/admin/profiles?${params.toString()}`);
      if (active && res.ok && res.data) setData(res.data);
    })();
    return () => {
      active = false;
    };
  }, [canView, page, search]);

  if (!canView) return <ForbiddenPanel required="Manage User Profiles" />;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-ink">User Profiles Directory</h2>
          <p className="text-xs text-ink-muted">
            Review individual profiles, institutional affiliations, and contact metadata.
          </p>
        </div>
        <SearchInput
          value={search}
          onChange={(v) => {
            setPage(1);
            setSearch(v);
          }}
          placeholder="Search profiles..."
          ariaLabel="Search user profiles"
          className="w-full sm:w-72"
        />
      </div>

      {!data || data.items.length === 0 ? (
        <div className="bg-surface border border-border-hairline rounded-lg p-10 text-center text-xs text-ink-subtle">
          No matching user profiles found.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {data.items.map((p) => (
            <div key={p.id} className="bg-surface border border-border-hairline rounded-lg p-5 flex flex-col gap-3">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <UserAvatar src={p.avatarUrl} name={p.fullName} size="md" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink truncate">{p.fullName}</p>
                    <p className="text-xs text-ink-subtle truncate">@{p.username} · {p.roleName}</p>
                  </div>
                </div>
                <StatusBadge status={p.status} />
              </div>
              <div className="text-xs text-ink-muted space-y-1 border-t border-border-hairline pt-3">
                <p className="truncate"><strong className="text-ink">Email:</strong> {p.email}</p>
                {p.phone && <p><strong className="text-ink">Phone:</strong> {p.phone}</p>}
                {(p.city || p.country) && (
                  <p><strong className="text-ink">Location:</strong> {[p.city, p.country].filter(Boolean).join(', ')}</p>
                )}
                {p.organization && <p className="truncate"><strong className="text-ink">Organisation:</strong> {p.organization}</p>}
                {p.position && <p className="truncate"><strong className="text-ink">Position:</strong> {p.position}</p>}
                {p.bio && <p className="text-ink-subtle line-clamp-2 pt-1">{p.bio}</p>}
              </div>
              <div className="mt-auto pt-2 flex items-center justify-between text-xs text-ink-subtle">
                <span>Joined {formatDateShort(p.createdAt)}</span>
                <Link to="/admin/users" className="font-semibold text-brand-green hover:underline">
                  Manage in Users
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {data && (
        <Pagination page={data.page} totalPages={data.totalPages} onPageChange={setPage} />
      )}
    </div>
  );
}

/* ==================== ROLES & PERMISSIONS (/admin/roles) ==================== */
export function AdminRolesModule() {
  const { hasPermission } = useAuth();
  const { notify } = usePlatform();
  const [roles, setRoles] = useState<RoleDefinition[]>([]);
  const [permissions, setPermissions] = useState<PermissionDefinition[]>([]);
  const [savingRole, setSavingRole] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canManageRoles = hasPermission('manage_roles');

  useEffect(() => {
    if (!canManageRoles) return;
    (async () => {
      const res = await apiRequest<{ roles: RoleDefinition[]; permissions: PermissionDefinition[] }>(
        '/api/admin/roles'
      );
      if (res.ok && res.data) {
        setRoles(res.data.roles);
        setPermissions(res.data.permissions);
      } else {
        setError(res.error ?? 'Failed to load roles.');
      }
    })();
  }, [canManageRoles]);

  if (!canManageRoles) return <ForbiddenPanel required="Super Administrator (Manage Roles)" />;

  const togglePermission = async (role: RoleDefinition, permSlug: string) => {
    if (role.slug === 'super_admin' || role.slug === 'user') return;
    const has = role.permissions.includes(permSlug);
    const next = has
      ? role.permissions.filter((p) => p !== permSlug)
      : [...role.permissions, permSlug];
    setSavingRole(role.slug);
    const res = await apiRequest<{ role: AppRole; permissions: string[] }>(
      `/api/admin/roles/${encodeURIComponent(role.slug)}/permissions`,
      { method: 'PUT', body: { permissions: next } }
    );
    setSavingRole(null);
    if (!res.ok || !res.data) {
      notify('Update failed', res.error, 'error');
      return;
    }
    setRoles((prev) =>
      prev.map((r) => (r.slug === role.slug ? { ...r, permissions: res.data!.permissions } : r))
    );
    notify('Permissions saved', `Updated ${role.name} role permissions.`);
  };

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-semibold text-ink">Roles &amp; Permissions Matrix</h2>
        <p className="text-xs text-ink-muted">
          Server-enforced least-privilege access control across all portal modules. Super Admin and Client/User roles are locked for system safety.
        </p>
      </div>
      {error && <AlertBanner tone="danger">{error}</AlertBanner>}
      <div className="bg-surface border border-border-hairline rounded-lg overflow-x-auto">
        <p className="sm:hidden px-4 py-1.5 text-xs text-ink-muted border-b border-border-hairline bg-surface-subtle">Scroll horizontally to view all columns.</p>
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="bg-surface-subtle border-b border-border-hairline text-ink-muted">
            <tr>
              <th className="px-4 py-3 font-semibold min-w-[200px]">Permission</th>
              {roles.map((r) => (
                <th key={r.slug} className="px-4 py-3 font-semibold text-center whitespace-nowrap">
                  <div>{r.name}</div>
                  <div className="text-xs font-normal text-ink-subtle tabular-nums">
                    {r.userCount} user{r.userCount === 1 ? '' : 's'}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {permissions.map((perm) => (
              <tr key={perm.slug}>
                <td className="px-4 py-3">
                  <p className="font-semibold text-ink">{perm.label}</p>
                  <p className="text-xs text-ink-subtle">{perm.category}</p>
                </td>
                {roles.map((role) => {
                  const checked = role.permissions.includes(perm.slug);
                  const locked = role.slug === 'super_admin' || role.slug === 'user';
                  return (
                    <td key={role.slug} className="px-4 py-3 text-center">
                      <input
                        type="checkbox"
                        checked={checked}
                        disabled={locked || savingRole === role.slug}
                        aria-label={`${perm.label} for ${role.name}`}
                        onChange={() => void togglePermission(role, perm.slug)}
                        className="w-4 h-4 accent-brand-green cursor-pointer disabled:bg-surface-disabled disabled:text-ink-disabled disabled:border-border-disabled disabled:cursor-not-allowed"
                      />
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/* ==================== CONTENT HUB (/admin/content) ==================== */
export function AdminContentHubModule() {
  const links = [
    { label: 'Website Pages', to: '/admin/pages', icon: FileText, desc: 'Institutional overview, history, mission & values copy.' },
    { label: 'Research Projects', to: '/admin/research', icon: FlaskConical, desc: 'Ongoing and completed research project directory.' },
    { label: 'Publications Library', to: '/admin/publications', icon: BookOpen, desc: 'Papers, reports, policy briefs, and educational PDFs.' },
    { label: 'Programs', to: '/admin/programs', icon: Layers, desc: 'Community dialogue and peace education programs.' },
    { label: 'News & Articles', to: '/admin/news', icon: Newspaper, desc: 'Institutional announcements and research insights.' },
    { label: 'Events', to: '/admin/events', icon: Calendar, desc: 'Upcoming forums, seminars, and workshops.' },
    { label: 'Media Gallery', to: '/admin/gallery', icon: Images, desc: 'Photography and visual archive curation.' },
    { label: 'Team Members', to: '/admin/team', icon: Users, desc: 'Public leadership and desk profiles.' },
    { label: 'Media Library', to: '/admin/media', icon: FolderOpen, desc: 'Uploaded images and documents repository.' },
  ];

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-semibold text-ink">Content Management Hub</h2>
        <p className="text-xs text-ink-muted">
          Quick access to all institutional content modules.
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {links.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to}
              to={item.to}
              className="bg-surface border border-border-hairline rounded-lg p-5 hover:border-brand-green transition-colors flex flex-col gap-2"
            >
              <Icon className="w-5 h-5 text-brand-green" />
              <h3 className="text-sm font-semibold text-ink">{item.label}</h3>
              <p className="text-xs text-ink-muted leading-relaxed">{item.desc}</p>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

/* ==================== REPORTS (/admin/reports) ==================== */
export function AdminReportsModule() {
  const { hasPermission } = useAuth();
  const [report, setReport] = useState<AdminReportsResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  const canView = hasPermission('view_reports');

  useEffect(() => {
    if (!canView) return;
    (async () => {
      const res = await apiRequest<AdminReportsResponse>('/api/admin/reports');
      if (res.ok && res.data) setReport(res.data);
      else setError(res.error ?? 'Failed to load reports.');
    })();
  }, [canView]);

  if (!canView) return <ForbiddenPanel required="View Reports & Analytics" />;

  return (
    <div className="flex flex-col gap-5">
      <div>
        <h2 className="text-lg font-semibold text-ink">Institutional Account Reports</h2>
        <p className="text-xs text-ink-muted">
          Live breakdown calculated directly from the server database.
        </p>
      </div>
      {error && <AlertBanner tone="danger">{error}</AlertBanner>}

      {report && (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-surface border border-border-hairline rounded-lg p-5 flex flex-col gap-3">
              <h3 className="text-sm font-semibold text-ink">Accounts by Role</h3>
              <ul className="divide-y divide-border-hairline text-xs">
                {report.byRole.map((r) => (
                  <li key={r.slug} className="py-2 flex items-center justify-between">
                    <span className="text-ink font-medium">{r.name}</span>
                    <span className="font-mono font-semibold text-brand-green tabular-nums">
                      {r.count}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="bg-surface border border-border-hairline rounded-lg p-5 flex flex-col gap-3">
              <h3 className="text-sm font-semibold text-ink">Accounts by Status &amp; Verification</h3>
              <ul className="divide-y divide-border-hairline text-xs">
                {report.byStatus.map((s) => (
                  <li key={s.status} className="py-2 flex items-center justify-between">
                    <StatusBadge status={s.status} />
                    <span className="font-mono font-semibold text-ink tabular-nums">{s.count}</span>
                  </li>
                ))}
                <li className="py-2 flex items-center justify-between">
                  <span className="text-ink-muted">Verified Email</span>
                  <span className="font-mono font-semibold text-brand-green tabular-nums">
                    {report.verification.verified}
                  </span>
                </li>
                <li className="py-2 flex items-center justify-between">
                  <span className="text-ink-muted">Pending Verification</span>
                  <span className="font-mono font-semibold text-status-warning tabular-nums">
                    {report.verification.unverified}
                  </span>
                </li>
              </ul>
            </div>
          </div>

          <div className="bg-surface border border-border-hairline rounded-lg p-5">
            <h3 className="text-sm font-semibold text-ink mb-3">Recent Registrations by Day</h3>
            {report.recentRegistrations.length === 0 ? (
              <p className="text-xs text-ink-subtle">No registrations recorded yet.</p>
            ) : (
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-7 gap-3 text-xs">
                {report.recentRegistrations.map((row) => (
                  <div key={row.day} className="bg-surface-muted border border-border-hairline rounded-md p-3 text-center">
                    <p className="text-xs font-mono text-ink-subtle">{row.day}</p>
                    <p className="text-lg font-bold text-brand-green tabular-nums mt-1">{row.count}</p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}

/* ==================== SERVER AUDIT LOGS (/admin/audit-logs) ==================== */
export function AdminServerAuditLogsModule() {
  const { hasPermission } = useAuth();
  const [data, setData] = useState<{ items: AuditLogEntry[]; total: number; page: number; totalPages: number } | null>(null);
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [page, setPage] = useState(1);

  const canView = hasPermission('view_audit_logs');

  useEffect(() => {
    if (!canView) return;
    const params = new URLSearchParams({ page: String(page), pageSize: '20' });
    if (search.trim()) params.set('search', search.trim());
    if (action) params.set('action', action);
    (async () => {
      const res = await apiRequest<{ items: AuditLogEntry[]; total: number; page: number; totalPages: number }>(
        `/api/admin/audit-logs?${params.toString()}`
      );
      if (res.ok && res.data) setData(res.data);
    })();
  }, [canView, page, search, action]);

  if (!canView) return <ForbiddenPanel required="Super Administrator (Audit Logs)" />;

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <ClipboardList className="w-5 h-5 text-brand-green" />
          <div>
            <h2 className="text-lg font-semibold text-ink">Security &amp; Audit Logs</h2>
            <p className="text-xs text-ink-muted">Server-recorded authentication, role, status, and profile events.</p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <SearchInput
            value={search}
            onChange={(v) => {
              setPage(1);
              setSearch(v);
            }}
            placeholder="Search actor or summary..."
            ariaLabel="Search audit logs"
            className="w-56"
          />
          <select
            aria-label="Filter by action"
            value={action}
            onChange={(e) => {
              setPage(1);
              setAction(e.target.value);
            }}
            className="rounded-md border border-border-control bg-surface px-3 py-2 text-xs text-ink"
          >
            <option value="">All actions</option>
            <option value="login">Login</option>
            <option value="logout">Logout</option>
            <option value="register">Register</option>
            <option value="access_denied">Access Denied</option>
            <option value="role_change">Role Change</option>
            <option value="status_change">Status Change</option>
            <option value="profile_updated">Profile Updated</option>
            <option value="password_changed">Password Changed</option>
            <option value="permissions_updated">Permissions Updated</option>
            <option value="account_locked">Account Locked</option>
          </select>
        </div>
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
              <th className="px-4 py-3 font-semibold">IP</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {!data || data.items.length === 0 ? (
              <TableEmptyRow colSpan={5} message="No audit entries match your filters." />
            ) : (
              data.items.map((log) => (
                <tr key={log.id}>
                  <td className="px-4 py-3 font-mono text-xs text-ink-subtle whitespace-nowrap">
                    {new Date(log.timestamp).toLocaleString()}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <p className="font-semibold text-ink">{log.actor_name}</p>
                    <p className="text-xs text-ink-subtle capitalize">
                      {log.actor_role.replace(/_/g, ' ')}
                    </p>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    <span className="inline-flex px-2 py-0.5 rounded bg-surface-muted border border-border-hairline text-xs font-medium capitalize">
                      {log.action.replace(/_/g, ' ')}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-ink-muted">{log.summary}</td>
                  <td className="px-4 py-3 font-mono text-xs text-ink-subtle whitespace-nowrap">
                    {log.ip_address || '—'}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {data && (
        <Pagination page={data.page} totalPages={data.totalPages} onPageChange={setPage} />
      )}
    </div>
  );
}
