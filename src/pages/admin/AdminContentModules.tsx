import { useMemo, useState } from 'react';
import { Plus, Pencil, Trash2, Search, Upload } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import type {
  NewsArticle,
  PageRecord,
  Publication,
  PublicationCategorySlug,
  PublishStatus,
  ResearchProject,
  ResearchStatus,
} from '../../types/platform';
import {
  formatDateShort,
  generateId,
  slugify,
  validateUploadFile,
} from '../../utils/security';
import { AdminModal, ConfirmDialog, StatusBadge } from '../../components/admin/AdminPrimitives';
import { SearchInput, TableEmptyRow } from '../../components/ui/InstitutionalUI';

/* ==================== WEBSITE PAGES (/admin/pages) ==================== */
export function AdminPagesModule() {
  const { db, can, upsertPage, deletePage } = usePlatform();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [editing, setEditing] = useState<PageRecord | null>(null);
  const [deleting, setDeleting] = useState<PageRecord | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return db.pages.filter((p) => {
      const mQ = !q || p.title.toLowerCase().includes(q) || p.slug.toLowerCase().includes(q);
      const mS = statusFilter === 'all' || p.status === statusFilter;
      return mQ && mS;
    });
  }, [db.pages, query, statusFilter]);

  const startNew = () =>
    setEditing({
      id: generateId('page'),
      title: '',
      slug: '',
      shortDescription: '',
      content: '',
      seoTitle: '',
      metaDescription: '',
      status: 'draft',
      updatedAt: new Date().toISOString(),
      updatedBy: '',
    });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.title.trim()) return;
    const saved = upsertPage({
      ...editing,
      slug: editing.slug.trim() || slugify(editing.title),
    });
    if (saved) setEditing(null);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-4 h-4 text-ink-subtle absolute left-3 top-2.5 pointer-events-none" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search pages..."
              className="w-full rounded-md border border-border-hairline bg-surface pl-9 pr-3 py-2 text-xs"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-md border border-border-control bg-surface px-3 py-2 text-xs"
          >
            <option value="all">All Statuses</option>
            <option value="published">Published</option>
            <option value="draft">Draft</option>
            <option value="in_review">In Review</option>
            <option value="archived">Archived</option>
          </select>
        </div>
        <button
          type="button"
          onClick={startNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover cursor-pointer"
        >
          <Plus className="w-4 h-4" /> Create Page
        </button>
      </div>

      <div className="bg-surface border border-border-hairline rounded-lg overflow-x-auto">
        <p className="sm:hidden px-4 py-1.5 text-xs text-ink-muted border-b border-border-hairline bg-surface-subtle">Scroll horizontally to view all columns.</p>
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="bg-surface-subtle border-b border-border-hairline text-ink-muted">
            <tr>
              <th className="px-4 py-3 font-semibold">Page Title</th>
              <th className="px-4 py-3 font-semibold">Slug</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold">Last Updated</th>
              <th className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {filtered.length === 0 ? (
              <TableEmptyRow colSpan={5} message="No pages match the current search or status filter." />
            ) : filtered.map((p) => (
              <tr key={p.id} className="hover:bg-surface-subtle/60">
                <td className="px-4 py-3 font-medium text-ink">{p.title}</td>
                <td className="px-4 py-3 font-mono text-ink-muted">/{p.slug}</td>
                <td className="px-4 py-3"><StatusBadge status={p.status} /></td>
                <td className="px-4 py-3 text-ink-muted tabular-nums">{formatDateShort(p.updatedAt)}</td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <button type="button" onClick={() => setEditing({ ...p })} className="p-2 rounded border border-border-hairline text-ink-muted hover:text-ink cursor-pointer" aria-label={`Edit ${p.title}`}>
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {can('delete_content') && (
                      <button type="button" onClick={() => setDeleting(p)} className="p-2 rounded border border-border-hairline text-status-danger hover:bg-status-danger-bg cursor-pointer" aria-label={`Delete ${p.title}`}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <AdminModal title={editing.title ? `Edit Page: ${editing.title}` : 'Create Page'} onClose={() => setEditing(null)} wide>
          <form onSubmit={handleSave} className="flex flex-col gap-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 font-semibold">
                Page Title *
                <input required value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
              </label>
              <label className="flex flex-col gap-1 font-semibold">
                Slug
                <input value={editing.slug} onChange={(e) => setEditing({ ...editing, slug: e.target.value })} placeholder="auto-generated" className="rounded-md border border-border-control px-3 py-2 font-mono font-normal" />
              </label>
            </div>
            <label className="flex flex-col gap-1 font-semibold">
              Short Description
              <input value={editing.shortDescription} onChange={(e) => setEditing({ ...editing, shortDescription: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <label className="flex flex-col gap-1 font-semibold">
              Main Content
              <textarea rows={5} value={editing.content} onChange={(e) => setEditing({ ...editing, content: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 font-semibold">
                SEO Title
                <input value={editing.seoTitle} onChange={(e) => setEditing({ ...editing, seoTitle: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
              </label>
              <label className="flex flex-col gap-1 font-semibold">
                Status
                <select value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value as PublishStatus })} className="rounded-md border border-border-control px-3 py-2 bg-surface font-normal">
                  <option value="draft">Draft</option>
                  <option value="in_review">In Review</option>
                  {can('publish_content') && <option value="published">Published</option>}
                  <option value="archived">Archived</option>
                </select>
              </label>
            </div>
            <label className="flex flex-col gap-1 font-semibold">
              Meta Description
              <input value={editing.metaDescription} onChange={(e) => setEditing({ ...editing, metaDescription: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-md border border-border-hairline font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-md bg-brand-green text-white font-semibold hover:bg-brand-green-hover cursor-pointer">Save Page</button>
            </div>
          </form>
        </AdminModal>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete Website Page"
          message={`Permanently delete "${deleting.title}"? This action is recorded in the audit log.`}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            deletePage(deleting.id);
            setDeleting(null);
          }}
        />
      )}
    </div>
  );
}

/* ==================== RESEARCH PROJECTS (/admin/research) ==================== */
export function AdminResearchModule() {
  const { db, can, upsertResearch, deleteResearch } = usePlatform();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [editing, setEditing] = useState<ResearchProject | null>(null);
  const [objectivesText, setObjectivesText] = useState('');
  const [deleting, setDeleting] = useState<ResearchProject | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return db.researchProjects.filter((r) => {
      const mQ =
        !q ||
        r.title.toLowerCase().includes(q) ||
        r.region.toLowerCase().includes(q) ||
        r.categoryName.toLowerCase().includes(q);
      const mS = statusFilter === 'all' || r.publishStatus === statusFilter;
      return mQ && mS;
    });
  }, [db.researchProjects, query, statusFilter]);

  const startNew = () => {
    setObjectivesText('');
    setEditing({
      id: generateId('res'),
      title: '',
      slug: '',
      categoryId: db.researchCategories[0]?.id ?? 'rc-1',
      categoryName: db.researchCategories[0]?.name ?? 'Historical Research',
      projectStatus: 'ongoing',
      publishStatus: 'draft',
      region: 'Mogadishu',
      phaseLabel: 'Scoping & Review',
      summary: '',
      description: '',
      objectives: [],
      methodology: '',
      leadUnit: 'Xaladhalay Research Unit',
      startYear: String(new Date().getFullYear()),
      featured: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  };

  const openEdit = (item: ResearchProject) => {
    setObjectivesText(item.objectives.join('\n'));
    setEditing({ ...item });
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.title.trim()) return;
    const cat = db.researchCategories.find((c) => c.id === editing.categoryId);
    const saved = upsertResearch({
      ...editing,
      slug: editing.slug.trim() || slugify(editing.title),
      categoryName: cat?.name ?? editing.categoryName,
      objectives: objectivesText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
    });
    if (saved) setEditing(null);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search research projects..."
            ariaLabel="Search research projects"
            className="flex-1 max-w-xs"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter research by publishing status"
            className="rounded-md border border-border-control bg-surface px-3 py-2 text-xs"
          >
            <option value="all">All Statuses</option>
            <option value="published">Published</option>
            <option value="in_review">In Review</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
        </div>
        <button
          type="button"
          onClick={startNew}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover cursor-pointer"
        >
          <Plus className="w-4 h-4" /> New Research Project
        </button>
      </div>

      <div className="bg-surface border border-border-hairline rounded-lg overflow-x-auto">
        <p className="sm:hidden px-4 py-1.5 text-xs text-ink-muted border-b border-border-hairline bg-surface-subtle">Scroll horizontally to view all columns.</p>
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="bg-surface-subtle border-b border-border-hairline text-ink-muted">
            <tr>
              <th className="px-4 py-3 font-semibold">Project Title</th>
              <th className="px-4 py-3 font-semibold">Category</th>
              <th className="px-4 py-3 font-semibold">Project Status</th>
              <th className="px-4 py-3 font-semibold">Publishing</th>
              <th className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {filtered.length === 0 ? (
              <TableEmptyRow colSpan={5} message="No research projects match the current filter." />
            ) : filtered.map((item) => (
              <tr key={item.id} className="hover:bg-surface-subtle/60">
                <td className="px-4 py-3">
                  <p className="font-medium text-ink">{item.title}</p>
                  <p className="text-xs text-ink-subtle">{item.region} · {item.startYear}</p>
                </td>
                <td className="px-4 py-3 text-ink-muted">{item.categoryName}</td>
                <td className="px-4 py-3"><StatusBadge status={item.projectStatus} /></td>
                <td className="px-4 py-3"><StatusBadge status={item.publishStatus} /></td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <button type="button" onClick={() => openEdit(item)} className="p-2 rounded border border-border-hairline text-ink-muted hover:text-ink cursor-pointer" aria-label={`Edit ${item.title}`}>
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {can('delete_content') && (
                      <button type="button" onClick={() => setDeleting(item)} className="p-2 rounded border border-border-hairline text-status-danger hover:bg-status-danger-bg cursor-pointer" aria-label={`Delete ${item.title}`}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <AdminModal title={editing.title ? 'Edit Research Project' : 'New Research Project'} onClose={() => setEditing(null)} wide>
          <form onSubmit={handleSave} className="flex flex-col gap-4 text-xs">
            <label className="flex flex-col gap-1 font-semibold">
              Title *
              <input required value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="flex flex-col gap-1 font-semibold">
                Category
                <select value={editing.categoryId} onChange={(e) => setEditing({ ...editing, categoryId: e.target.value })} className="rounded-md border border-border-control px-3 py-2 bg-surface font-normal">
                  {db.researchCategories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1 font-semibold">
                Project Status
                <select value={editing.projectStatus} onChange={(e) => setEditing({ ...editing, projectStatus: e.target.value as ResearchStatus })} className="rounded-md border border-border-control px-3 py-2 bg-surface font-normal">
                  <option value="ongoing">Ongoing</option>
                  <option value="completed">Completed</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 font-semibold">
                Publishing Status
                <select value={editing.publishStatus} onChange={(e) => setEditing({ ...editing, publishStatus: e.target.value as PublishStatus })} className="rounded-md border border-border-control px-3 py-2 bg-surface font-normal">
                  <option value="draft">Draft</option>
                  <option value="in_review">In Review</option>
                  {can('publish_content') && <option value="published">Published</option>}
                  <option value="archived">Archived</option>
                </select>
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="flex flex-col gap-1 font-semibold">
                Region
                <input value={editing.region} onChange={(e) => setEditing({ ...editing, region: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
              </label>
              <label className="flex flex-col gap-1 font-semibold">
                Phase Label
                <input value={editing.phaseLabel} onChange={(e) => setEditing({ ...editing, phaseLabel: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
              </label>
              <label className="flex flex-col gap-1 font-semibold">
                Start Year
                <input value={editing.startYear} onChange={(e) => setEditing({ ...editing, startYear: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-mono font-normal" />
              </label>
            </div>
            <label className="flex flex-col gap-1 font-semibold">
              Summary *
              <textarea required rows={2} value={editing.summary} onChange={(e) => setEditing({ ...editing, summary: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <label className="flex flex-col gap-1 font-semibold">
              Full Description
              <textarea rows={3} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <label className="flex flex-col gap-1 font-semibold">
              Objectives (one per line)
              <textarea rows={3} value={objectivesText} onChange={(e) => setObjectivesText(e.target.value)} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <label className="flex flex-col gap-1 font-semibold">
              Methodology
              <textarea rows={2} value={editing.methodology} onChange={(e) => setEditing({ ...editing, methodology: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-md border border-border-hairline font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-md bg-brand-green text-white font-semibold hover:bg-brand-green-hover cursor-pointer">Save Project</button>
            </div>
          </form>
        </AdminModal>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete Research Project"
          message={`Delete "${deleting.title}" permanently?`}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            deleteResearch(deleting.id);
            setDeleting(null);
          }}
        />
      )}
    </div>
  );
}

/* ==================== PUBLICATIONS (/admin/publications) ==================== */
export function AdminPublicationsModule() {
  const { db, can, upsertPublication, deletePublication, notify } = usePlatform();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [editing, setEditing] = useState<Publication | null>(null);
  const [deleting, setDeleting] = useState<Publication | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return db.publications.filter((p) => {
      const mQ =
        !q ||
        p.title.toLowerCase().includes(q) ||
        p.author.toLowerCase().includes(q) ||
        p.categoryName.toLowerCase().includes(q);
      const mS = statusFilter === 'all' || p.status === statusFilter;
      return mQ && mS;
    });
  }, [db.publications, query, statusFilter]);

  const startNew = () =>
    setEditing({
      id: generateId('pub'),
      title: '',
      slug: '',
      author: 'Xaladhalay Research Desk',
      abstract: '',
      publicationDate: new Date().toISOString().slice(0, 10),
      year: String(new Date().getFullYear()),
      categorySlug: 'policy-briefs',
      categoryName: 'Policy Briefs',
      status: 'draft',
      featured: false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

  const handleFileAttach = (file: File | undefined) => {
    if (!file || !editing) return;
    const err = validateUploadFile(file);
    if (err) {
      notify('Upload rejected', err, 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setEditing((prev) =>
        prev
          ? {
              ...prev,
              pdfUrl: typeof reader.result === 'string' ? reader.result : undefined,
              pdfFileName: file.name,
            }
          : prev
      );
      notify('File attached', `${file.name} ready to save.`);
    };
    reader.readAsDataURL(file);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.title.trim()) return;
    const cat = db.publicationCategories.find((c) => c.slug === editing.categorySlug);
    const saved = upsertPublication({
      ...editing,
      slug: editing.slug.trim() || slugify(editing.title),
      categoryName: cat?.name ?? editing.categoryName,
      year: editing.publicationDate.slice(0, 4) || editing.year,
    });
    if (saved) setEditing(null);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search publications..."
            ariaLabel="Search publications"
            className="flex-1 max-w-xs"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter publications by status"
            className="rounded-md border border-border-control bg-surface px-3 py-2 text-xs"
          >
            <option value="all">All Statuses</option>
            <option value="published">Published</option>
            <option value="in_review">In Review</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
        </div>
        <button type="button" onClick={startNew} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover cursor-pointer">
          <Plus className="w-4 h-4" /> Add Publication
        </button>
      </div>

      <div className="bg-surface border border-border-hairline rounded-lg overflow-x-auto">
        <p className="sm:hidden px-4 py-1.5 text-xs text-ink-muted border-b border-border-hairline bg-surface-subtle">Scroll horizontally to view all columns.</p>
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="bg-surface-subtle border-b border-border-hairline text-ink-muted">
            <tr>
              <th className="px-4 py-3 font-semibold">Title</th>
              <th className="px-4 py-3 font-semibold">Category</th>
              <th className="px-4 py-3 font-semibold">File</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {filtered.length === 0 ? (
              <TableEmptyRow colSpan={5} message="No publications match the current filter." />
            ) : filtered.map((pub) => (
              <tr key={pub.id} className="hover:bg-surface-subtle/60">
                <td className="px-4 py-3">
                  <p className="font-medium text-ink">{pub.title}</p>
                  <p className="text-xs text-ink-subtle">{pub.author} · {pub.year}</p>
                </td>
                <td className="px-4 py-3 text-ink-muted">{pub.categoryName}</td>
                <td className="px-4 py-3 font-mono text-xs text-ink-muted">
                  {pub.pdfFileName ? pub.pdfFileName : 'No file'}
                </td>
                <td className="px-4 py-3"><StatusBadge status={pub.status} /></td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <button type="button" onClick={() => setEditing({ ...pub })} className="p-2 rounded border border-border-hairline text-ink-muted hover:text-ink cursor-pointer" aria-label={`Edit ${pub.title}`}>
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {can('delete_content') && (
                      <button type="button" onClick={() => setDeleting(pub)} className="p-2 rounded border border-border-hairline text-status-danger hover:bg-status-danger-bg cursor-pointer" aria-label={`Delete ${pub.title}`}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <AdminModal title={editing.title ? 'Edit Publication' : 'Add Publication'} onClose={() => setEditing(null)} wide>
          <form onSubmit={handleSave} className="flex flex-col gap-4 text-xs">
            <label className="flex flex-col gap-1 font-semibold">
              Title *
              <input required value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="flex flex-col gap-1 font-semibold">
                Category
                <select value={editing.categorySlug} onChange={(e) => setEditing({ ...editing, categorySlug: e.target.value as PublicationCategorySlug })} className="rounded-md border border-border-control px-3 py-2 bg-surface font-normal">
                  {db.publicationCategories.map((c) => <option key={c.id} value={c.slug}>{c.name}</option>)}
                </select>
              </label>
              <label className="flex flex-col gap-1 font-semibold">
                Publication Date
                <input type="date" value={editing.publicationDate} onChange={(e) => setEditing({ ...editing, publicationDate: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
              </label>
              <label className="flex flex-col gap-1 font-semibold">
                Status
                <select value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value as PublishStatus })} className="rounded-md border border-border-control px-3 py-2 bg-surface font-normal">
                  <option value="draft">Draft</option>
                  <option value="in_review">In Review</option>
                  {can('publish_content') && <option value="published">Published</option>}
                  <option value="archived">Archived</option>
                </select>
              </label>
            </div>
            <label className="flex flex-col gap-1 font-semibold">
              Author / Research Unit
              <input value={editing.author} onChange={(e) => setEditing({ ...editing, author: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <label className="flex flex-col gap-1 font-semibold">
              Abstract *
              <textarea required rows={4} value={editing.abstract} onChange={(e) => setEditing({ ...editing, abstract: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <div className="border border-dashed border-border-strong rounded-md p-4 flex flex-wrap items-center justify-between gap-3 bg-surface-subtle">
              <div>
                <p className="font-semibold text-ink">PDF Document Upload (Max 5 MB)</p>
                <p className="text-xs text-ink-muted">{editing.pdfFileName ?? 'No PDF file attached yet.'}</p>
              </div>
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-border-hairline bg-surface font-semibold cursor-pointer hover:bg-surface-muted">
                <Upload className="w-3.5 h-3.5" />
                Attach File
                <input
                  type="file"
                  accept="application/pdf,image/jpeg,image/png,image/webp"
                  className="sr-only"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    handleFileAttach(file);
                  }}
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-md border border-border-hairline font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-md bg-brand-green text-white font-semibold hover:bg-brand-green-hover cursor-pointer">Save Publication</button>
            </div>
          </form>
        </AdminModal>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete Publication"
          message={`Delete "${deleting.title}" from the publications library?`}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            deletePublication(deleting.id);
            setDeleting(null);
          }}
        />
      )}
    </div>
  );
}

/* ==================== NEWS & ARTICLES (/admin/news) ==================== */
export function AdminNewsModule() {
  const { db, can, upsertNews, deleteNews } = usePlatform();
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [editing, setEditing] = useState<NewsArticle | null>(null);
  const [deleting, setDeleting] = useState<NewsArticle | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return db.newsArticles.filter((n) => {
      const mQ = !q || n.title.toLowerCase().includes(q) || n.category.toLowerCase().includes(q);
      const mS = statusFilter === 'all' || n.status === statusFilter;
      return mQ && mS;
    });
  }, [db.newsArticles, query, statusFilter]);

  const startNew = () =>
    setEditing({
      id: generateId('news'),
      title: '',
      slug: '',
      summary: '',
      content: '',
      author: 'Editorial Desk',
      category: 'Institutional Update',
      tags: [],
      publicationDate: new Date().toISOString().slice(0, 10),
      status: 'draft',
      seoTitle: '',
      metaDescription: '',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing || !editing.title.trim()) return;
    const saved = upsertNews({
      ...editing,
      slug: editing.slug.trim() || slugify(editing.title),
    });
    if (saved) setEditing(null);
  };

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-[240px]">
          <SearchInput
            value={query}
            onChange={setQuery}
            placeholder="Search articles..."
            ariaLabel="Search news articles"
            className="flex-1 max-w-xs"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter news articles by status"
            className="rounded-md border border-border-control bg-surface px-3 py-2 text-xs"
          >
            <option value="all">All Statuses</option>
            <option value="published">Published</option>
            <option value="in_review">In Review</option>
            <option value="draft">Draft</option>
            <option value="archived">Archived</option>
          </select>
        </div>
        <button type="button" onClick={startNew} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover cursor-pointer">
          <Plus className="w-4 h-4" /> New Article
        </button>
      </div>

      <div className="bg-surface border border-border-hairline rounded-lg overflow-x-auto">
        <p className="sm:hidden px-4 py-1.5 text-xs text-ink-muted border-b border-border-hairline bg-surface-subtle">Scroll horizontally to view all columns.</p>
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="bg-surface-subtle border-b border-border-hairline text-ink-muted">
            <tr>
              <th className="px-4 py-3 font-semibold">Headline</th>
              <th className="px-4 py-3 font-semibold">Category</th>
              <th className="px-4 py-3 font-semibold">Date</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {filtered.length === 0 ? (
              <TableEmptyRow colSpan={5} message="No articles match the current filter." />
            ) : filtered.map((n) => (
              <tr key={n.id} className="hover:bg-surface-subtle/60">
                <td className="px-4 py-3 font-medium text-ink">{n.title}</td>
                <td className="px-4 py-3 text-ink-muted">{n.category}</td>
                <td className="px-4 py-3 text-ink-muted tabular-nums">{formatDateShort(n.publicationDate)}</td>
                <td className="px-4 py-3"><StatusBadge status={n.status} /></td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-1.5">
                    <button type="button" onClick={() => setEditing({ ...n })} className="p-2 rounded border border-border-hairline text-ink-muted hover:text-ink cursor-pointer" aria-label={`Edit ${n.title}`}>
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    {can('delete_content') && (
                      <button type="button" onClick={() => setDeleting(n)} className="p-2 rounded border border-border-hairline text-status-danger hover:bg-status-danger-bg cursor-pointer" aria-label={`Delete ${n.title}`}>
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {editing && (
        <AdminModal title={editing.title ? 'Edit Article' : 'New Article'} onClose={() => setEditing(null)} wide>
          <form onSubmit={handleSave} className="flex flex-col gap-4 text-xs">
            <label className="flex flex-col gap-1 font-semibold">
              Headline *
              <input required value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <label className="flex flex-col gap-1 font-semibold">
                Category
                <input value={editing.category} onChange={(e) => setEditing({ ...editing, category: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
              </label>
              <label className="flex flex-col gap-1 font-semibold">
                Publication Date
                <input type="date" value={editing.publicationDate} onChange={(e) => setEditing({ ...editing, publicationDate: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
              </label>
              <label className="flex flex-col gap-1 font-semibold">
                Status
                <select value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value as PublishStatus })} className="rounded-md border border-border-control px-3 py-2 bg-surface font-normal">
                  <option value="draft">Draft</option>
                  <option value="in_review">In Review</option>
                  {can('publish_content') && <option value="published">Published</option>}
                  <option value="archived">Archived</option>
                </select>
              </label>
            </div>
            <label className="flex flex-col gap-1 font-semibold">
              Summary *
              <textarea required rows={2} value={editing.summary} onChange={(e) => setEditing({ ...editing, summary: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <label className="flex flex-col gap-1 font-semibold">
              Article Body
              <textarea rows={5} value={editing.content} onChange={(e) => setEditing({ ...editing, content: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-md border border-border-hairline font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-md bg-brand-green text-white font-semibold hover:bg-brand-green-hover cursor-pointer">Save Article</button>
            </div>
          </form>
        </AdminModal>
      )}

      {deleting && (
        <ConfirmDialog
          title="Delete Article"
          message={`Permanently delete "${deleting.title}"?`}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            deleteNews(deleting.id);
            setDeleting(null);
          }}
        />
      )}
    </div>
  );
}
