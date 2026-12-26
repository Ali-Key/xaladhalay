import { useEffect, useState } from 'react';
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
  Users,
  ShieldCheck,
  KeyRound,
  UserCheck,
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
import { useAuth } from '../../context/AuthContext';
import { usePlatform } from '../../context/PlatformContext';
import { apiRequest } from '../../services/api';
import type { AdminDashboardResponse } from '../../types/auth';
import { formatDateShort } from '../../utils/security';

export function AdminDashboardPage() {
  const { hasPermission } = useAuth();
  const { db, can } = usePlatform();
  const [accountData, setAccountData] = useState<AdminDashboardResponse | null>(null);

  useEffect(() => {
    let active = true;
    apiRequest<AdminDashboardResponse>('/api/admin/dashboard')
      .then((res) => {
        if (active && res.ok && res.data) setAccountData(res.data);
      })
      .catch(() => {
        if (active) setAccountData(null);
      });
    return () => {
      active = false;
    };
  }, []);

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

  const ongoingCount = db.researchProjects.filter((r) => r.projectStatus === 'ongoing').length;
  const completedCount = db.researchProjects.filter((r) => r.projectStatus === 'completed').length;

  // Mutually exclusive editorial publishing stages (no double counting)
  const researchPublishBreakdown = [
    {
      name: 'Published',
      count: db.researchProjects.filter((r) => r.publishStatus === 'published').length,
      color: 'var(--brand-green)',
    },
    {
      name: 'In Review',
      count: db.researchProjects.filter((r) => r.publishStatus === 'in_review').length,
      color: 'var(--brand-blue-dark)',
    },
    {
      name: 'Draft',
      count: db.researchProjects.filter((r) => r.publishStatus === 'draft').length,
      color: 'var(--text-secondary)',
    },
    {
      name: 'Archived',
      count: db.researchProjects.filter((r) => r.publishStatus === 'archived').length,
      color: 'var(--border-strong)',
    },
  ];

  const recentLogs = db.auditLogs.slice(0, 7);

  return (
    <div className="flex flex-col gap-6">
      {/* Live Account & Access Management Summary */}
      {accountData && (
        <div className="bg-surface border border-border-hairline rounded-lg p-5 flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-ink">Accounts, Access &amp; Sessions</h2>
              <p className="text-xs text-ink-subtle">Live records from the institutional authentication database</p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs font-semibold">
              {hasPermission('manage_users') && (
                <Link to="/admin/users" className="text-brand-green hover:underline">Manage Users</Link>
              )}
              {hasPermission('manage_profiles') && (
                <Link to="/admin/profiles" className="text-brand-green hover:underline">Profiles</Link>
              )}
              {hasPermission('manage_roles') && (
                <Link to="/admin/roles" className="text-brand-green hover:underline">Roles</Link>
              )}
              {hasPermission('view_reports') && (
                <Link to="/admin/reports" className="text-brand-green hover:underline">Reports</Link>
              )}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {[
              { label: 'Total Accounts', value: accountData.stats.totalUsers, sub: `${accountData.stats.activeUsers} active`, icon: Users, to: '/admin/users' },
              { label: 'Member Accounts', value: accountData.stats.memberAccounts, sub: `${accountData.stats.suspendedUsers} suspended`, icon: UserCheck, to: '/admin/profiles' },
              { label: 'Admin Tier', value: accountData.stats.adminAccounts, sub: 'Restricted portal roles', icon: ShieldCheck, to: '/admin/roles' },
              { label: 'Active Sessions', value: accountData.stats.activeSessions, sub: 'Valid signed-in sessions', icon: KeyRound, to: '/admin/audit-logs' },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.label}
                  to={item.to}
                  className="rounded-md border border-border-hairline bg-surface-subtle p-4 hover:border-brand-green transition-colors flex items-center justify-between gap-3"
                >
                  <div>
                    <p className="text-xs font-medium text-ink-muted">{item.label}</p>
                    <p className="text-xl font-bold text-ink tabular-nums mt-0.5">{item.value}</p>
                    <p className="text-xs text-ink-subtle">{item.sub}</p>
                  </div>
                  <div className="w-9 h-9 rounded-md flex items-center justify-center shrink-0 bg-brand-green-tint text-brand-green">
                    <Icon className="w-4 h-4" />
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      )}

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
                <div className="w-8 h-8 rounded-md flex items-center justify-center shrink-0 bg-brand-green-tint text-brand-green">
                  <Icon className="w-4 h-4" />
                </div>
              </div>
              <div>
                <p className="text-2xl font-bold text-ink tabular-nums">{stat.value}</p>
                <p className="text-xs text-ink-subtle mt-0.5">{stat.sub}</p>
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
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--text-secondary-strong)' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: 'var(--text-secondary-strong)' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--brand-white)',
                    borderColor: 'var(--border)',
                    borderRadius: 'var(--radius-sm)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" fill="var(--brand-green)" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-5 bg-surface border border-border-hairline rounded-lg p-5 flex flex-col gap-4">
          <div>
            <h2 className="text-sm font-semibold text-ink">Research Editorial Pipeline</h2>
            <p className="text-xs text-ink-subtle">
              Mutually exclusive publishing stage (sums to {totalResearch} project{totalResearch === 1 ? '' : 's'})
            </p>
          </div>
          <div
            className="h-56 w-full"
            role="img"
            aria-label={`Research editorial pipeline: ${researchPublishBreakdown.map((d) => `${d.name} ${d.count}`).join(', ')}`}
          >
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={researchPublishBreakdown} margin={{ top: 8, right: 8, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: 'var(--text-secondary-strong)' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: 'var(--text-secondary-strong)' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'var(--brand-white)',
                    borderColor: 'var(--border)',
                    borderRadius: 'var(--radius-sm)',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="count" radius={[4, 4, 0, 0]}>
                  {researchPublishBreakdown.map((entry) => (
                    <Cell key={entry.name} fill={entry.color} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="pt-3 border-t border-border-hairline flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
            <span>Project status:</span>
            <div className="flex items-center gap-4 tabular-nums">
              <span><strong className="text-status-info">{ongoingCount}</strong> ongoing</span>
              <span><strong className="text-brand-green">{completedCount}</strong> completed</span>
            </div>
          </div>
        </div>
      </div>

      {/* Pending Editorial & Administrative Tasks (real counts only) */}
      <div className="bg-surface border border-border-hairline rounded-lg p-5 flex flex-col gap-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-ink">Pending Editorial &amp; Administrative Tasks</h2>
          <span className="text-xs text-ink-subtle">Live queue</span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
          <Link to="/admin/research" className="rounded-md border border-border-hairline bg-surface-subtle p-3.5 hover:border-brand-green transition-colors">
            <p className="font-semibold text-ink tabular-nums">
              {db.researchProjects.filter((r) => r.publishStatus === 'in_review' || r.publishStatus === 'draft').length}
            </p>
            <p className="text-ink-subtle mt-0.5">Research drafts / in review</p>
          </Link>
          <Link to="/admin/publications" className="rounded-md border border-border-hairline bg-surface-subtle p-3.5 hover:border-brand-green transition-colors">
            <p className="font-semibold text-ink tabular-nums">
              {db.publications.filter((p) => p.status === 'in_review' || p.status === 'draft').length}
            </p>
            <p className="text-ink-subtle mt-0.5">Publications awaiting release</p>
          </Link>
          <Link to="/admin/messages" className="rounded-md border border-border-hairline bg-surface-subtle p-3.5 hover:border-brand-green transition-colors">
            <p className="font-semibold text-ink tabular-nums">{unreadMessages}</p>
            <p className="text-ink-subtle mt-0.5">Unread contact messages</p>
          </Link>
          <Link to="/admin/inquiries" className="rounded-md border border-border-hairline bg-surface-subtle p-3.5 hover:border-brand-green transition-colors">
            <p className="font-semibold text-ink tabular-nums">
              {db.partnershipInquiries.filter((i) => i.status === 'new').length}
            </p>
            <p className="text-ink-subtle mt-0.5">New partnership inquiries</p>
          </Link>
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
            {accountData && accountData.recentLogs.length > 0 ? (
              accountData.recentLogs.slice(0, 7).map((log) => (
                <div key={log.id} className="px-5 py-3 flex items-start justify-between gap-4 text-xs">
                  <div className="min-w-0">
                    <p className="text-ink font-medium">{log.summary}</p>
                    <p className="text-ink-subtle mt-0.5">
                      {log.actor_name} · <span className="capitalize">{log.entity_type.replace(/_/g, ' ')}</span>
                    </p>
                  </div>
                  <span className="font-mono text-ink-subtle whitespace-nowrap shrink-0 tabular-nums">
                    {formatDateShort(log.timestamp)}
                  </span>
                </div>
              ))
            ) : recentLogs.length > 0 ? (
              recentLogs.map((log) => (
                <div key={log.id} className="px-5 py-3 flex items-start justify-between gap-4 text-xs">
                  <div className="min-w-0">
                    <p className="text-ink font-medium">{log.summary}</p>
                    <p className="text-ink-subtle mt-0.5">
                      {log.actorName} · <span className="capitalize">{log.entityType.replace(/_/g, ' ')}</span>
                    </p>
                  </div>
                  <span className="font-mono text-ink-subtle whitespace-nowrap shrink-0 tabular-nums">
                    {formatDateShort(log.timestamp)}
                  </span>
                </div>
              ))
            ) : (
              <p className="px-5 py-8 text-xs text-ink-subtle text-center">
                No administrative activity recorded yet.
              </p>
            )}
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
