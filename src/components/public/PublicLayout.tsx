import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import {
  ChevronDown,
  ExternalLink,
  LogIn,
  Mail,
  MapPin,
  Menu,
  Phone,
  Search,
  ShieldCheck,
  UserCircle2,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { usePlatform } from '../../context/PlatformContext';
import { BrandLogo } from '../ui/BrandLogo';
import { isSafeUrl } from '../../utils/security';
import { RouteSeo } from '../RouteSeo';
import { BrandAccentBar } from '../ui/InstitutionalUI';

interface DropdownGroup {
  label: string;
  to: string;
  items: Array<{ label: string; to: string }>;
}

export function PublicLayout() {
  const { user, isAdminTier } = useAuth();
  const { db, contentError, refreshContent } = usePlatform();
  const s = db.siteSettings;
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [openMenu, setOpenMenu] = useState<string | null>(null);
  const navRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setMobileOpen(false);
    setOpenMenu(null);
    window.scrollTo({ top: 0 });
  }, [location.pathname]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (navRef.current && !navRef.current.contains(e.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpenMenu(null);
        setMobileOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onKey);
    };
  }, []);

  const activeNav = db.navigation
    .filter((item) => item.isActive)
    .sort((a, b) => a.sortOrder - b.sortOrder);

  const headerTopItems = activeNav.filter(
    (item) => item.menuLocation === 'header' && !item.parentId
  );

  const dropdowns: DropdownGroup[] = headerTopItems
    .map((parent) => {
      const children = activeNav.filter(
        (child) => child.menuLocation === 'header' && child.parentId === parent.id
      );
      if (children.length === 0) return null;
      return {
        label: parent.label,
        to: parent.toPath,
        items: children.map((c) => ({ label: c.label, to: c.toPath })),
      };
    })
    .filter((g): g is DropdownGroup => g !== null);

  const footerInstitutionLinks = activeNav.filter(
    (item) => item.menuLocation === 'footer_institution' && !item.parentId
  );
  const footerResearchLinks = activeNav.filter(
    (item) => item.menuLocation === 'footer_research' && !item.parentId
  );

  const isActive = (to: string) =>
    to === '/'
      ? location.pathname === '/'
      : to === '/about'
      ? location.pathname.startsWith('/about') ||
        location.pathname.startsWith('/our-work') ||
        location.pathname.startsWith('/team')
      : to === '/news'
      ? location.pathname.startsWith('/news') || location.pathname.startsWith('/gallery')
      : location.pathname.startsWith(to);

  const segments = location.pathname.split('/').filter(Boolean);
  const basePath = `/${segments[0] || ''}`;
  const subSlug = segments[1];

  const pageTitleMap: Record<string, string> = {
    '/': s.defaultSeoTitle || `${s.institutionName} | Somalia`,
    '/about': `About Us | ${s.shortName}`,
    '/our-work': `Focus Areas | ${s.shortName}`,
    '/research': `Research Directory | ${s.shortName}`,
    '/publications': `Publications Library | ${s.shortName}`,
    '/programs': `Programs | ${s.shortName}`,
    '/news': `News & Insights | ${s.shortName}`,
    '/events': `Events | ${s.shortName}`,
    '/gallery': `Gallery | ${s.shortName}`,
    '/team': `Team & Leadership | ${s.shortName}`,
    '/contact': `Contact | ${s.shortName}`,
    '/search': `Search | ${s.shortName}`,
    '/faq': `FAQ | ${s.shortName}`,
    '/privacy-policy': `Privacy Policy | ${s.shortName}`,
    '/terms': `Terms of Use | ${s.shortName}`,
  };

  let seoTitle = pageTitleMap[basePath] ?? `${s.shortName} | Peace Studies & Reconciliation`;
  let seoDescription = s.defaultMetaDescription;

  if (basePath === '/about' && subSlug) {
    const aboutLabels: Record<string, string> = {
      history: 'Origin & History',
      'mission-vision': 'Mission & Vision',
      values: 'Institutional Values',
      leadership: 'Leadership & Governance',
    };
    if (aboutLabels[subSlug]) {
      seoTitle = `${aboutLabels[subSlug]} | ${s.shortName}`;
    }
  } else if (basePath === '/our-work' && subSlug) {
    const area = db.workAreas.find((w) => w.slug === subSlug);
    if (area) {
      seoTitle = `${area.title} | ${s.shortName}`;
      seoDescription = area.tagline;
    }
  } else if (basePath === '/research' && subSlug) {
    if (subSlug === 'ongoing' || subSlug === 'completed') {
      seoTitle = `${subSlug === 'ongoing' ? 'Ongoing Research' : 'Completed Studies'} | ${s.shortName}`;
    } else {
      const project = db.researchProjects.find((r) => r.slug === subSlug && r.publishStatus === 'published');
      if (project) {
        seoTitle = `${project.title} | ${s.shortName}`;
        seoDescription = project.summary;
      }
    }
  } else if (basePath === '/publications' && subSlug) {
    const cat = db.publicationCategories.find((c) => c.slug === subSlug);
    if (cat) {
      seoTitle = `${cat.name} | ${s.shortName}`;
    } else {
      const pub = db.publications.find((p) => p.slug === subSlug && p.status === 'published');
      if (pub) {
        seoTitle = `${pub.title} | ${s.shortName}`;
        seoDescription = pub.abstract;
      }
    }
  } else if (basePath === '/programs' && subSlug) {
    const prog = db.programs.find((p) => p.slug === subSlug && p.publishStatus === 'published');
    if (prog) {
      seoTitle = `${prog.title} | ${s.shortName}`;
      seoDescription = prog.summary;
    }
  } else if (basePath === '/news' && subSlug) {
    const article = db.newsArticles.find((n) => n.slug === subSlug && n.status === 'published');
    if (article) {
      seoTitle = `${article.title} | ${s.shortName}`;
      seoDescription = article.summary;
    }
  } else if (basePath === '/events' && subSlug) {
    const ev = db.events.find((e) => e.slug === subSlug && e.publishStatus === 'published');
    if (ev) {
      seoTitle = `${ev.title} | ${s.shortName}`;
      seoDescription = ev.description;
    }
  } else if (basePath === '/team' && subSlug) {
    const member = db.teamMembers.find((t) => t.slug === subSlug && t.status === 'published');
    if (member) {
      seoTitle = `${member.name} | ${s.shortName}`;
      seoDescription = member.biography;
    }
  }

  const renderDropdown = (group: DropdownGroup, widthClass = 'w-56') => (
    <div
      key={group.label}
      className="relative"
      onMouseEnter={() => setOpenMenu(group.label)}
      onMouseLeave={() => setOpenMenu(null)}
    >
      <button
        type="button"
        onClick={() => setOpenMenu((prev) => (prev === group.label ? null : group.label))}
        aria-haspopup="true"
        aria-expanded={openMenu === group.label}
        className={`inline-flex items-center gap-1 text-sm font-medium whitespace-nowrap py-1 border-b-2 transition-colors cursor-pointer ${
          isActive(group.to)
            ? 'text-brand-green border-brand-green'
            : 'text-ink-muted border-transparent hover:text-brand-green'
        }`}
      >
        <span>{group.label}</span>
        <ChevronDown className="w-3.5 h-3.5 opacity-70" aria-hidden="true" />
      </button>
      {openMenu === group.label && (
        <div className={`absolute left-0 top-full pt-2 ${widthClass} z-50`}>
          <div className="bg-surface border border-border-hairline rounded-md shadow-lg py-1.5">
            {group.items.map((item) => (
              <Link
                key={item.to}
                to={item.to}
                aria-current={location.pathname === item.to ? 'page' : undefined}
                onClick={() => setOpenMenu(null)}
                className="block px-4 py-2 text-sm text-ink-muted hover:bg-surface-muted hover:text-brand-green transition-colors"
              >
                {item.label}
              </Link>
            ))}
          </div>
        </div>
      )}
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col bg-bg-page text-ink">
      <RouteSeo
        title={seoTitle}
        description={seoDescription.slice(0, 160)}
        canonicalPath={location.pathname}
      />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2.5 focus:rounded-md focus:bg-brand-green focus:text-white focus:text-sm focus:font-semibold focus:shadow-lg"
      >
        Skip to main content
      </a>
      {/* Top Institutional Utility Bar */}
      <BrandAccentBar />
      <div className="bg-surface-muted text-ink-subtle border-b border-border-hairline py-1.5 px-4 sm:px-6 text-xs">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <MapPin className="w-3.5 h-3.5 text-brand-green" aria-hidden="true" />
              {s.location}
            </span>
            <a
              href={`mailto:${s.email}`}
              className="inline-flex items-center gap-1.5 hover:text-brand-green hover:underline whitespace-nowrap"
            >
              <Mail className="w-3.5 h-3.5 text-brand-green" aria-hidden="true" />
              {s.email}
            </a>
            <a
              href={`tel:${s.phone.replace(/\s+/g, '')}`}
              className="hidden sm:inline-flex items-center gap-1.5 font-mono tabular-nums hover:text-brand-green hover:underline whitespace-nowrap"
            >
              <Phone className="w-3.5 h-3.5 text-brand-green" aria-hidden="true" />
              {s.phone}
            </a>
          </div>
          <div className="flex items-center gap-4">
            {user ? (
              isAdminTier ? (
                <>
                  <Link
                    to="/admin/profile"
                    className="inline-flex items-center gap-1.5 font-medium text-ink-muted hover:text-brand-green hover:underline whitespace-nowrap"
                  >
                    <UserCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    My Profile
                  </Link>
                  <Link
                    to="/admin"
                    className="inline-flex items-center gap-1.5 font-semibold text-brand-green hover:text-brand-green-hover hover:underline whitespace-nowrap"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    Admin Portal
                  </Link>
                </>
              ) : (
                <Link
                  to="/dashboard"
                  className="inline-flex items-center gap-1.5 font-semibold text-brand-green hover:text-brand-green-hover hover:underline whitespace-nowrap"
                >
                  <UserCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Dashboard
                </Link>
              )
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-1.5 font-medium text-brand-green hover:text-brand-green-hover hover:underline whitespace-nowrap"
              >
                <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                Sign In
              </Link>
            )}
          </div>
        </div>
      </div>

      {/* Main Sticky Header */}
      <header
        ref={navRef}
        className="sticky top-0 z-40 bg-surface border-b border-border-hairline"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-2.5 sm:gap-3 min-w-0 shrink group">
            <BrandLogo
              eager
              className="w-9 h-9 sm:w-10 sm:h-10 rounded-sm border border-border-hairline bg-surface p-0.5"
            />
            <span className="flex flex-col leading-tight min-w-0">
              <span className="font-headline text-sm sm:text-base font-bold text-ink group-hover:text-brand-green transition-colors truncate">
                {s.shortName}
              </span>
              <span className="hidden min-[380px]:block text-xs font-medium text-ink-muted truncate">
                {s.tagline}
              </span>
            </span>
          </Link>

          {/* Desktop Navigation (exactly 8 clean primary links) */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-5 xl:gap-6"
          >
            {headerTopItems.map((item) => {
              const group = dropdowns.find((d) => d.to === item.toPath && d.label === item.label);
              if (group) {
                return renderDropdown(
                  group,
                  item.toPath === '/news' ? 'w-52' : 'w-56'
                );
              }
              return (
                <Link
                  key={item.id}
                  to={item.toPath}
                  aria-current={isActive(item.toPath) ? 'page' : undefined}
                  className={`text-sm font-medium whitespace-nowrap transition-colors py-1 border-b-2 ${
                    isActive(item.toPath)
                      ? 'text-brand-green border-brand-green'
                      : 'text-ink-muted border-transparent hover:text-brand-green'
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/search"
              aria-label="Search website"
              className="inline-flex items-center justify-center w-11 h-11 rounded-md border border-border-control text-ink hover:bg-surface-muted hover:text-brand-green transition-colors"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              to="/contact?mode=partnership"
              className="hidden sm:inline-flex items-center justify-center px-4 h-11 rounded-md bg-brand-green text-white text-sm font-semibold hover:bg-brand-green-hover transition-colors whitespace-nowrap"
            >
              Partner With Us
            </Link>
            <button
              type="button"
              onClick={() => setMobileOpen((p) => !p)}
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileOpen}
              className="lg:hidden inline-flex items-center justify-center w-11 h-11 rounded-md border border-border-control text-ink hover:bg-surface-muted cursor-pointer"
            >
              {mobileOpen ? <X className="w-5 h-5" aria-hidden="true" /> : <Menu className="w-5 h-5" aria-hidden="true" />}
            </button>
          </div>
        </div>

        {/* Mobile / Tablet Drawer (driven dynamically from db.navigation) */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-border-hairline bg-surface max-h-[75vh] overflow-y-auto px-4 py-4">
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              {headerTopItems.map((item) => {
                const group = dropdowns.find((d) => d.to === item.toPath && d.label === item.label);
                if (group) {
                  const groupActive = isActive(group.to);
                  return (
                    <details
                      key={item.id}
                      open={groupActive}
                      className="group rounded-md border border-transparent open:bg-surface-muted/50"
                    >
                      <summary
                        className={`list-none px-3 py-2.5 rounded-md text-sm font-medium flex items-center justify-between cursor-pointer ${
                          groupActive
                            ? 'text-brand-green font-semibold bg-brand-green-tint/60'
                            : 'text-ink hover:bg-surface-muted'
                        }`}
                      >
                        <span>{group.label}</span>
                        <ChevronDown
                          className="w-4 h-4 opacity-75 transition-transform group-open:rotate-180"
                          aria-hidden="true"
                        />
                      </summary>
                      <div className="flex flex-col pl-3 pr-1 pb-2 pt-1 gap-0.5">
                        {group.items.map((child) => {
                          const childActive = location.pathname === child.to;
                          return (
                            <Link
                              key={`${item.id}-${child.to}`}
                              to={child.to}
                              aria-current={childActive ? 'page' : undefined}
                              className={`px-3 py-2 rounded-md text-sm transition-colors ${
                                childActive
                                  ? 'text-brand-green font-semibold bg-brand-green-tint'
                                  : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
                              }`}
                            >
                              {child.label}
                            </Link>
                          );
                        })}
                      </div>
                    </details>
                  );
                }

                const active = isActive(item.toPath);
                return (
                  <Link
                    key={item.id}
                    to={item.toPath}
                    aria-current={active ? 'page' : undefined}
                    className={`px-3 py-2.5 rounded-md text-sm font-medium transition-colors ${
                      active
                        ? 'text-brand-green font-semibold bg-brand-green-tint'
                        : 'text-ink hover:bg-surface-muted'
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}

              <div className="pt-2 border-t border-border-hairline mt-2 flex flex-col gap-0.5">
                <Link
                  to="/search"
                  aria-current={location.pathname === '/search' ? 'page' : undefined}
                  className={`px-3 py-2.5 rounded-md text-sm font-medium ${
                    location.pathname === '/search'
                      ? 'text-brand-green font-semibold bg-brand-green-tint'
                      : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
                  }`}
                >
                  Search
                </Link>
                <Link
                  to="/faq"
                  aria-current={location.pathname === '/faq' ? 'page' : undefined}
                  className={`px-3 py-2.5 rounded-md text-sm font-medium ${
                    location.pathname === '/faq'
                      ? 'text-brand-green font-semibold bg-brand-green-tint'
                      : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
                  }`}
                >
                  FAQ
                </Link>
                {user ? (
                  isAdminTier ? (
                    <>
                      <Link
                        to="/admin/profile"
                        className="px-3 py-2.5 rounded-md text-sm font-medium text-brand-green hover:bg-brand-green-tint"
                      >
                        My Profile
                      </Link>
                      <Link
                        to="/admin"
                        className="px-3 py-2.5 rounded-md text-sm font-semibold text-brand-green hover:bg-brand-green-tint"
                      >
                        Admin Portal
                      </Link>
                    </>
                  ) : (
                    <Link
                      to="/dashboard"
                      className="px-3 py-2.5 rounded-md text-sm font-medium text-brand-green hover:bg-brand-green-tint"
                    >
                      Dashboard
                    </Link>
                  )
                ) : (
                  <Link
                    to="/login"
                    className="px-3 py-2.5 rounded-md text-sm font-medium text-brand-green hover:bg-brand-green-tint"
                  >
                    Sign In
                  </Link>
                )}
                <Link
                  to="/contact?mode=partnership"
                  className="mt-3 inline-flex items-center justify-center px-4 h-11 rounded-md bg-brand-green text-white text-sm font-semibold hover:bg-brand-green-hover"
                >
                  Partner With Us
                </Link>
              </div>
            </nav>
          </div>
        )}
      </header>

      {contentError && (
        <div
          role="alert"
          className="bg-status-danger-bg border-b border-status-danger/25 px-4 sm:px-6 py-2.5 text-xs text-status-danger"
        >
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <span>Unable to refresh live records from the database: {contentError}</span>
            <button
              type="button"
              onClick={() => void refreshContent()}
              className="font-semibold underline hover:no-underline cursor-pointer"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <Outlet />
      </main>

      {/* Comprehensive Institutional Footer */}
      <BrandAccentBar />
      <footer className="bg-ink text-white py-14 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-md bg-white p-1 ring-1 ring-white/25 shrink-0 flex items-center justify-center">
                <BrandLogo className="w-full h-full object-contain" />
              </div>
              <div className="flex flex-col leading-tight min-w-0">
                <span className="font-headline text-base font-semibold text-white truncate">
                  {s.shortName}
                </span>
                <span className="text-xs text-white/75 truncate">
                  {s.tagline}
                </span>
              </div>
            </div>
            <p className="text-sm text-white/80 leading-relaxed">{s.footerDescription}</p>
          </div>

          <div className="flex flex-col gap-2.5 text-sm">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-white/80 mb-1">
              Institution
            </h2>
            {footerInstitutionLinks.map((item) => (
              <Link
                key={item.id}
                to={item.toPath}
                className="text-white/85 hover:text-white hover:underline"
              >
                {item.label}
              </Link>
            ))}
          </div>

          <div className="flex flex-col gap-2.5 text-sm">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-white/80 mb-1">
              Research & Archive
            </h2>
            {footerResearchLinks.map((item) => (
              <Link
                key={item.id}
                to={item.toPath}
                className="text-white/85 hover:text-white hover:underline"
              >
                {item.label}
              </Link>
            ))}
            {user ? (
              isAdminTier ? (
                <Link to="/admin" className="text-white/85 hover:text-white hover:underline">Admin Portal</Link>
              ) : (
                <Link to="/dashboard" className="text-white/85 hover:text-white hover:underline">Dashboard</Link>
              )
            ) : (
              <Link to="/admin/login" className="text-white/85 hover:text-white hover:underline">Staff Sign In</Link>
            )}
          </div>

          <div className="flex flex-col gap-2 text-sm">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-white/80 mb-1">
              Official Contact
            </h2>
            <p className="text-white/90">{s.location}</p>
            <a href={`mailto:${s.email}`} className="text-white/90 hover:underline">
              {s.email}
            </a>
            <p className="font-mono text-xs tabular-nums text-white/90">{s.phone}</p>
            <p className="text-xs text-white/80 pt-1">{s.website}</p>
            {s.socialLinks.facebook && isSafeUrl(s.socialLinks.facebook) && (
              <a
                href={s.socialLinks.facebook}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-white/90 hover:text-white hover:underline w-fit"
              >
                <span>Facebook: Xaladhalay 4 Peace Studies</span>
                <ExternalLink className="w-3.5 h-3.5 opacity-80" aria-hidden="true" />
              </a>
            )}
            <Link
              to="/contact"
              className="mt-3 inline-flex w-fit items-center justify-center px-4 py-2 rounded-md bg-brand-green text-xs font-semibold text-white hover:bg-brand-green-hover transition-colors"
            >
              Contact Us
            </Link>
          </div>
        </div>

        <div className="max-w-7xl mx-auto mt-10 pt-6 border-t border-white/15 flex flex-wrap items-center justify-between gap-4 text-xs text-white/80">
          <p>© {new Date().getFullYear()} {s.institutionName}. All rights reserved.</p>
          <div className="flex items-center gap-6">
            <Link to="/privacy-policy" className="hover:text-white hover:underline">
              Privacy Policy
            </Link>
            <Link to="/terms" className="hover:text-white hover:underline">
              Terms of Use
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}
