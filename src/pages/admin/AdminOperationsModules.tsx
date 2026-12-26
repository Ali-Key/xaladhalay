import { useState } from 'react';
import { Plus, Pencil, Trash2, Check, Archive } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import type {
  EventRecord,
  GalleryItem,
  PartnershipInquiry,
  ProgramRecord,
  PublishStatus,
  TeamMember,
} from '../../types/platform';
import { formatDateShort, generateId, slugify } from '../../utils/security';
import { AdminModal, ConfirmDialog, StatusBadge } from '../../components/admin/AdminPrimitives';
import { SafeImage } from '../../components/SafeImage';
import { SearchInput, TableEmptyRow } from '../../components/ui/InstitutionalUI';

/* ==================== PROGRAMS (/admin/programs) ==================== */
export function AdminProgramsModule() {
  const { db, can, upsertProgram, deleteProgram } = usePlatform();
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<ProgramRecord | null>(null);
  const [deleting, setDeleting] = useState<ProgramRecord | null>(null);

  const filtered = db.programs.filter((p) => {
    const q = query.trim().toLowerCase();
    return !q || p.title.toLowerCase().includes(q) || p.summary.toLowerCase().includes(q);
  });

  const startNew = () =>
    setEditing({
      id: generateId('prog'),
      title: '',
      slug: '',
      summary: '',
      description: '',
      objectives: [],
      activities: [],
      programStatus: 'active',
      publishStatus: 'draft',
      featured: false,
      updatedAt: new Date().toISOString(),
    });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Search programs..." ariaLabel="Search programs" className="flex-1 max-w-xs" />
        <button type="button" onClick={startNew} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover cursor-pointer">
          <Plus className="w-4 h-4" /> New Program
        </button>
      </div>
      <div className="bg-surface border border-border-hairline rounded-lg overflow-x-auto">
        <p className="sm:hidden px-4 py-1.5 text-xs text-ink-muted border-b border-border-hairline bg-surface-subtle">Scroll horizontally to view all columns.</p>
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="bg-surface-subtle border-b border-border-hairline text-ink-muted">
            <tr>
              <th className="px-4 py-3 font-semibold">Program Title</th>
              <th className="px-4 py-3 font-semibold">Program Status</th>
              <th className="px-4 py-3 font-semibold">Publishing</th>
              <th className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {filtered.length === 0 ? (
              <TableEmptyRow colSpan={4} message="No programs match your search." />
            ) : filtered.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3 font-medium text-ink">{p.title}</td>
                <td className="px-4 py-3"><StatusBadge status={p.programStatus} /></td>
                <td className="px-4 py-3"><StatusBadge status={p.publishStatus} /></td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex gap-1.5">
                    <button type="button" onClick={() => setEditing({ ...p })} className="p-2 rounded border border-border-hairline text-ink-muted hover:text-ink cursor-pointer" aria-label={`Edit ${p.title}`}><Pencil className="w-3.5 h-3.5" /></button>
                    {can('delete_content') && (
                      <button type="button" onClick={() => setDeleting(p)} className="p-2 rounded border border-border-hairline text-status-danger cursor-pointer" aria-label={`Delete ${p.title}`}><Trash2 className="w-3.5 h-3.5" /></button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && (
        <AdminModal title={editing.title ? 'Edit Program' : 'Create Program'} onClose={() => setEditing(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (upsertProgram({ ...editing, slug: editing.slug || slugify(editing.title) })) setEditing(null);
            }}
            className="flex flex-col gap-3 text-xs"
          >
            <label className="flex flex-col gap-1 font-semibold">Title *
              <input required value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 font-semibold">Program Status
                <select value={editing.programStatus} onChange={(e) => setEditing({ ...editing, programStatus: e.target.value as ProgramRecord['programStatus'] })} className="rounded-md border border-border-control px-3 py-2 bg-surface font-normal">
                  <option value="active">Active</option>
                  <option value="planned">Planned</option>
                  <option value="completed">Completed</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 font-semibold">Publishing
                <select value={editing.publishStatus} onChange={(e) => setEditing({ ...editing, publishStatus: e.target.value as PublishStatus })} className="rounded-md border border-border-control px-3 py-2 bg-surface font-normal">
                  <option value="draft">Draft</option>
                  {can('publish_content') && <option value="published">Published</option>}
                  <option value="archived">Archived</option>
                </select>
              </label>
            </div>
            <label className="flex flex-col gap-1 font-semibold">Summary *
              <textarea required rows={2} value={editing.summary} onChange={(e) => setEditing({ ...editing, summary: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <label className="flex flex-col gap-1 font-semibold">Description
              <textarea rows={3} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-md border border-border-hairline font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-md bg-brand-green text-white font-semibold hover:bg-brand-green-hover cursor-pointer">Save</button>
            </div>
          </form>
        </AdminModal>
      )}
      {deleting && <ConfirmDialog title="Delete Program" message={`Delete "${deleting.title}"?`} onCancel={() => setDeleting(null)} onConfirm={() => { deleteProgram(deleting.id); setDeleting(null); }} />}
    </div>
  );
}

/* ==================== EVENTS (/admin/events) ==================== */
export function AdminEventsModule() {
  const { db, can, upsertEvent, deleteEvent } = usePlatform();
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<EventRecord | null>(null);
  const [deleting, setDeleting] = useState<EventRecord | null>(null);

  const filtered = db.events.filter((ev) => {
    const q = query.trim().toLowerCase();
    return !q || ev.title.toLowerCase().includes(q) || ev.venue.toLowerCase().includes(q);
  });

  const startNew = () =>
    setEditing({
      id: generateId('evt'),
      title: '',
      slug: '',
      description: '',
      venue: 'Mogadishu, Somalia',
      date: new Date().toISOString().slice(0, 10),
      time: '09:00 – 13:00 EAT',
      registrationInfo: 'Contact info@xaladhalay.so',
      eventStatus: 'upcoming',
      publishStatus: 'draft',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <SearchInput value={query} onChange={setQuery} placeholder="Search events..." ariaLabel="Search events" className="flex-1 max-w-xs" />
        <button type="button" onClick={startNew} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover cursor-pointer">
          <Plus className="w-4 h-4" /> Schedule Event
        </button>
      </div>
      <div className="bg-surface border border-border-hairline rounded-lg overflow-x-auto">
        <p className="sm:hidden px-4 py-1.5 text-xs text-ink-muted border-b border-border-hairline bg-surface-subtle">Scroll horizontally to view all columns.</p>
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="bg-surface-subtle border-b border-border-hairline text-ink-muted">
            <tr>
              <th className="px-4 py-3 font-semibold">Event</th>
              <th className="px-4 py-3 font-semibold">Date & Venue</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {filtered.length === 0 ? (
              <TableEmptyRow colSpan={4} message="No events match your search." />
            ) : filtered.map((ev) => (
              <tr key={ev.id}>
                <td className="px-4 py-3 font-medium text-ink">{ev.title}</td>
                <td className="px-4 py-3 text-ink-muted tabular-nums">{formatDateShort(ev.date)} · {ev.venue}</td>
                <td className="px-4 py-3"><StatusBadge status={ev.eventStatus} /></td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex gap-1.5">
                    <button type="button" onClick={() => setEditing({ ...ev })} className="p-2 rounded border border-border-hairline text-ink-muted cursor-pointer" aria-label={`Edit ${ev.title}`}><Pencil className="w-3.5 h-3.5" /></button>
                    {can('delete_content') && (
                      <button type="button" onClick={() => setDeleting(ev)} className="p-2 rounded border border-border-hairline text-status-danger cursor-pointer" aria-label={`Delete ${ev.title}`}><Trash2 className="w-3.5 h-3.5" /></button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && (
        <AdminModal title={editing.title ? 'Edit Event' : 'Schedule Event'} onClose={() => setEditing(null)}>
          <form onSubmit={(e) => { e.preventDefault(); if (upsertEvent({ ...editing, slug: editing.slug || slugify(editing.title) })) setEditing(null); }} className="flex flex-col gap-3 text-xs">
            <label className="flex flex-col gap-1 font-semibold">Event Title *
              <input required value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 font-semibold">Date
                <input type="date" value={editing.date} onChange={(e) => setEditing({ ...editing, date: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
              </label>
              <label className="flex flex-col gap-1 font-semibold">Time
                <input value={editing.time} onChange={(e) => setEditing({ ...editing, time: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
              </label>
            </div>
            <label className="flex flex-col gap-1 font-semibold">Venue
              <input value={editing.venue} onChange={(e) => setEditing({ ...editing, venue: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 font-semibold">Event Status
                <select value={editing.eventStatus} onChange={(e) => setEditing({ ...editing, eventStatus: e.target.value as EventRecord['eventStatus'] })} className="rounded-md border border-border-control px-3 py-2 bg-surface font-normal">
                  <option value="upcoming">Upcoming</option>
                  <option value="past">Past</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </label>
              <label className="flex flex-col gap-1 font-semibold">Publishing
                <select value={editing.publishStatus} onChange={(e) => setEditing({ ...editing, publishStatus: e.target.value as PublishStatus })} className="rounded-md border border-border-control px-3 py-2 bg-surface font-normal">
                  <option value="draft">Draft</option>
                  <option value="in_review">In Review</option>
                  {can('publish_content') && <option value="published">Published</option>}
                  <option value="archived">Archived</option>
                </select>
              </label>
            </div>
            <label className="flex flex-col gap-1 font-semibold">Description *
              <textarea required rows={3} value={editing.description} onChange={(e) => setEditing({ ...editing, description: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-md border border-border-control font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-md bg-brand-green text-white font-semibold hover:bg-brand-green-hover cursor-pointer">Save Event</button>
            </div>
          </form>
        </AdminModal>
      )}
      {deleting && <ConfirmDialog title="Delete Event" message={`Delete "${deleting.title}"?`} onCancel={() => setDeleting(null)} onConfirm={() => { deleteEvent(deleting.id); setDeleting(null); }} />}
    </div>
  );
}

/* ==================== GALLERY (/admin/gallery) ==================== */
export function AdminGalleryModule() {
  const { db, can, upsertGalleryItem, deleteGalleryItem } = usePlatform();
  const [editing, setEditing] = useState<GalleryItem | null>(null);
  const [deleting, setDeleting] = useState<GalleryItem | null>(null);

  const startNew = () =>
    setEditing({
      id: generateId('gal'),
      title: '',
      mediaType: 'image',
      url: db.mediaAssets[0]?.url ?? '',
      caption: '',
      altText: '',
      category: 'Dialogue',
      sortOrder: db.galleryItems.length + 1,
      status: 'draft',
      createdAt: new Date().toISOString(),
    });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex justify-end">
        <button type="button" onClick={startNew} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover cursor-pointer">
          <Plus className="w-4 h-4" /> Add Gallery Item
        </button>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
        {db.galleryItems.map((item) => (
          <div key={item.id} className="bg-surface border border-border-hairline rounded-lg overflow-hidden flex flex-col">
            <div className="h-44 overflow-hidden">
              <SafeImage src={item.url} alt={item.altText} className="w-full h-full object-cover" />
            </div>
            <div className="p-4 flex flex-col gap-2 flex-1 justify-between">
              <div>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-brand-green">{item.category}</span>
                  <StatusBadge status={item.status} />
                </div>
                <h3 className="text-sm font-semibold text-ink mt-1">{item.title}</h3>
                <p className="text-xs text-ink-muted line-clamp-2 mt-0.5">{item.caption}</p>
              </div>
              <div className="flex justify-end gap-1.5 pt-2 border-t border-border-hairline">
                <button type="button" onClick={() => setEditing({ ...item })} className="p-2 rounded border border-border-hairline text-ink-muted cursor-pointer" aria-label={`Edit ${item.title}`}><Pencil className="w-3.5 h-3.5" /></button>
                {can('delete_content') && (
                  <button type="button" onClick={() => setDeleting(item)} className="p-2 rounded border border-border-hairline text-status-danger cursor-pointer" aria-label={`Delete ${item.title}`}><Trash2 className="w-3.5 h-3.5" aria-hidden="true" /></button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
      {editing && (
        <AdminModal title={editing.title ? 'Edit Gallery Item' : 'Add Gallery Item'} onClose={() => setEditing(null)}>
          <form onSubmit={(e) => { e.preventDefault(); if (upsertGalleryItem(editing)) setEditing(null); }} className="flex flex-col gap-3 text-xs">
            <label className="flex flex-col gap-1 font-semibold">Title *
              <input required value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <label className="flex flex-col gap-1 font-semibold">Image URL (or pick from Media Library)
              <input required value={editing.url} onChange={(e) => setEditing({ ...editing, url: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <label className="flex flex-col gap-1 font-semibold">Alt Text *
              <input required value={editing.altText} onChange={(e) => setEditing({ ...editing, altText: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <label className="flex flex-col gap-1 font-semibold">Status
              <select value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value as PublishStatus })} className="rounded-md border border-border-control px-3 py-2 bg-surface font-normal">
                <option value="draft">Draft</option>
                <option value="in_review">In Review</option>
                {can('publish_content') && <option value="published">Published</option>}
                <option value="archived">Archived</option>
              </select>
            </label>
            <label className="flex flex-col gap-1 font-semibold">Caption
              <textarea rows={2} value={editing.caption} onChange={(e) => setEditing({ ...editing, caption: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-md border border-border-control font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-md bg-brand-green text-white font-semibold hover:bg-brand-green-hover cursor-pointer">Save Item</button>
            </div>
          </form>
        </AdminModal>
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete Gallery Item"
          message={`Permanently delete "${deleting.title}" from the gallery?`}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            deleteGalleryItem(deleting.id);
            setDeleting(null);
          }}
        />
      )}
    </div>
  );
}

/* ==================== TEAM MEMBERS (/admin/team) ==================== */
export function AdminTeamModule() {
  const { db, can, upsertTeamMember, deleteTeamMember } = usePlatform();
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<TeamMember | null>(null);
  const [deleting, setDeleting] = useState<TeamMember | null>(null);

  const filtered = db.teamMembers.filter((m) => {
    const q = query.trim().toLowerCase();
    return !q || m.name.toLowerCase().includes(q) || m.position.toLowerCase().includes(q) || m.unit.toLowerCase().includes(q);
  });

  const startNew = () =>
    setEditing({
      id: generateId('team'),
      name: '',
      slug: '',
      position: '',
      unit: 'Research Unit',
      biography: '',
      profileNotes: '',
      displayOrder: db.teamMembers.length + 1,
      status: 'draft',
      updatedAt: new Date().toISOString(),
    });

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 flex-1 min-w-[240px]">
          <SearchInput value={query} onChange={setQuery} placeholder="Search team members..." ariaLabel="Search team members" className="flex-1 max-w-xs" />
          <p className="text-xs text-ink-muted">
            Only <strong>published</strong> profiles appear publicly.
          </p>
        </div>
        <button type="button" onClick={startNew} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover cursor-pointer">
          <Plus className="w-4 h-4" /> Add Profile
        </button>
      </div>
      <div className="bg-surface border border-border-hairline rounded-lg overflow-x-auto">
        <p className="sm:hidden px-4 py-1.5 text-xs text-ink-muted border-b border-border-hairline bg-surface-subtle">Scroll horizontally to view all columns.</p>
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead className="bg-surface-subtle border-b border-border-hairline text-ink-muted">
            <tr>
              <th className="px-4 py-3 font-semibold">Name / Unit</th>
              <th className="px-4 py-3 font-semibold">Position</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 font-semibold text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border-hairline">
            {filtered.length === 0 ? (
              <TableEmptyRow colSpan={4} message="No team profiles match your search." />
            ) : filtered.map((m) => (
              <tr key={m.id}>
                <td className="px-4 py-3 font-medium text-ink">{m.name}</td>
                <td className="px-4 py-3 text-ink-muted">{m.position}</td>
                <td className="px-4 py-3"><StatusBadge status={m.status} /></td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex gap-1.5">
                    <button type="button" onClick={() => setEditing({ ...m })} className="p-2 rounded border border-border-hairline text-ink-muted cursor-pointer" aria-label={`Edit ${m.name}`}><Pencil className="w-3.5 h-3.5" /></button>
                    {can('delete_content') && (
                      <button type="button" onClick={() => setDeleting(m)} className="p-2 rounded border border-border-hairline text-status-danger cursor-pointer" aria-label={`Delete ${m.name}`}><Trash2 className="w-3.5 h-3.5" aria-hidden="true" /></button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {editing && (
        <AdminModal title={editing.name ? 'Edit Team Profile' : 'Add Team Profile'} onClose={() => setEditing(null)}>
          <form onSubmit={(e) => { e.preventDefault(); if (upsertTeamMember({ ...editing, slug: editing.slug || slugify(editing.name) })) setEditing(null); }} className="flex flex-col gap-3 text-xs">
            <label className="flex flex-col gap-1 font-semibold">Name *
              <input required value={editing.name} onChange={(e) => setEditing({ ...editing, name: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="flex flex-col gap-1 font-semibold">Position *
                <input required value={editing.position} onChange={(e) => setEditing({ ...editing, position: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
              </label>
              <label className="flex flex-col gap-1 font-semibold">Status
                <select value={editing.status} onChange={(e) => setEditing({ ...editing, status: e.target.value as PublishStatus })} className="rounded-md border border-border-control px-3 py-2 bg-surface font-normal">
                  <option value="draft">Draft</option>
                  <option value="in_review">In Review</option>
                  {can('publish_content') && <option value="published">Published</option>}
                </select>
              </label>
            </div>
            <label className="flex flex-col gap-1 font-semibold">Biography *
              <textarea required rows={3} value={editing.biography} onChange={(e) => setEditing({ ...editing, biography: e.target.value })} className="rounded-md border border-border-control px-3 py-2 font-normal" />
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-md border border-border-hairline font-semibold cursor-pointer">Cancel</button>
              <button type="submit" className="px-4 py-2 rounded-md bg-brand-green text-white font-semibold hover:bg-brand-green-hover cursor-pointer">Save Profile</button>
            </div>
          </form>
        </AdminModal>
      )}
      {deleting && (
        <ConfirmDialog
          title="Delete Team Profile"
          message={`Permanently delete "${deleting.name}"?`}
          onCancel={() => setDeleting(null)}
          onConfirm={() => {
            deleteTeamMember(deleting.id);
            setDeleting(null);
          }}
        />
      )}
    </div>
  );
}

/* ==================== CONTACT MESSAGES (/admin/messages) ==================== */
export function AdminMessagesModule() {
  const { db, can, updateContactMessage, deleteContactMessage } = usePlatform();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-4">
      {db.contactMessages.length === 0 ? (
        <div className="bg-surface border border-border-hairline rounded-lg p-10 text-center text-sm text-ink-muted">
          No contact messages received yet. Submissions from <strong>/contact</strong> will appear here.
        </div>
      ) : (
        db.contactMessages.map((msg) => (
          <div key={msg.id} className={`bg-surface border rounded-lg p-5 flex flex-col gap-3 ${msg.read ? 'border-border-hairline' : 'border-brand-green'}`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs font-semibold text-ink">
                  {msg.subject}
                  {!msg.read && <span className="ml-2 text-brand-green">(Unread)</span>}
                </p>
                <p className="text-xs text-ink-muted mt-0.5">
                  {msg.senderName} · {msg.email} · <span className="tabular-nums">{formatDateShort(msg.submittedAt)}</span>
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => updateContactMessage(msg.id, { read: !msg.read })}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border-hairline text-xs font-semibold cursor-pointer"
                >
                  <Check className="w-3 h-3" /> {msg.read ? 'Mark Unread' : 'Mark Read'}
                </button>
                <button
                  type="button"
                  onClick={() => updateContactMessage(msg.id, { archived: !msg.archived })}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-border-hairline text-xs font-semibold cursor-pointer"
                >
                  <Archive className="w-3 h-3" /> {msg.archived ? 'Unarchive' : 'Archive'}
                </button>
                {can('delete_content') && (
                  <button
                    type="button"
                    onClick={() => setDeletingId(msg.id)}
                    className="p-2 rounded border border-border-hairline text-status-danger cursor-pointer"
                    aria-label={`Delete message from ${msg.senderName}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
            <p className="text-sm text-ink-muted leading-relaxed">{msg.message}</p>
          </div>
        ))
      )}
      {deletingId && (
        <ConfirmDialog
          title="Delete Contact Message"
          message="Permanently remove this contact message? This action is recorded in the audit log."
          onCancel={() => setDeletingId(null)}
          onConfirm={() => {
            deleteContactMessage(deletingId);
            setDeletingId(null);
          }}
        />
      )}
    </div>
  );
}

/* ==================== PARTNERSHIP INQUIRIES (/admin/inquiries) ==================== */
export function AdminInquiriesModule() {
  const { db, can, updateInquiry, deleteInquiry } = usePlatform();
  const [deletingId, setDeletingId] = useState<string | null>(null);

  return (
    <div className="flex flex-col gap-4">
      {db.partnershipInquiries.length === 0 ? (
        <div className="bg-surface border border-border-hairline rounded-lg p-10 text-center text-sm text-ink-muted">
          No partnership inquiries submitted yet. Requests from <strong>/contact?mode=partnership</strong> appear here automatically.
        </div>
      ) : (
        db.partnershipInquiries.map((inq) => (
          <div key={inq.id} className="bg-surface border border-border-hairline rounded-lg p-5 flex flex-col gap-3">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs text-brand-green font-semibold">{inq.inquiryType}</p>
                <h3 className="text-base font-semibold text-ink">{inq.organization}</h3>
                <p className="text-xs text-ink-muted">{inq.contactPerson} · {inq.email} · {formatDateShort(inq.submittedAt)}</p>
              </div>
              <div className="flex items-center gap-2">
                <select
                  aria-label={`Status for ${inq.organization}`}
                  value={inq.status}
                  onChange={(e) => updateInquiry(inq.id, { status: e.target.value as PartnershipInquiry['status'] })}
                  className="rounded-md border border-border-control px-2.5 py-1 text-xs bg-surface font-medium"
                >
                  <option value="new">New</option>
                  <option value="in_review">In Review</option>
                  <option value="responded">Responded</option>
                  <option value="archived">Archived</option>
                </select>
                {can('delete_content') && (
                  <button
                    type="button"
                    onClick={() => setDeletingId(inq.id)}
                    className="p-2 rounded border border-border-hairline text-status-danger cursor-pointer"
                    aria-label={`Delete inquiry from ${inq.organization}`}
                  >
                    <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>
            <p className="text-sm text-ink-muted leading-relaxed">{inq.message}</p>
            <label className="flex flex-col gap-1 text-xs font-semibold text-ink-muted pt-2 border-t border-border-hairline">
              Internal Notes
              <input
                defaultValue={inq.internalNotes}
                onBlur={(e) => updateInquiry(inq.id, { internalNotes: e.target.value })}
                placeholder="Add internal review note (auto-saves on blur)..."
                className="rounded-md border border-border-control px-3 py-1.5 text-xs font-normal text-ink"
              />
            </label>
          </div>
        ))
      )}
      {deletingId && (
        <ConfirmDialog
          title="Delete Partnership Inquiry"
          message="Permanently remove this partnership inquiry? This action is recorded in the audit log."
          onCancel={() => setDeletingId(null)}
          onConfirm={() => {
            deleteInquiry(deletingId);
            setDeletingId(null);
          }}
        />
      )}
    </div>
  );
}
