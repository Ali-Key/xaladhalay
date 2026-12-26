import { useMemo, useState } from 'react';
import {
  Bell,
  CheckCheck,
  Compass,
  Edit3,
  HelpCircle,
  ListTree,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import { AdminModal, ConfirmDialog, StatusBadge } from '../../components/admin/AdminPrimitives';
import type {
  FaqItem,
  NavigationItem,
  PublishStatus,
  WorkAreaInfo,
} from '../../types/platform';
import { generateId } from '../../utils/security';

const STATUS_OPTIONS: PublishStatus[] = ['draft', 'in_review', 'published', 'archived'];

const ICON_OPTIONS = [
  'Handshake',
  'Scale',
  'HeartHandshake',
  'Users',
  'MessageSquare',
  'GraduationCap',
  'BookOpen',
  'Compass',
  'Shield',
  'Globe',
];

const MENU_LOCATIONS: Array<{ value: NavigationItem['menuLocation']; label: string }> = [
  { value: 'header', label: 'Header Navigation' },
  { value: 'footer_institution', label: 'Footer: Institution' },
  { value: 'footer_research', label: 'Footer: Research & Work' },
];

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 100);
}

/* ==================== NAVIGATION MENUS MODULE ==================== */

export function AdminNavigationModule() {
  const { db, loadingContent, can, upsertNavigationItem, deleteNavigationItem } = usePlatform();
  const canManage = can('manage_settings');

  const [locationFilter, setLocationFilter] = useState<'all' | NavigationItem['menuLocation']>('all');
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<NavigationItem | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<NavigationItem | null>(null);

  const topLevelOptions = useMemo(
    () =>
      editing
        ? db.navigation.filter(
            (n) =>
              n.menuLocation === editing.menuLocation &&
              n.parentId === null &&
              n.id !== editing.id
          )
        : [],
    [db.navigation, editing]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...db.navigation]
      .filter((n) => (locationFilter === 'all' ? true : n.menuLocation === locationFilter))
      .filter(
        (n) =>
          !q ||
          n.label.toLowerCase().includes(q) ||
          n.toPath.toLowerCase().includes(q)
      )
      .sort((a, b) => a.menuLocation.localeCompare(b.menuLocation) || a.sortOrder - b.sortOrder);
  }, [db.navigation, locationFilter, query]);

  const parentLabelMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const n of db.navigation) map.set(n.id, n.label);
    return map;
  }, [db.navigation]);

  const startNew = () => {
    const now = new Date().toISOString();
    setFormError(null);
    setIsNew(true);
    setEditing({
      id: generateId('nav'),
      menuLocation: locationFilter === 'all' ? 'header' : locationFilter,
      parentId: null,
      label: '',
      toPath: '/',
      sortOrder: 0,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (!editing.label.trim()) {
      setFormError('Menu label is required.');
      return;
    }
    const p = editing.toPath.trim();
    if (!((p.startsWith('/') && !p.startsWith('//')) || p.startsWith('https://') || p.startsWith('http://'))) {
      setFormError('Path must start with /, https://, or http://.');
      return;
    }
    const ok = upsertNavigationItem({
      ...editing,
      label: editing.label.trim(),
      toPath: p,
    });
    if (ok) {
      setEditing(null);
      setFormError(null);
    }
  };

  const childCountForDelete = deleting
    ? db.navigation.filter((n) => n.parentId === deleting.id).length
    : 0;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-headline text-xl font-bold text-ink flex items-center gap-2">
            <ListTree className="w-5 h-5 text-brand-green" />
            Navigation Menus
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Manage header dropdown menus and footer link columns shown across the public website.
          </p>
        </div>
        {canManage && (
          <button
            type="button"
            onClick={startNew}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Menu Link
          </button>
        )}
      </div>

      {!canManage && (
        <div className="rounded-md border border-status-warning/30 bg-status-warning-bg px-4 py-3 text-xs text-status-warning">
          Read-only view: managing navigation menus requires <strong>manage_settings</strong> permission.
        </div>
      )}

      <div className="bg-surface border border-border-hairline rounded-lg overflow-hidden">
        <div className="p-4 border-b border-border-hairline flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search labels or URLs..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-md border border-border-control bg-surface focus:outline-none focus:border-brand-green"
            />
          </div>
          <select
            aria-label="Filter by menu location"
            value={locationFilter}
            onChange={(e) => setLocationFilter(e.target.value as typeof locationFilter)}
            className="px-3 py-2 text-xs rounded-md border border-border-control bg-surface text-ink"
          >
            <option value="all">All locations ({db.navigation.length})</option>
            {MENU_LOCATIONS.map((loc) => (
              <option key={loc.value} value={loc.value}>
                {loc.label}
              </option>
            ))}
          </select>
        </div>

        {loadingContent ? (
          <div className="p-8 text-center text-xs text-ink-muted">Loading navigation items...</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-ink-muted">
            No navigation items match your current filter.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <p className="sm:hidden px-4 py-1.5 text-xs text-ink-muted border-b border-border-hairline bg-surface-subtle">Scroll horizontally to view all columns.</p>
            <table className="w-full min-w-[640px] text-left border-collapse">
              <thead>
                <tr className="bg-surface-muted border-b border-border-hairline text-xs uppercase tracking-wider text-ink-subtle">
                  <th className="px-4 py-2.5 font-semibold">Label</th>
                  <th className="px-4 py-2.5 font-semibold">Path</th>
                  <th className="px-4 py-2.5 font-semibold">Menu</th>
                  <th className="px-4 py-2.5 font-semibold">Parent</th>
                  <th className="px-4 py-2.5 font-semibold">Order</th>
                  <th className="px-4 py-2.5 font-semibold">State</th>
                  {canManage && <th className="px-4 py-2.5 font-semibold text-right">Actions</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline text-xs">
                {filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-surface-muted/50">
                    <td className="px-4 py-3 font-medium text-ink whitespace-nowrap">
                      {item.parentId ? (
                        <span className="inline-flex items-center gap-1.5 text-ink-muted">
                          <span aria-hidden="true">↳</span>
                          <span className="text-ink">{item.label}</span>
                        </span>
                      ) : (
                        item.label
                      )}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-muted max-w-[220px] truncate">
                      {item.toPath}
                    </td>
                    <td className="px-4 py-3 text-ink-muted whitespace-nowrap">
                      {MENU_LOCATIONS.find((l) => l.value === item.menuLocation)?.label ?? item.menuLocation}
                    </td>
                    <td className="px-4 py-3 text-ink-subtle whitespace-nowrap">
                      {item.parentId ? parentLabelMap.get(item.parentId) ?? item.parentId : '—'}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-ink-muted">{item.sortOrder}</td>
                    <td className="px-4 py-3">
                      <StatusBadge status={item.isActive ? 'active' : 'archived'} />
                    </td>
                    {canManage && (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setFormError(null);
                              setIsNew(false);
                              setEditing({ ...item });
                            }}
                            aria-label={`Edit ${item.label}`}
                            className="p-2 rounded border border-border-hairline text-ink-muted hover:text-ink hover:bg-surface-muted cursor-pointer"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(item)}
                            aria-label={`Delete ${item.label}`}
                            className="p-2 rounded border border-border-hairline text-status-danger hover:bg-status-danger/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing && (
        <AdminModal
          title={isNew ? 'Add Navigation Link' : `Edit "${editing.label}"`}
          onClose={() => setEditing(null)}
        >
          <form onSubmit={handleSave} className="space-y-4">
            {formError && (
              <div className="rounded-md border border-status-danger/30 bg-status-danger/10 px-3 py-2 text-xs text-status-danger">
                {formError}
              </div>
            )}
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Label *</label>
                <input
                  type="text"
                  required
                  maxLength={100}
                  value={editing.label}
                  onChange={(e) => setEditing({ ...editing, label: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-md border border-border-control bg-surface"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Menu Location *</label>
                <select
                  value={editing.menuLocation}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      menuLocation: e.target.value as NavigationItem['menuLocation'],
                      parentId: null,
                    })
                  }
                  className="w-full px-3 py-2 text-xs rounded-md border border-border-control bg-surface"
                >
                  {MENU_LOCATIONS.map((loc) => (
                    <option key={loc.value} value={loc.value}>
                      {loc.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Destination Path *</label>
              <input
                type="text"
                required
                maxLength={300}
                value={editing.toPath}
                onChange={(e) => setEditing({ ...editing, toPath: e.target.value })}
                placeholder="/research or https://..."
                className="w-full px-3 py-2 text-xs font-mono rounded-md border border-border-control bg-surface"
              />
            </div>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Parent Item (Optional)</label>
                <select
                  value={editing.parentId ?? ''}
                  onChange={(e) =>
                    setEditing({ ...editing, parentId: e.target.value ? e.target.value : null })
                  }
                  className="w-full px-3 py-2 text-xs rounded-md border border-border-control bg-surface"
                >
                  <option value="">None (Top-level link)</option>
                  {topLevelOptions.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Sort Order</label>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={editing.sortOrder}
                  onChange={(e) =>
                    setEditing({ ...editing, sortOrder: Number.parseInt(e.target.value || '0', 10) })
                  }
                  className="w-full px-3 py-2 text-xs rounded-md border border-border-control bg-surface"
                />
              </div>
            </div>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-ink cursor-pointer">
              <input
                type="checkbox"
                checked={editing.isActive}
                onChange={(e) => setEditing({ ...editing, isActive: e.target.checked })}
                className="rounded border-border-control"
              />
              Visible on public website
            </label>
            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-md border border-border-hairline text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover cursor-pointer"
              >
                Save Menu Item
              </button>
            </div>
          </form>
        </AdminModal>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete Navigation Link"
          message={
            childCountForDelete > 0
              ? `Delete "${deleting.label}" and its ${childCountForDelete} nested dropdown link(s)? This removes them from the public website immediately.`
              : `Delete "${deleting.label}" from the ${deleting.menuLocation.replace(/_/g, ' ')} menu?`
          }
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            deleteNavigationItem(deleting.id);
            setDeleting(null);
          }}
        />
      )}
    </div>
  );
}

/* ==================== WORK AREAS (FOCUS AREAS) MODULE ==================== */

export function AdminWorkAreasModule() {
  const { db, loadingContent, can, upsertWorkArea, deleteWorkArea } = usePlatform();
  const canEdit = can('manage_content');
  const canDelete = can('delete_content');

  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<WorkAreaInfo | null>(null);
  const [mandateText, setMandateText] = useState('');
  const [isNew, setIsNew] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<WorkAreaInfo | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...db.workAreas]
      .filter(
        (w) =>
          !q ||
          w.title.toLowerCase().includes(q) ||
          w.tagline.toLowerCase().includes(q) ||
          String(w.slug).toLowerCase().includes(q)
      )
      .sort((a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0));
  }, [db.workAreas, query]);

  const startNew = () => {
    setFormError(null);
    setIsNew(true);
    setMandateText('');
    setEditing({
      slug: '',
      title: '',
      tagline: '',
      overview: '',
      mandatePoints: [],
      relatedResearchCategory: '',
      iconName: 'BookOpen',
      displayOrder: db.workAreas.length + 1,
      status: 'published',
    });
  };

  const startEdit = (item: WorkAreaInfo) => {
    setFormError(null);
    setIsNew(false);
    setMandateText(item.mandatePoints.join('\n'));
    setEditing({ ...item });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    const normalizedSlug = slugify(editing.slug || editing.title);
    if (!normalizedSlug || !/^[a-z0-9-]+$/.test(normalizedSlug)) {
      setFormError('A valid URL slug (lowercase letters, numbers, hyphens) is required.');
      return;
    }
    if (!editing.title.trim()) {
      setFormError('Title is required.');
      return;
    }
    const mandatePoints = mandateText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const ok = upsertWorkArea({
      ...editing,
      slug: normalizedSlug,
      title: editing.title.trim(),
      tagline: editing.tagline.trim(),
      overview: editing.overview.trim(),
      mandatePoints,
    });
    if (ok) {
      setEditing(null);
      setFormError(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-headline text-xl font-bold text-ink flex items-center gap-2">
            <Compass className="w-5 h-5 text-brand-green" />
            Focus Areas (Our Work)
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Manage core institutional mandate areas displayed on the homepage and /our-work pages.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={startNew}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Focus Area
          </button>
        )}
      </div>

      <div className="bg-surface border border-border-hairline rounded-lg overflow-hidden">
        <div className="p-4 border-b border-border-hairline">
          <div className="relative max-w-md">
            <Search className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search focus areas..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-md border border-border-control bg-surface focus:outline-none focus:border-brand-green"
            />
          </div>
        </div>

        {loadingContent ? (
          <div className="p-8 text-center text-xs text-ink-muted">Loading focus areas...</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-ink-muted">No focus areas found.</div>
        ) : (
          <div className="overflow-x-auto">
            <p className="sm:hidden px-4 py-1.5 text-xs text-ink-muted border-b border-border-hairline bg-surface-subtle">Scroll horizontally to view all columns.</p>
            <table className="w-full min-w-[640px] text-left border-collapse">
              <thead>
                <tr className="bg-surface-muted border-b border-border-hairline text-xs uppercase tracking-wider text-ink-subtle">
                  <th className="px-4 py-2.5 font-semibold">Title</th>
                  <th className="px-4 py-2.5 font-semibold">Slug</th>
                  <th className="px-4 py-2.5 font-semibold">Points</th>
                  <th className="px-4 py-2.5 font-semibold">Order</th>
                  <th className="px-4 py-2.5 font-semibold">Status</th>
                  {(canEdit || canDelete) && (
                    <th className="px-4 py-2.5 font-semibold text-right">Actions</th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline text-xs">
                {filtered.map((area) => (
                  <tr key={area.slug} className="hover:bg-surface-muted/50">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink">{area.title}</p>
                      <p className="text-xs text-ink-muted line-clamp-1 max-w-sm">
                        {area.tagline}
                      </p>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-ink-muted whitespace-nowrap">
                      /our-work/{area.slug}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-ink-muted">
                      {area.mandatePoints.length}
                    </td>
                    <td className="px-4 py-3 font-mono tabular-nums text-ink-muted">
                      {area.displayOrder ?? 0}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={area.status ?? 'published'} />
                    </td>
                    {(canEdit || canDelete) && (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => startEdit(area)}
                              aria-label={`Edit ${area.title}`}
                              className="p-2 rounded border border-border-hairline text-ink-muted hover:text-ink hover:bg-surface-muted cursor-pointer"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                          )}
                          {canDelete && (
                            <button
                              type="button"
                              onClick={() => setDeleting(area)}
                              aria-label={`Delete ${area.title}`}
                              className="p-2 rounded border border-border-hairline text-status-danger hover:bg-status-danger/10 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {editing && (
        <AdminModal
          wide
          title={isNew ? 'Add Focus Area' : `Edit "${editing.title}"`}
          onClose={() => setEditing(null)}
        >
          <form onSubmit={handleSave} className="space-y-4">
            {formError && (
              <div className="rounded-md border border-status-danger/30 bg-status-danger/10 px-3 py-2 text-xs text-status-danger">
                {formError}
              </div>
            )}
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Title *</label>
                <input
                  type="text"
                  required
                  maxLength={160}
                  value={editing.title}
                  onChange={(e) => {
                    const nextTitle = e.target.value;
                    setEditing({
                      ...editing,
                      title: nextTitle,
                      slug: isNew ? slugify(nextTitle) : editing.slug,
                    });
                  }}
                  className="w-full px-3 py-2 text-xs rounded-md border border-border-control bg-surface"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">URL Slug *</label>
                <input
                  type="text"
                  required
                  disabled={!isNew}
                  value={editing.slug}
                  onChange={(e) => setEditing({ ...editing, slug: slugify(e.target.value) })}
                  className="w-full px-3 py-2 text-xs font-mono rounded-md border border-border-control bg-surface disabled:bg-surface-muted disabled:text-ink-subtle"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Tagline</label>
              <input
                type="text"
                maxLength={400}
                value={editing.tagline}
                onChange={(e) => setEditing({ ...editing, tagline: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-md border border-border-control bg-surface"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Overview</label>
              <textarea
                rows={4}
                maxLength={10000}
                value={editing.overview}
                onChange={(e) => setEditing({ ...editing, overview: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-md border border-border-control bg-surface"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">
                Mandate Points (one per line)
              </label>
              <textarea
                rows={4}
                value={mandateText}
                onChange={(e) => setMandateText(e.target.value)}
                placeholder="Support evidence-based policy analysis&#10;Convene regional peace dialogues"
                className="w-full px-3 py-2 text-xs rounded-md border border-border-control bg-surface"
              />
            </div>
            <div className="grid sm:grid-cols-4 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-ink mb-1">
                  Related Research Category
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={editing.relatedResearchCategory}
                  onChange={(e) =>
                    setEditing({ ...editing, relatedResearchCategory: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs rounded-md border border-border-control bg-surface"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Icon</label>
                <select
                  value={editing.iconName ?? 'BookOpen'}
                  onChange={(e) => setEditing({ ...editing, iconName: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-md border border-border-control bg-surface"
                >
                  {ICON_OPTIONS.map((ic) => (
                    <option key={ic} value={ic}>
                      {ic}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Order</label>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={editing.displayOrder ?? 0}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      displayOrder: Number.parseInt(e.target.value || '0', 10),
                    })
                  }
                  className="w-full px-3 py-2 text-xs rounded-md border border-border-control bg-surface"
                />
              </div>
            </div>
            <div className="max-w-xs">
              <label className="block text-xs font-semibold text-ink mb-1">Publish Status</label>
              <select
                value={editing.status ?? 'published'}
                onChange={(e) =>
                  setEditing({ ...editing, status: e.target.value as PublishStatus })
                }
                className="w-full px-3 py-2 text-xs rounded-md border border-border-control bg-surface capitalize"
              >
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s.replace(/_/g, ' ')}
                  </option>
                ))}
              </select>
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-md border border-border-hairline text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover cursor-pointer"
              >
                Save Focus Area
              </button>
            </div>
          </form>
        </AdminModal>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete Focus Area"
          message={`Are you sure you want to delete "${deleting.title}"? It will be removed from the public /our-work directory.`}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            deleteWorkArea(String(deleting.slug));
            setDeleting(null);
          }}
        />
      )}
    </div>
  );
}

/* ==================== FAQS MODULE ==================== */

export function AdminFaqsModule() {
  const { db, loadingContent, can, upsertFaq, deleteFaq } = usePlatform();
  const canEdit = can('manage_content');
  const canDelete = can('delete_content');

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | PublishStatus>('all');
  const [editing, setEditing] = useState<FaqItem | null>(null);
  const [isNew, setIsNew] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<FaqItem | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return [...db.faqs]
      .filter((f) => (statusFilter === 'all' ? true : f.status === statusFilter))
      .filter(
        (f) =>
          !q ||
          f.question.toLowerCase().includes(q) ||
          f.answer.toLowerCase().includes(q) ||
          f.category.toLowerCase().includes(q)
      )
      .sort((a, b) => a.sortOrder - b.sortOrder);
  }, [db.faqs, query, statusFilter]);

  const startNew = () => {
    const now = new Date().toISOString();
    setFormError(null);
    setIsNew(true);
    setEditing({
      id: generateId('faq'),
      question: '',
      answer: '',
      category: 'General',
      sortOrder: db.faqs.length + 1,
      status: 'published',
      createdAt: now,
      updatedAt: now,
    });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    if (editing.question.trim().length < 3) {
      setFormError('Question must be at least 3 characters.');
      return;
    }
    if (editing.answer.trim().length < 3) {
      setFormError('Answer must be at least 3 characters.');
      return;
    }
    const ok = upsertFaq({
      ...editing,
      question: editing.question.trim(),
      answer: editing.answer.trim(),
      category: editing.category.trim() || 'General',
    });
    if (ok) {
      setEditing(null);
      setFormError(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-headline text-xl font-bold text-ink flex items-center gap-2">
            <HelpCircle className="w-5 h-5 text-brand-green" />
            Frequently Asked Questions
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Create, categorize, reorder, and publish FAQs displayed on the public /faq page.
          </p>
        </div>
        {canEdit && (
          <button
            type="button"
            onClick={startNew}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover cursor-pointer shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add FAQ
          </button>
        )}
      </div>

      <div className="bg-surface border border-border-hairline rounded-lg overflow-hidden">
        <div className="p-4 border-b border-border-hairline flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-ink-subtle absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search questions or answers..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-md border border-border-control bg-surface focus:outline-none focus:border-brand-green"
            />
          </div>
          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
            className="px-3 py-2 text-xs rounded-md border border-border-control bg-surface text-ink capitalize"
          >
            <option value="all">All statuses ({db.faqs.length})</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>
                {s.replace(/_/g, ' ')}
              </option>
            ))}
          </select>
        </div>

        {loadingContent ? (
          <div className="p-8 text-center text-xs text-ink-muted">Loading FAQs...</div>
        ) : filtered.length === 0 ? (
          <div className="p-8 text-center text-xs text-ink-muted">No FAQs found.</div>
        ) : (
          <div className="divide-y divide-border-hairline">
            {filtered.map((faq) => (
              <div
                key={faq.id}
                className="p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4 hover:bg-surface-muted/40"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs text-ink-subtle tabular-nums">
                      #{faq.sortOrder}
                    </span>
                    <span className="px-2 py-0.5 rounded-sm bg-surface-muted border border-border-hairline text-xs font-medium text-ink-muted">
                      {faq.category}
                    </span>
                    <StatusBadge status={faq.status} />
                  </div>
                  <h3 className="text-sm font-semibold text-ink">{faq.question}</h3>
                  <p className="text-xs text-ink-muted leading-relaxed line-clamp-2">
                    {faq.answer}
                  </p>
                </div>
                {(canEdit || canDelete) && (
                  <div className="inline-flex items-center gap-1.5 shrink-0">
                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          setFormError(null);
                          setIsNew(false);
                          setEditing({ ...faq });
                        }}
                        aria-label={`Edit FAQ ${faq.question}`}
                        className="p-2 rounded border border-border-hairline text-ink-muted hover:text-ink hover:bg-surface-muted cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {canDelete && (
                      <button
                        type="button"
                        onClick={() => setDeleting(faq)}
                        aria-label={`Delete FAQ ${faq.question}`}
                        className="p-2 rounded border border-border-hairline text-status-danger hover:bg-status-danger/10 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {editing && (
        <AdminModal
          wide
          title={isNew ? 'Add FAQ' : 'Edit FAQ'}
          onClose={() => setEditing(null)}
        >
          <form onSubmit={handleSave} className="space-y-4">
            {formError && (
              <div className="rounded-md border border-status-danger/30 bg-status-danger/10 px-3 py-2 text-xs text-status-danger">
                {formError}
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Question *</label>
              <input
                type="text"
                required
                maxLength={400}
                value={editing.question}
                onChange={(e) => setEditing({ ...editing, question: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-md border border-border-control bg-surface"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-ink mb-1">Answer *</label>
              <textarea
                rows={5}
                required
                maxLength={4000}
                value={editing.answer}
                onChange={(e) => setEditing({ ...editing, answer: e.target.value })}
                className="w-full px-3 py-2 text-xs rounded-md border border-border-control bg-surface"
              />
            </div>
            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Category</label>
                <input
                  type="text"
                  maxLength={80}
                  value={editing.category}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-md border border-border-control bg-surface"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Sort Order</label>
                <input
                  type="number"
                  min={0}
                  max={10000}
                  value={editing.sortOrder}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      sortOrder: Number.parseInt(e.target.value || '0', 10),
                    })
                  }
                  className="w-full px-3 py-2 text-xs rounded-md border border-border-control bg-surface"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-ink mb-1">Status</label>
                <select
                  value={editing.status}
                  onChange={(e) =>
                    setEditing({ ...editing, status: e.target.value as PublishStatus })
                  }
                  className="w-full px-3 py-2 text-xs rounded-md border border-border-control bg-surface capitalize"
                >
                  {STATUS_OPTIONS.map((s) => (
                    <option key={s} value={s}>
                      {s.replace(/_/g, ' ')}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="pt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-md border border-border-hairline text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover cursor-pointer"
              >
                Save FAQ
              </button>
            </div>
          </form>
        </AdminModal>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete FAQ"
          message={`Delete "${deleting.question}"? This will remove it from the public FAQ page.`}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            deleteFaq(deleting.id);
            setDeleting(null);
          }}
        />
      )}
    </div>
  );
}

/* ==================== NOTIFICATIONS MODULE ==================== */

export function AdminNotificationsModule() {
  const {
    db,
    loadingContent,
    can,
    markNotificationRead,
    markAllNotificationsRead,
    deleteNotification,
  } = usePlatform();
  const canDelete = can('manage_settings');

  const [filter, setFilter] = useState<'all' | 'unread'>('all');
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const unreadCount = db.notifications.filter((n) => !n.isRead).length;
  const visible = useMemo(
    () => db.notifications.filter((n) => (filter === 'unread' ? !n.isRead : true)),
    [db.notifications, filter]
  );

  const deletingItem = deletingId ? db.notifications.find((n) => n.id === deletingId) : null;

  return (
    <div className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="font-headline text-xl font-bold text-ink flex items-center gap-2">
            <Bell className="w-5 h-5 text-brand-green" />
            System Notifications
          </h2>
          <p className="text-xs text-ink-muted mt-0.5">
            Track new contact messages, partnership inquiries, system events, and security alerts.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <div className="inline-flex rounded-md border border-border-hairline overflow-hidden bg-surface">
            <button
              type="button"
              onClick={() => setFilter('all')}
              className={`px-3 py-1.5 text-xs font-medium cursor-pointer ${
                filter === 'all' ? 'bg-brand-green text-white' : 'text-ink-muted hover:bg-surface-muted'
              }`}
            >
              All ({db.notifications.length})
            </button>
            <button
              type="button"
              onClick={() => setFilter('unread')}
              className={`px-3 py-1.5 text-xs font-medium cursor-pointer ${
                filter === 'unread' ? 'bg-brand-green text-white' : 'text-ink-muted hover:bg-surface-muted'
              }`}
            >
              Unread ({unreadCount})
            </button>
          </div>
          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => markAllNotificationsRead()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border-control bg-surface text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
            >
              <CheckCheck className="w-3.5 h-3.5 text-brand-green" />
              Mark All Read
            </button>
          )}
        </div>
      </div>

      <div className="bg-surface border border-border-hairline rounded-lg overflow-hidden">
        {loadingContent ? (
          <div className="p-8 text-center text-xs text-ink-muted">Loading notifications...</div>
        ) : visible.length === 0 ? (
          <div className="p-8 text-center text-xs text-ink-muted">
            {filter === 'unread' ? 'All caught up — no unread notifications.' : 'No notifications recorded yet.'}
          </div>
        ) : (
          <div className="divide-y divide-border-hairline">
            {visible.map((item) => (
              <div
                key={item.id}
                className={`p-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4 ${
                  item.isRead ? 'bg-surface' : 'bg-brand-green-tint/40'
                }`}
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {!item.isRead && (
                      <span className="inline-block w-2 h-2 rounded-full bg-brand-green" aria-label="Unread" />
                    )}
                    <span className="px-2 py-0.5 rounded-sm border border-border-hairline bg-surface text-xs font-medium text-ink-muted capitalize">
                      {item.type}
                    </span>
                    <span className="text-xs font-mono text-ink-subtle tabular-nums">
                      {new Date(item.createdAt).toLocaleString()}
                    </span>
                  </div>
                  <h3 className={`text-sm ${item.isRead ? 'font-medium text-ink-muted' : 'font-semibold text-ink'}`}>
                    {item.title}
                  </h3>
                  {item.body && <p className="text-xs text-ink-muted leading-relaxed">{item.body}</p>}
                </div>
                <div className="inline-flex items-center gap-1.5 shrink-0">
                  {!item.isRead && (
                    <button
                      type="button"
                      onClick={() => markNotificationRead(item.id)}
                      className="px-2.5 py-1.5 rounded border border-border-control bg-surface text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
                    >
                      Mark Read
                    </button>
                  )}
                  {canDelete && (
                    <button
                      type="button"
                      onClick={() => setDeletingId(item.id)}
                      aria-label={`Delete notification ${item.title}`}
                      className="p-2 rounded border border-border-hairline text-status-danger hover:bg-status-danger/10 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {deletingItem && (
        <ConfirmDialog
          title="Delete Notification"
          message={`Permanently delete "${deletingItem.title}"?`}
          onCancel={() => setDeletingId(null)}
          onConfirm={() => {
            deleteNotification(deletingItem.id);
            setDeletingId(null);
          }}
        />
      )}
    </div>
  );
}
