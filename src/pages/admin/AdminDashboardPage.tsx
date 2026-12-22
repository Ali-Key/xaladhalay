import { Link } from 'react-router-dom';
import {
  BookOpen,
  FlaskConical,
  Newspaper,
  FileEdit,
  Layers,
  Calendar,
  Mail,
  Handshake,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { usePlatform } from '../../context/PlatformContext';
import { formatDateShort } from '../../utils/security';

export function AdminDashboardPage() {
  const { db, can } = usePlatform();

  const totalPublications = db.publications.length;
  const totalResearch = db.researchProjects.length;
  const publishedArticles = db.newsArticles.filter((n) => n.status === 'published').length;
  const draftArticles =
    db.newsArticles.filter((n) => n.status === 'draft').length +
    db.publications.filter((p) => p.status === 'draft').length +
    db.researchProjects.filter((r) => r.publishStatus === 'draft').length;
  const activePrograms = db.programs.filter((p) => p.programStatus === 'active').length;
  const upcomingEvents = db.events.filter((e) => e.eventStatus === 'upcoming').length;
  const unreadMessages = db.contactMessages.filter((m) => !m.read && !m.archived).length;
  const partnershipInquiries = db.partnershipInquiries.length;

  const stats = [
    { label: 'Total Publications', value: totalPublications, icon: BookOpen, to: '/admin/publications', sub: `${db.publications.filter((p) => p.status === 'published').length} published` },
    { label: 'Research Projects', value: totalResearch, icon: FlaskConical, to: '/admin/research', sub: `${db.researchProjects.filter((r) => r.projectStatus === 'ongoing').length} ongoing` },
    { label: 'Published Articles', value: publishedArticles, icon: Newspaper, to: '/admin/news', sub: 'Public news & insights' },
    { label: 'Draft Records', value: draftArticles, icon: FileEdit, to: '/admin/pages', sub: 'Across research, pubs & news' },
    { label: 'Active Programs', value: activePrograms, icon: Layers, to: '/admin/programs', sub: `${db.programs.length} total records` },
    { label: 'Upcoming Events', value: upcomingEvents, icon: Calendar, to: '/admin/events', sub: 'Scheduled forums' },
    { label: 'Unread Messages', value: unreadMessages, icon: Mail, to: '/admin/messages', sub: `${db.contactMessages.length} total received` },
    { label: 'Partnership Inquiries', value: partnershipInquiries, icon: Handshake, to: '/admin/inquiries', sub: `${db.partnershipInquiries.filter((i) => i.status === 'new').length} new` },
  ];

  // Genuine live database counts for visualizations (zero fabricated data)
  const inventoryData = [
    { name: 'Pages', count: db.pages.length },
    { name: 'Research', count: db.researchProjects.length },
    { name: 'Publications', count: db.publications.length },
    { name: 'Programs', count: db.programs.length },
    { name: 'News', count: db.newsArticles.length },
    { name: 'Events', count: db.events.length },
    { name: 'Gallery', count: db.galleryItems.length },
  ];

  const researchBreakdown = [
    {
      name: 'Ongoing',
      count: db.researchProjects.filter((r) => r.projectStatus === 'ongoing').length,
      color: '#1767B5',
    },
    {
      name: 'Completed',
      count: db.researchProjects.filter((r) => r.projectStatus === 'completed').length,
      color: '#075B35',
    },
    {
      name: 'Published',
      count: db.researchProjects.filter((r) => r.publishStatus === 'published').length,
      color: '#13804B',
    },
    {
      name: 'Draft',
      count: db.researchProjects.filter((r) => r.publishStatus === 'draft').length,
      color: '#8A5A00',
    },
  ];

  const recentLogs = db.auditLogs.slice(0, 7);

  return (
    <div className="flex flex-col gap-6">
      {/* Real KPI Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {stats.map((stat) => {
          const Icon = stat.icon;
          return (
            <Link
              key={stat.label}
              to={stat.to}
              className="bg-surface border border-border-hairline rounded-lg p-5 hover:border-brand-green transition-colors flex flex-col justify-between gap-3"
            >
              <div className="flex items-start justify-between gap-3">
                <p className="text-xs font-medium text-ink-muted">{stat.label}</p>
                <div className="w-8 h-8 rounded-md bg-brand-green-tint text-brand-green flex items-center justify-center shrink-0">
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div>
                <p className="text-2xl font-bold text-ink tabular-nums">{stat.value}</p>
                <p className="text-[11px] text-ink-subtle mt-0.5">{stat.sub}</p>
              </div>
            </Link>
          );
        })}
      </div>

      {/* Live Database Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-surface border border-border-hairline rounded-lg p-5 flex flex-col gap-4">
          <div>
            <h2 className="text-sm font-semibold text-ink">Content Records by Module</h2>
            <p className="text-xs text-ink-subtle">
              Live count of records stored across CMS collections
            </p>
          </div>
          <div
            className="h-64 w-full"
            role="img"
            aria-label={`Content records by module: ${inventoryData.map((d) => `${d.name} ${d.count}`).join(', ')}`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={inventoryData} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5EBE7" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#4E5E55' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#4E5E55' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#D5DDD8',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" fill="#075B35" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-surface border border-border-hairline rounded-lg p-5 flex flex-col gap-4">
          <div>
            <h2 className="text-sm font-semibold text-ink">Research Project Breakdown</h2>
            <p className="text-xs text-ink-subtle">
              Active research status and editorial publishing stage
            </p>
          </div>
          <div
            className="h-64 w-full"
            role="img"
            aria-label={`Research project breakdown: ${researchBreakdown.map((d) => `${d.name} ${d.count}`).join(', ')}`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={researchBreakdown} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5EBE7" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#4E5E55' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#4E5E55' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#D5DDD8',
                    borderRadius: '6px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {researchBreakdown.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Recent Activity & Quick Queues */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 bg-surface border border-border-hairline rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-border-hairline flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">Recent Administrative Activity</h2>
            {can('view_audit_logs') && (
              <Link to="/admin/audit-logs" className="text-xs font-semibold text-brand-green hover:underline">
                View all logs
              </Link>
            )}
          </div>
          <div className="divide-y divide-border-hairline">
            {recentLogs.map((log) => (
              <div key={log.id} className="px-5 py-3 flex items-start justify-between gap-4 text-xs">
                <div className="min-w-0">
                  <p className="text-ink font-medium">{log.summary}</p>
                  <p className="text-ink-subtle mt-0.5">
                    {log.actorName} · <span className="capitalize">{log.entityType.replace('_', ' ')}</span>
                  </p>
                </div>
                <span className="font-mono text-ink-subtle whitespace-nowrap shrink-0 tabular-nums">
                  {formatDateShort(log.timestamp)}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-surface border border-border-hairline rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-border-hairline flex items-center justify-between">
            <h2 className="text-sm font-semibold text-ink">Recent Partnership Inquiries</h2>
            <Link to="/admin/inquiries" className="text-xs font-semibold text-brand-green hover:underline">
              Manage
            </Link>
          </div>
          <div className="divide-y divide-border-hairline">
            {db.partnershipInquiries.length === 0 ? (
              <p className="px-5 py-8 text-xs text-ink-subtle text-center">
                No partnership inquiries received yet. Submissions from /contact appear here live.
              </p>
            ) : (
              db.partnershipInquiries.slice(0, 5).map((inq) => (
                <div key={inq.id} className="px-5 py-3.5 text-xs flex flex-col gap-0.5">
                  <p className="font-semibold text-ink">{inq.organization}</p>
                  <p className="text-ink-muted">
                    {inq.contactPerson} · {inq.inquiryType}
                  </p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
