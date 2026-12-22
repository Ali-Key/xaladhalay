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
} from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import { SafeImage } from '../SafeImage';
import { RouteSeo } from '../RouteSeo';
import { BrandAccentBar } from '../ui/InstitutionalUI';

const NAV_ITEMS = [
  { label: 'Dashboard', to: '/admin', icon: LayoutDashboard, exact: true },
  { label: 'Website Pages', to: '/admin/pages', icon: FileText },
  { label: 'Research Projects', to: '/admin/research', icon: FlaskConical },
  { label: 'Publications', to: '/admin/publications', icon: BookOpen },
  { label: 'Programs', to: '/admin/programs', icon: Layers },
  { label: 'News & Articles', to: '/admin/news', icon: Newspaper },
  { label: 'Events', to: '/admin/events', icon: Calendar },
  { label: 'Gallery', to: '/admin/gallery', icon: Images },
  { label: 'Team Members', to: '/admin/team', icon: Users },
  { label: 'Contact Messages', to: '/admin/messages', icon: Mail },
  { label: 'Partnership Inquiries', to: '/admin/inquiries', icon: Handshake },
  { label: 'Media Library', to: '/admin/media', icon: FolderOpen },
  { label: 'User Management', to: '/admin/users', icon: UserCog, roleOnly: 'manage_users' as const },
  { label: 'Site Settings', to: '/admin/settings', icon: Settings, roleOnly: 'manage_settings' as const },
  { label: 'Audit Logs', to: '/admin/audit-logs', icon: ClipboardList, roleOnly: 'view_audit_logs' as const },
];

export function AdminLayout() {
  const { db, currentUser, logout, can } = usePlatform();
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

  if (!currentUser) {
    return <Navigate to="/admin/login" replace />;
  }

  const unreadMessages = db.contactMessages.filter((m) => !m.read && !m.archived).length;
  const newInquiries = db.partnershipInquiries.filter((i) => i.status === 'new').length;
  const totalAlerts = unreadMessages + newInquiries;

  const activeNav = NAV_ITEMS.find((n) =>
    n.exact ? location.pathname === n.to : location.pathname.startsWith(n.to)
  );

  const visibleNav = NAV_ITEMS.filter((n) => !n.roleOnly || can(n.roleOnly));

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
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2.5 focus:rounded-md focus:bg-brand-blue-dark focus:text-white focus:text-sm focus:font-semibold focus:shadow-lg"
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
            <SafeImage
              src={db.siteSettings.logoUrl}
              alt="Logo"
              className="w-9 h-9 rounded-sm bg-surface border border-border-hairline p-0.5 object-contain shrink-0"
              fallbackTitle="XI"
            />
            {!collapsed && (
              <div className="min-w-0">
                <p className="font-headline text-sm font-bold leading-tight text-ink truncate">
                  {db.siteSettings.shortName}
                </p>
                <p className="text-[11px] font-medium text-brand-green truncate">Admin CMS</p>
              </div>
            )}
          </Link>
        </div>

        <nav
          aria-label="Admin sidebar navigation"
          className="flex-1 overflow-y-auto py-3 px-2.5 flex flex-col gap-0.5"
        >
          {visibleNav.map((item) => {
            const Icon = item.icon;
            const isActive = item.exact
              ? location.pathname === item.to
              : location.pathname.startsWith(item.to);
            const badge =
              item.to === '/admin/messages'
                ? unreadMessages
                : item.to === '/admin/inquiries'
                ? newInquiries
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
                    ? 'bg-brand-blue-tint text-brand-blue-dark font-semibold border border-brand-blue/35'
                    : 'text-ink-subtle hover:bg-surface-muted hover:text-ink border border-transparent'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-brand-blue-dark' : 'text-ink-muted'}`} />
                  {!collapsed && <span className="truncate">{item.label}</span>}
                </span>
                {!collapsed && badge > 0 && (
                  <span className="font-mono text-[11px] bg-brand-blue-dark text-white px-1.5 py-0.5 rounded tabular-nums">
                    {badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="p-2.5 border-t border-border-hairline flex flex-col gap-1">
          <Link
            to="/"
            className="flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-ink-subtle hover:bg-surface-muted hover:text-brand-blue-dark"
          >
            <ExternalLink className="w-4 h-4 shrink-0" />
            {!collapsed && <span>View Public Site</span>}
          </Link>
          <button
            type="button"
            onClick={handleLogout}
            className="flex items-center gap-2.5 px-3 py-2 rounded-md text-xs font-medium text-ink-subtle hover:bg-surface-muted hover:text-ink cursor-pointer w-full text-left"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {!collapsed && <span>Log Out</span>}
          </button>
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
          <div className="fixed inset-0 bg-black/50" onClick={() => setMobileOpen(false)} />
          <aside className="relative z-10 w-64 max-w-[80vw] bg-surface text-ink border-r border-border-hairline flex flex-col h-full">
            <BrandAccentBar />
            <div className="h-[61px] px-4 flex items-center justify-between border-b border-border-hairline">
              <span className="font-headline text-sm font-bold text-ink">Xaladhalay Admin</span>
              <button
                type="button"
                onClick={() => setMobileOpen(false)}
                aria-label="Close sidebar"
                className="inline-flex items-center justify-center w-10 h-10 rounded hover:bg-surface-muted text-ink-muted cursor-pointer"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>
            <nav aria-label="Admin mobile navigation" className="flex-1 overflow-y-auto py-3 px-2.5 flex flex-col gap-0.5">
              {visibleNav.map((item) => {
                const Icon = item.icon;
                const isActive = item.exact
                  ? location.pathname === item.to
                  : location.pathname.startsWith(item.to);
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-md text-xs font-medium ${
                      isActive
                        ? 'bg-brand-blue-tint text-brand-blue-dark font-semibold'
                        : 'text-ink-subtle hover:bg-surface-muted hover:text-ink'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>
            <div className="p-3 border-t border-border-hairline flex flex-col gap-1">
              <Link to="/" className="flex items-center gap-2 px-3 py-2 text-xs text-ink-subtle hover:bg-surface-muted hover:text-brand-blue-dark rounded-md">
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
              <p className="text-[11px] font-medium text-ink-subtle truncate">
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
              to={unreadMessages > 0 ? '/admin/messages' : '/admin/inquiries'}
              aria-label="View pending messages and inquiries"
              className="relative inline-flex items-center justify-center w-9 h-9 rounded-md border border-border-hairline text-ink-muted hover:text-ink hover:bg-surface-muted"
            >
              <Bell className="w-4 h-4" />
              {totalAlerts > 0 && (
                <span className="absolute -top-1 -right-1 bg-status-danger text-white text-[10px] font-semibold w-4 h-4 rounded-full flex items-center justify-center tabular-nums">
                  {totalAlerts}
                </span>
              )}
            </Link>
            <div className="pl-3 border-l border-border-hairline flex items-center gap-2.5">
              <div className="text-right hidden sm:block leading-tight">
                <p className="text-xs font-semibold text-ink whitespace-nowrap">
                  {currentUser.fullName}
                </p>
                <p className="text-[11px] text-ink-subtle capitalize whitespace-nowrap">
                  {currentUser.role.replace('_', ' ')}
                </p>
              </div>
              <button
                type="button"
                onClick={handleLogout}
                title="Sign out"
                aria-label={`Sign out (${currentUser.fullName})`}
                className="inline-flex items-center justify-center w-10 h-10 rounded-md bg-brand-blue-dark text-white text-xs font-semibold hover:bg-brand-blue-hover cursor-pointer"
              >
                {currentUser.fullName.slice(0, 2).toUpperCase()}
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
