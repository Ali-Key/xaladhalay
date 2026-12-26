import { useEffect, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  FileText,
  FlaskConical,
  BookOpen,
  Layers,
  Newspaper,
  Calendar,
  Images,
  Users,
  Mail,
  Handshake,
  FolderOpen,
  UserCog,
  Settings,
  ClipboardList,
  LogOut,
  Menu,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  ExternalLink,
  Bell,
  ShieldAlert,
  BarChart3,
  UserCircle2,
  ShieldCheck,
  LayoutGrid,
  User,
  KeyRound,
  Compass,
  HelpCircle,
  ListTree,
  SlidersHorizontal,
  ChevronDown,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePlatform } from '../../context/PlatformContext';
import { BrandLogo } from '../ui/BrandLogo';
import { RouteSeo } from '../RouteSeo';
import { BrandAccentBar } from '../ui/InstitutionalUI';
import { UserAvatar } from '../ui/UserAvatar';

type NavSection = 'Overview' | 'Content & CMS' | 'Inbox & Alerts' | 'System & Access' | 'My Account';

const NAV_SECTIONS: NavSection[] = [
  'Overview',
  'Content & CMS',
  'Inbox & Alerts',
  'System & Access',
  'My Account',
];

const NAV_ITEMS = [
  { label: 'Dashboard', to: '/admin', icon: LayoutDashboard, exact: true, section: 'Overview' as NavSection },
  { label: 'Content Hub', to: '/admin/content', icon: LayoutGrid, section: 'Overview' as NavSection },
  { label: 'Website Pages', to: '/admin/pages', icon: FileText, section: 'Content & CMS' as NavSection },
  { label: 'Focus Areas', to: '/admin/work-areas', icon: Compass, section: 'Content & CMS' as NavSection },
  { label: 'FAQs', to: '/admin/faqs', icon: HelpCircle, section: 'Content & CMS' as NavSection },
  { label: 'Navigation Menus', to: '/admin/navigation', icon: ListTree, roleOnly: 'manage_settings' as const, section: 'Content & CMS' as NavSection },
  { label: 'Research Projects', to: '/admin/research', icon: FlaskConical, section: 'Content & CMS' as NavSection },
  { label: 'Publications', to: '/admin/publications', icon: BookOpen, section: 'Content & CMS' as NavSection },
  { label: 'Programs', to: '/admin/programs', icon: Layers, section: 'Content & CMS' as NavSection },
  { label: 'News & Articles', to: '/admin/news', icon: Newspaper, section: 'Content & CMS' as NavSection },
  { label: 'Events', to: '/admin/events', icon: Calendar, section: 'Content & CMS' as NavSection },
  { label: 'Gallery', to: '/admin/gallery', icon: Images, section: 'Content & CMS' as NavSection },
  { label: 'Team Members', to: '/admin/team', icon: Users, section: 'Content & CMS' as NavSection },
  { label: 'Media Library', to: '/admin/media', icon: FolderOpen, section: 'Content & CMS' as NavSection },
  { label: 'Contact Messages', to: '/admin/messages', icon: Mail, section: 'Inbox & Alerts' as NavSection },
  { label: 'Partnership Inquiries', to: '/admin/inquiries', icon: Handshake, section: 'Inbox & Alerts' as NavSection },
  { label: 'Notifications', to: '/admin/notifications', icon: Bell, section: 'Inbox & Alerts' as NavSection },
  { label: 'User Management', to: '/admin/users', icon: UserCog, roleOnly: 'manage_users' as const, section: 'System & Access' as NavSection },
  { label: 'User Profiles', to: '/admin/profiles', icon: UserCircle2, roleOnly: 'manage_profiles' as const, section: 'System & Access' as NavSection },
  { label: 'Roles & Permissions', to: '/admin/roles', icon: ShieldCheck, roleOnly: 'manage_roles' as const, section: 'System & Access' as NavSection },
  { label: 'Reports', to: '/admin/reports', icon: BarChart3, roleOnly: 'view_reports' as const, section: 'System & Access' as NavSection },
  { label: 'Site Settings', to: '/admin/settings', icon: Settings, roleOnly: 'manage_settings' as const, section: 'System & Access' as NavSection },
  { label: 'Audit Logs', to: '/admin/audit-logs', icon: ClipboardList, roleOnly: 'view_audit_logs' as const, section: 'System & Access' as NavSection },
  { label: 'My Profile', to: '/admin/profile', icon: User, section: 'My Account' as NavSection },
  { label: 'Security & Password', to: '/admin/security', icon: KeyRound, section: 'My Account' as NavSection },
  { label: 'Account Settings', to: '/admin/account-settings', icon: SlidersHorizontal, section: 'My Account' as NavSection },
];

