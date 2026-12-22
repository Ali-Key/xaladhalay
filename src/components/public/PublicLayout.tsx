import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router-dom';
import {
  ChevronDown,
  ExternalLink,
  Mail,
  MapPin,
  Menu,
  Phone,
  Search,
  ShieldCheck,
  X,
} from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import { SafeImage } from '../SafeImage';
import { isSafeUrl } from '../../utils/security';
import { RouteSeo } from '../RouteSeo';
import { BrandAccentBar } from '../ui/InstitutionalUI';

interface DropdownGroup {
  label: string;
  to: string;
  items: Array<{ label: string; to: string }>;
}

export function PublicLayout() {
  const { db } = usePlatform();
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

  const dropdowns: DropdownGroup[] = [
    {
      label: 'About Us',
      to: '/about',
      items: [
        { label: 'Overview', to: '/about' },
        { label: 'History & Origin', to: '/about/history' },
        { label: 'Mission & Vision', to: '/about/mission-vision' },
        { label: 'Our Focus Areas', to: '/our-work' },
        { label: 'Institutional Values', to: '/about/values' },
        { label: 'Leadership & Team', to: '/team' },
      ],
    },
    {
      label: 'Research',
      to: '/research',
      items: [
        { label: 'All Research', to: '/research' },
        { label: 'Ongoing Projects', to: '/research/ongoing' },
        { label: 'Completed Studies', to: '/research/completed' },
      ],
    },
    {
      label: 'Publications',
      to: '/publications',
      items: [
        { label: 'All Publications', to: '/publications' },
        { label: 'Research Papers', to: '/publications/research-papers' },
        { label: 'Reports', to: '/publications/reports' },
        { label: 'Policy Briefs', to: '/publications/policy-briefs' },
        { label: 'Academic Articles', to: '/publications/academic-articles' },
        { label: 'Educational Resources', to: '/publications/educational-resources' },
      ],
    },
    {
      label: 'News & Insights',
      to: '/news',
      items: [
        { label: 'All News & Insights', to: '/news' },
        { label: 'Media Gallery', to: '/gallery' },
      ],
    },
  ];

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

  const pageTitleMap: Record<string, string> = {
    '/': `${s.institutionName} | Somalia`,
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
  const basePath = `/${location.pathname.split('/')[1] || ''}`;
  const seoTitle = pageTitleMap[basePath] ?? `${s.shortName} | Peace Studies & Reconciliation`;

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
            ? 'text-brand-blue-dark border-brand-blue'
            : 'text-ink-muted border-transparent hover:text-brand-blue-dark'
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
                className="block px-4 py-2 text-sm text-ink-muted hover:bg-surface-muted hover:text-brand-blue-dark transition-colors"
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
        description={s.footerDescription}
        canonicalPath={location.pathname}
      />
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:px-4 focus:py-2.5 focus:rounded-md focus:bg-brand-blue-dark focus:text-white focus:text-sm focus:font-semibold focus:shadow-lg"
      >
        Skip to main content
      </a>
      {/* Top Institutional Utility Bar */}
      <BrandAccentBar />
      <div className="bg-surface-muted text-ink-subtle border-b border-border-hairline py-2 px-4 sm:px-6 text-xs">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <MapPin className="w-3.5 h-3.5 text-brand-green" aria-hidden="true" />
              {s.location}
            </span>
            <a
              href={`mailto:${s.email}`}
              className="inline-flex items-center gap-1.5 hover:text-brand-blue-dark hover:underline whitespace-nowrap"
            >
              <Mail className="w-3.5 h-3.5 text-brand-blue-dark" aria-hidden="true" />
              {s.email}
            </a>
            <a
              href={`tel:${s.phone.replace(/\s+/g, '')}`}
              className="hidden sm:inline-flex items-center gap-1.5 font-mono tabular-nums hover:text-brand-blue-dark hover:underline whitespace-nowrap"
            >
              <Phone className="w-3.5 h-3.5 text-brand-green" aria-hidden="true" />
              {s.phone}
            </a>
          </div>
          <Link
            to="/admin"
            className="inline-flex items-center gap-1.5 font-medium text-brand-blue-dark hover:text-brand-blue-hover hover:underline whitespace-nowrap"
          >
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            Admin Portal
          </Link>
        </div>
      </div>

      {/* Main Sticky Header */}
      <header
        ref={navRef}
        className="sticky top-0 z-40 bg-surface/95 backdrop-blur-xs border-b border-border-hairline"
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-[72px] flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3 shrink-0 group">
            <SafeImage
              src={s.logoUrl}
              alt={`${s.shortName} Emblem`}
              eager
              className="w-10 h-10 object-contain rounded-sm border border-border-hairline bg-surface p-0.5"
              fallbackTitle="XI"
            />
            <span className="flex flex-col leading-tight">
              <span className="font-headline text-base font-bold text-ink group-hover:text-brand-green transition-colors whitespace-nowrap">
                {s.shortName}
              </span>
              <span className="text-[11px] font-medium text-ink-muted whitespace-nowrap">
                {s.tagline}
              </span>
            </span>
          </Link>

          {/* Desktop Navigation (exactly 8 clean primary links) */}
          <nav
            aria-label="Primary navigation"
            className="hidden lg:flex items-center gap-5 xl:gap-6"
          >
            <Link
              to="/"
              aria-current={location.pathname === '/' ? 'page' : undefined}
              className={`text-sm font-medium whitespace-nowrap transition-colors py-1 border-b-2 ${
                location.pathname === '/'
                  ? 'text-brand-blue-dark border-brand-blue'
                  : 'text-ink-muted border-transparent hover:text-brand-blue-dark'
              }`}
            >
              Home
            </Link>

            {dropdowns.slice(0, 3).map((group) => renderDropdown(group, 'w-56'))}

            <Link
              to="/programs"
              aria-current={isActive('/programs') ? 'page' : undefined}
              className={`text-sm font-medium whitespace-nowrap transition-colors py-1 border-b-2 ${
                isActive('/programs')
                  ? 'text-brand-blue-dark border-brand-blue'
                  : 'text-ink-muted border-transparent hover:text-brand-blue-dark'
              }`}
            >
              Programs
            </Link>

            {dropdowns.slice(3).map((group) => renderDropdown(group, 'w-52'))}

            <Link
              to="/events"
              aria-current={isActive('/events') ? 'page' : undefined}
              className={`text-sm font-medium whitespace-nowrap transition-colors py-1 border-b-2 ${
                isActive('/events')
                  ? 'text-brand-blue-dark border-brand-blue'
                  : 'text-ink-muted border-transparent hover:text-brand-blue-dark'
              }`}
            >
              Events
            </Link>
            <Link
              to="/contact"
              aria-current={isActive('/contact') ? 'page' : undefined}
              className={`text-sm font-medium whitespace-nowrap transition-colors py-1 border-b-2 ${
                isActive('/contact')
                  ? 'text-brand-blue-dark border-brand-blue'
                  : 'text-ink-muted border-transparent hover:text-brand-blue-dark'
              }`}
            >
              Contact
            </Link>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <Link
              to="/search"
              aria-label="Search website"
              className="inline-flex items-center justify-center w-11 h-11 rounded-md border border-border-control text-ink hover:bg-surface-muted hover:text-brand-blue-dark transition-colors"
            >
              <Search className="w-4 h-4" aria-hidden="true" />
            </Link>
            <Link
              to="/contact?mode=partnership"
              className="hidden sm:inline-flex items-center justify-center px-4 h-11 rounded-md bg-brand-blue-dark text-white text-sm font-semibold hover:bg-brand-blue-hover transition-colors whitespace-nowrap"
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

        {/* Mobile / Tablet Drawer */}
        {mobileOpen && (
          <div className="lg:hidden border-t border-border-hairline bg-surface max-h-[75vh] overflow-y-auto px-4 py-4">
            <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
              <Link
                to="/"
                className="px-3 py-2.5 rounded-md text-sm font-semibold text-ink hover:bg-surface-muted"
              >
                Home
              </Link>
              {dropdowns.map((group) => (
                <div key={group.label} className="pt-2">
                  <Link
                    to={group.to}
                    className="px-3 py-1.5 text-xs font-semibold text-brand-green block"
                  >
                    {group.label}
                  </Link>
                  <div className="flex flex-col pl-2">
                    {group.items.slice(1).map((item) => (
                      <Link
                        key={item.to}
                        to={item.to}
                        className="px-3 py-2 rounded-md text-sm text-ink-muted hover:bg-surface-muted hover:text-ink"
                      >
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </div>
              ))}
              <div className="pt-2 border-t border-border-hairline mt-2 flex flex-col">
                {[
                  { label: 'Programs', to: '/programs' },
                  { label: 'Events', to: '/events' },
                  { label: 'Search', to: '/search' },
                  { label: 'FAQ', to: '/faq' },
                  { label: 'Contact', to: '/contact' },
                ].map((link) => (
                  <Link
                    key={link.to}
                    to={link.to}
                    className="px-3 py-2.5 rounded-md text-sm font-medium text-ink hover:bg-surface-muted"
                  >
                    {link.label}
                  </Link>
                ))}
                <Link
                  to="/admin"
                  className="px-3 py-2.5 rounded-md text-sm font-medium text-brand-blue-dark hover:bg-brand-blue-tint"
                >
                  Admin Portal
                </Link>
                <Link
                  to="/contact?mode=partnership"
                  className="mt-3 inline-flex items-center justify-center px-4 h-11 rounded-md bg-brand-blue-dark text-white text-sm font-semibold hover:bg-brand-blue-hover"
                >
                  Partner With Us
                </Link>
              </div>
            </nav>
          </div>
        )}
      </header>

      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <Outlet />
      </main>

      {/* Comprehensive Institutional Footer */}
      <BrandAccentBar />
      <footer className="bg-ink text-white py-14 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
          <div className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <SafeImage
                src={s.logoUrl}
                alt={`${s.shortName} Emblem`}
                className="w-10 h-10 object-contain rounded-sm bg-surface p-0.5"
                fallbackTitle="XI"
              />
              <span className="font-headline text-base font-bold">{s.shortName}</span>
            </div>
            <p className="text-sm text-white/80 leading-relaxed">{s.footerDescription}</p>
          </div>

          <div className="flex flex-col gap-2.5 text-sm">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-white/75 mb-1">
              Institution
            </h2>
            <Link to="/about" className="text-white/85 hover:text-white hover:underline">About Us</Link>
            <Link to="/about/history" className="text-white/85 hover:text-white hover:underline">Origin & History</Link>
            <Link to="/our-work" className="text-white/85 hover:text-white hover:underline">Our Work</Link>
            <Link to="/programs" className="text-white/85 hover:text-white hover:underline">Programs</Link>
            <Link to="/team" className="text-white/85 hover:text-white hover:underline">Our Team</Link>
            <Link to="/gallery" className="text-white/85 hover:text-white hover:underline">Gallery</Link>
          </div>

          <div className="flex flex-col gap-2.5 text-sm">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-white/75 mb-1">
              Research & Archive
            </h2>
            <Link to="/research" className="text-white/85 hover:text-white hover:underline">Research Directory</Link>
            <Link to="/publications" className="text-white/85 hover:text-white hover:underline">Publications Library</Link>
            <Link to="/news" className="text-white/85 hover:text-white hover:underline">News &amp; Insights</Link>
            <Link to="/events" className="text-white/85 hover:text-white hover:underline">Events</Link>
            <Link to="/search" className="text-white/85 hover:text-white hover:underline">Search Archive</Link>
            <Link to="/faq" className="text-white/85 hover:text-white hover:underline">FAQ</Link>
            <Link to="/admin" className="text-white/85 hover:text-white hover:underline">Administration Portal</Link>
          </div>

          <div className="flex flex-col gap-2 text-sm">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-white/75 mb-1">
              Official Contact
            </h2>
            <p className="text-white/90">{s.location}</p>
            <a href={`mailto:${s.email}`} className="text-white/90 hover:underline">
              {s.email}
            </a>
            <p className="font-mono text-xs tabular-nums text-white/90">{s.phone}</p>
            <p className="text-xs text-white/75 pt-1">{s.website}</p>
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

        <div className="max-w-7xl mx-auto mt-10 pt-6 border-t border-white/15 flex flex-wrap items-center justify-between gap-4 text-xs text-white/75">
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