export function AdminLayout() {
  const { user, loading, isAdminTier, hasPermission } = useAuth();
  const { db, currentUser, logout } = usePlatform();
  const location = useLocation();
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  if (loading) {
    return (
      <div className="min-h-screen bg-surface-muted flex items-center justify-center p-6 text-sm text-ink-muted">
        Verifying administrative session...
      </div>
    );
  }

  if (!user || !currentUser) {
    return <Navigate to="/admin/login" replace />;
  }

  if (!isAdminTier) {
    return (
      <div className="min-h-screen bg-surface-muted flex items-center justify-center p-6">
        <RouteSeo title="403 Forbidden | Xaladhalay Institute" noIndex />
        <div className="max-w-md w-full bg-surface border border-border-hairline rounded-lg overflow-hidden shadow-xs text-center">
          <BrandAccentBar />
          <div className="p-8 flex flex-col items-center gap-4">
            <ShieldAlert className="w-12 h-12 text-status-danger" />
            <div>
              <h1 className="font-headline text-2xl font-bold text-ink">403 Forbidden</h1>
              <p className="text-sm text-ink-muted mt-2 leading-relaxed">
                Administrative privileges are required to enter the Admin Portal. Your current account (<strong>{user.email}</strong>) has standard member access only.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
              <Link
                to="/dashboard"
                className="px-4 py-2.5 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover"
              >
                Go to Dashboard
              </Link>
              <Link
                to="/"
                className="px-4 py-2.5 rounded-md border border-border-control text-xs font-semibold text-ink hover:bg-surface-muted"
              >
                Public Website
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const unreadMessages = db.contactMessages.filter((m) => !m.read && !m.archived).length;
  const newInquiries = db.partnershipInquiries.filter((i) => i.status === 'new').length;
  const unreadNotifications = db.notifications.filter((n) => !n.isRead).length;
  const totalAlerts = unreadNotifications > 0 ? unreadNotifications : unreadMessages + newInquiries;

  const activeNav = NAV_ITEMS.find((n) =>
    n.exact
      ? location.pathname === n.to || location.pathname === '/admin/dashboard'
      : location.pathname.startsWith(n.to)
  );

  const visibleNav = NAV_ITEMS.filter((n) => !n.roleOnly || hasPermission(n.roleOnly));

  const todayLabel = new Date().toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });

  const handleLogout = () => {
    logout();
    navigate('/admin/login', { replace: true });
  };

  return (
    <div className="min-h-screen flex bg-surface-muted text-ink">
      <RouteSeo
        title={`${activeNav?.label ?? 'Dashboard'} | Admin Portal`}
        noIndex
      />
      <a
        href="#admin-main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2.5 focus:rounded-md focus:bg-brand-green focus:text-white focus:text-sm focus:font-semibold focus:shadow-lg"
      >
        Skip to main content
      </a>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 bg-surface text-ink border-r border-border-hairline transition-[width] duration-200 ${
          collapsed ? 'w-[76px]' : 'w-[252px]'
        }`}
      >
        <BrandAccentBar />
        <div className="h-[69px] px-4 flex items-center justify-between border-b border-border-hairline">
          <Link to="/admin" className="flex items-center gap-2.5 min-w-0">
            <BrandLogo
              eager
              className="w-9 h-9 rounded-sm bg-surface border border-border-hairline p-0.5"
            />
            {!collapsed && (
              <div className="min-w-0">
                <p className="font-headline text-sm font-bold leading-tight text-ink truncate">
                  {db.siteSettings.shortName}
                </p>
                <p className="text-xs font-medium text-brand-green truncate">Admin CMS</p>
              </div>
            )}
          </Link>
        </div>

        <nav
          aria-label="Admin sidebar navigation"
          className="flex-1 overflow-y-auto py-3 px-2.5 flex flex-col gap-3"
        >
          {NAV_SECTIONS.map((section) => {
            const items = visibleNav.filter((n) => n.section === section);
            if (items.length === 0) return null;
            const renderNavLinks = () =>
              items.map((item) => {
                const Icon = item.icon;
                const isActive = item.exact
                  ? location.pathname === item.to || location.pathname === '/admin/dashboard'
                  : location.pathname.startsWith(item.to);
                const badge =
                  item.to === '/admin/messages'
                    ? unreadMessages
                    : item.to === '/admin/inquiries'
                    ? newInquiries
                    : item.to === '/admin/notifications'
                    ? unreadNotifications
                    : 0;

                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    title={collapsed ? item.label : undefined}
                    aria-label={collapsed ? item.label : undefined}
                    aria-current={isActive ? 'page' : undefined}
                    className={`flex items-center justify-between gap-2.5 px-3 py-2 rounded-md text-xs font-medium transition-colors ${
                      isActive
                        ? 'bg-brand-green-tint text-brand-green font-semibold border border-brand-green/35'
                        : 'text-ink-subtle hover:bg-surface-muted hover:text-ink border border-transparent'
                    }`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-brand-green' : 'text-ink-muted'}`} />
                      {!collapsed && <span className="truncate">{item.label}</span>}
                    </span>
                    {!collapsed && badge > 0 && (
                      <span className="font-mono text-[11px] bg-brand-green text-white px-1.5 py-0.5 rounded tabular-nums">
                        {badge}
                      </span>
                    )}
                  </Link>
                );
              });

            if (collapsed) {
              return (
                <div key={section} role="group" aria-label={section} className="flex flex-col gap-0.5">
                  {renderNavLinks()}
                </div>
              );
            }

            return (
              <details key={section} open className="group flex flex-col">
                <summary className="list-none px-3 py-1.5 flex items-center justify-between rounded-md text-xs font-semibold text-ink-muted hover:text-ink hover:bg-surface-muted cursor-pointer">
                  <span>{section}</span>
                  <ChevronDown
                    className="w-3.5 h-3.5 opacity-75 transition-transform group-open:rotate-180"
                    aria-hidden="true"
                  />
                </summary>
                <div className="flex flex-col gap-0.5 pt-0.5">{renderNavLinks()}</div>
              </details>
            );
          })}
        </nav>

        <div className="p-2.5 border-t border-border-hairline">
          <Link
            to="/"
            title={collapsed ? 'View Public Site' : undefined}
            className="flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-ink-subtle hover:bg-surface-muted hover:text-brand-green"
          >
            <ExternalLink className="w-4 h-4 shrink-0" />
            {!collapsed && <span>View Public Site</span>}
          </Link>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation menu"
          className="fixed inset-0 z-50 lg:hidden flex"
        >
          <div className="fixed inset-0 bg-ink/55" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-surface text-ink border-r border-border-hairline flex flex-col h-full">
            <BrandAccentBar />
            <div className="h-[61px] px-4 flex items-center justify-between border-b border-border-hairline">
              <div className="flex items-center gap-2.5 min-w-0">
                <BrandLogo className="w-8 h-8 rounded-sm bg-surface border border-border-hairline p-0.5" />
                <span className="font-headline text-sm font-bold text-ink truncate">
                  {db.siteSettings.shortName} Admin
                </span>
              </div>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close sidebar"
                className="inline-flex items-center justify-center w-10 h-10 rounded hover:bg-surface-muted text-ink-muted cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <nav aria-label="Admin mobile navigation" className="flex-1 overflow-y-auto py-3 px-2.5 flex flex-col gap-3">
              {NAV_SECTIONS.map((section) => {
                const items = visibleNav.filter((n) => n.section === section);
                if (items.length === 0) return null;
                return (
                  <details key={section} open className="group flex flex-col">
                    <summary className="list-none px-3 py-1.5 flex items-center justify-between rounded-md text-xs font-semibold text-ink-muted hover:text-ink hover:bg-surface-muted cursor-pointer">
                      <span>{section}</span>
                      <ChevronDown
                        className="w-3.5 h-3.5 opacity-75 transition-transform group-open:rotate-180"
                        aria-hidden="true"
                      />
                    </summary>
                    <div className="flex flex-col gap-0.5 pt-0.5">
                    {items.map((item) => {
                      const Icon = item.icon;
                      const isActive = item.exact
                        ? location.pathname === item.to || location.pathname === '/admin/dashboard'
                        : location.pathname.startsWith(item.to);
                      const badge =
                        item.to === '/admin/messages'
                          ? unreadMessages
                          : item.to === '/admin/inquiries'
                          ? newInquiries
                          : item.to === '/admin/notifications'
                          ? unreadNotifications
                          : 0;
                      return (
                        <Link
                          key={item.to}
                          to={item.to}
                          aria-current={isActive ? 'page' : undefined}
                          onClick={() => setMobileOpen(false)}
                          className={`flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-md text-xs font-medium ${
                            isActive
                              ? 'bg-brand-green-tint text-brand-green font-semibold'
                              : 'text-ink-subtle hover:bg-surface-muted hover:text-ink'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 min-w-0">
                            <Icon className="w-4 h-4 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {badge > 0 && (
                            <span className="font-mono text-[11px] bg-brand-green text-white px-1.5 py-0.5 rounded tabular-nums">
                              {badge}
                            </span>
                          )}
                        </Link>
                      );
                    })}
                    </div>
                  </details>
                );
              })}
            </nav>
            <div className="p-3 border-t border-border-hairline flex flex-col gap-1">
              <Link to="/" className="flex items-center gap-2 px-3 py-2 text-xs text-ink-subtle hover:bg-surface-muted hover:text-brand-green rounded-md">
                <ExternalLink className="w-4 h-4" /> Public Website
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="flex items-center gap-2 px-3 py-2 text-xs text-ink-subtle hover:bg-surface-muted hover:text-ink rounded-md text-left cursor-pointer"
              >
                <LogOut className="w-4 h-4" /> Log Out
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 h-[72px] bg-surface border-b border-border-hairline px-4 sm:px-6 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-md border border-border-control text-ink hover:bg-surface-muted cursor-pointer"
            >
              <Menu className="w-5 h-5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setCollapsed((c) => !c)}
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
              className="hidden lg:inline-flex items-center justify-center w-10 h-10 rounded-md border border-border-control text-ink-muted hover:text-ink hover:bg-surface-muted cursor-pointer"
            >
              {collapsed ? (
                <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
              ) : (
                <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
              )}
            </button>
            <div className="min-w-0">
              <p className="text-xs font-medium text-ink-subtle truncate">
                Admin Portal / {activeNav?.label ?? 'Workspace'}
              </p>
              <h1 className="text-base sm:text-lg font-semibold text-ink truncate">
                {activeNav?.label ?? 'Dashboard'}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <span className="hidden md:inline text-xs text-ink-subtle font-mono tabular-nums whitespace-nowrap">
              {todayLabel}
            </span>
            <Link
              to="/admin/notifications"
              aria-label="View system notifications"
              className="relative inline-flex items-center justify-center w-10 h-10 rounded-md border border-border-hairline text-ink-muted hover:text-ink hover:bg-surface-muted"
            >
              <Bell className="w-4 h-4" />
              {totalAlerts > 0 && (
                <span className="absolute -top-1 -right-1 bg-status-danger text-white text-[10px] font-semibold min-w-4 h-4 px-1 rounded-full flex items-center justify-center tabular-nums">
                  {totalAlerts > 99 ? '99+' : totalAlerts}
                </span>
              )}
            </Link>
            <div className="pl-3 border-l border-border-hairline flex items-center gap-2.5">
              <Link to="/admin/profile" className="flex items-center gap-2.5 hover:opacity-90" title="My profile">
                <div className="text-right hidden sm:block leading-tight">
                  <p className="text-xs font-semibold text-ink whitespace-nowrap">
                    {currentUser.fullName}
                  </p>
                  <p className="text-xs text-ink-subtle capitalize whitespace-nowrap">
                    {currentUser.role.replace(/_/g, ' ')}
                  </p>
                </div>
                <UserAvatar src={user.avatarUrl} name={currentUser.fullName} size="md" />
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                aria-label={`Sign out (${currentUser.fullName})`}
                className="inline-flex items-center justify-center w-10 h-10 rounded-md border border-border-control text-ink-muted hover:text-ink hover:bg-surface-muted cursor-pointer"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>

        <main id="admin-main-content" tabIndex={-1} className="flex-1 p-4 sm:p-6 max-w-[1440px] w-full mx-auto focus:outline-none">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
