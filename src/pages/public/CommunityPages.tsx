import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Calendar, CheckCircle2, ChevronLeft, ChevronRight, ExternalLink, Mail, MapPin, Phone, X } from 'lucide-react';
import { z } from 'zod';
import { usePlatform } from '../../context/PlatformContext';
import { SafeImage } from '../../components/SafeImage';
import { formatDateShort, isSafeUrl } from '../../utils/security';
import { PageHero } from './AboutPages';
import { AlertBanner, EmptyState, FormattedProse, GridSkeleton, Pagination } from '../../components/ui/InstitutionalUI';

const COMMUNITY_PAGE_SIZE = 6;

/* -------------------- PROGRAMS -------------------- */
export function ProgramsPage() {
  const { slug } = useParams<{ slug?: string }>();
  const { db, loadingContent, contentError, refreshContent } = usePlatform();
  const published = db.programs.filter((p) => p.publishStatus === 'published');

  if (slug) {
    const prog = published.find((p) => p.slug === slug);
    if (!prog) {
      return (
        <div className="py-20 px-6 text-center">
          <h1 className="font-headline text-3xl font-semibold mb-3">Program Not Found</h1>
          <Link to="/programs" className="text-sm font-semibold text-brand-green hover:underline">
            Back to Programs
          </Link>
        </div>
      );
    }
    return (
      <div className="flex flex-col">
        <PageHero
          breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Programs', to: '/programs' }, { label: prog.title }]}
          title={prog.title}
          description={prog.summary}
        />
        <section className="py-12 px-4 sm:px-6 bg-bg-page">
          <div className="max-w-4xl mx-auto flex flex-col gap-6">
            {prog.imageUrl && (
              <div className="aspect-[16/9] rounded-md overflow-hidden border border-border-hairline bg-surface">
                <SafeImage
                  src={prog.imageUrl}
                  alt={prog.imageAlt ?? prog.title}
                  sizes="(max-width: 1024px) 100vw, 896px"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="bg-surface border border-border-hairline rounded-md p-8 flex flex-col gap-6">
              <FormattedProse text={prog.description} />
              <div>
                <h2 className="font-headline text-xl font-semibold text-ink mb-3">Objectives</h2>
                <ul className="flex flex-col gap-2 text-sm text-ink-muted">
                  {prog.objectives.map((o) => (
                    <li key={o} className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-brand-green shrink-0 mt-0.5" />
                      <span>{o}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h2 className="font-headline text-xl font-semibold text-ink mb-3">Key Activities</h2>
                <ul className="list-disc pl-5 text-sm text-ink-muted space-y-1.5">
                  {prog.activities.map((a) => (
                    <li key={a}>{a}</li>
                  ))}
                </ul>
              </div>
            </div>
            <Link to="/programs" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-green hover:underline w-fit">
              Back to Programs
            </Link>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <PageHero
        breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Programs' }]}
        title="Programs & Activities"
        description="Structured educational workshops, heritage documentation initiatives, and community dialogue programs across Somalia."
      />
      <section className="py-12 px-4 sm:px-6 bg-bg-page">
        <div className="max-w-7xl mx-auto">
          {loadingContent && published.length === 0 ? (
            <GridSkeleton count={2} cols={2} heightClass="h-80" label="Loading programs" />
          ) : published.length === 0 && contentError ? (
            <EmptyState
              title="Unable to load programs"
              description={contentError}
              action={
                <button
                  type="button"
                  onClick={() => void refreshContent()}
                  className="px-4 py-2 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover cursor-pointer"
                >
                  Retry
                </button>
              }
            />
          ) : published.length === 0 ? (
            <EmptyState
              title="No programs published yet"
              description="Current institutional programs and educational workshops will appear here once published."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {published.map((prog) => (
                <Link
                  key={prog.id}
                  to={`/programs/${prog.slug}`}
                  className="bg-surface border border-border-hairline rounded-md overflow-hidden hover:border-brand-green transition-colors flex flex-col"
                >
                  {prog.imageUrl && (
                    <div className="aspect-[16/10] overflow-hidden border-b border-border-hairline">
                      <SafeImage
                        src={prog.imageUrl}
                        alt={prog.imageAlt ?? prog.title}
                        sizes="(max-width: 768px) 100vw, 50vw"
                        className="w-full h-full object-cover"
                      />
                    </div>
                  )}
                  <div className="p-6 flex flex-col gap-2">
                    <span className="text-xs font-semibold text-brand-green capitalize">
                      {prog.programStatus}
                    </span>
                    <h2 className="font-title text-xl font-semibold text-ink">{prog.title}</h2>
                    <p className="text-sm text-ink-muted leading-relaxed">{prog.summary}</p>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

/* -------------------- NEWS -------------------- */
export function NewsPage() {
  const { slug } = useParams<{ slug?: string }>();
  const { db, loadingContent, contentError, refreshContent } = usePlatform();
  const [searchParams, setSearchParams] = useSearchParams();
  const selectedCategory = searchParams.get('category') || 'All';
  const rawPage = Number.parseInt(searchParams.get('page') || '1', 10);
  const requestedPage = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;

  const published = useMemo(
    () => db.newsArticles.filter((n) => n.status === 'published'),
    [db.newsArticles]
  );
  const categories = useMemo(
    () => ['All', ...Array.from(new Set(published.map((n) => n.category)))],
    [published]
  );
  const effectiveCategory = categories.includes(selectedCategory) ? selectedCategory : 'All';
  const filtered = useMemo(
    () => (effectiveCategory === 'All' ? published : published.filter((n) => n.category === effectiveCategory)),
    [published, effectiveCategory]
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / COMMUNITY_PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);
  const paginated = useMemo(
    () => filtered.slice((page - 1) * COMMUNITY_PAGE_SIZE, page * COMMUNITY_PAGE_SIZE),
    [filtered, page]
  );

  const updateNewsParams = (nextCategory: string, nextPage: number) => {
    const next = new URLSearchParams();
    if (nextCategory && nextCategory !== 'All') next.set('category', nextCategory);
    if (nextPage > 1) next.set('page', String(nextPage));
    setSearchParams(next);
  };

  if (slug) {
    const article = published.find((n) => n.slug === slug);
    if (!article) {
      return (
        <div className="py-20 px-6 text-center">
          <h1 className="font-headline text-3xl font-semibold mb-3">Article Not Found</h1>
          <Link to="/news" className="text-sm font-semibold text-brand-green hover:underline">
            Back to News
          </Link>
        </div>
      );
    }
    return (
      <div className="flex flex-col">
        <PageHero
          breadcrumb={[{ label: 'Home', to: '/' }, { label: 'News & Insights', to: '/news' }, { label: article.category }]}
          title={article.title}
          description={`${article.author} · ${formatDateShort(article.publicationDate)}`}
        />
        <article className="py-12 px-4 sm:px-6 bg-bg-page">
          <div className="max-w-3xl mx-auto flex flex-col gap-6">
            {article.featuredImage && (
              <div className="aspect-[16/9] rounded-md overflow-hidden border border-border-hairline bg-surface">
                <SafeImage
                  src={article.featuredImage}
                  alt={article.featuredImageAlt ?? article.title}
                  sizes="(max-width: 768px) 100vw, 768px"
                  className="w-full h-full object-cover"
                />
              </div>
            )}
            <div className="bg-surface border border-border-hairline rounded-md p-6 sm:p-8 flex flex-col gap-4">
              <p className="text-base font-medium text-ink leading-relaxed max-w-[68ch]">{article.summary}</p>
              <FormattedProse text={article.content} />
            </div>
            <Link to="/news" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-green hover:underline w-fit">
              Back to News & Insights
            </Link>
          </div>
        </article>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <PageHero
        breadcrumb={[{ label: 'Home', to: '/' }, { label: 'News & Insights' }]}
        title="News & Insights"
        description="Institutional announcements, fieldwork updates, and commentary published by Xaladhalay Institute."
      />
      <section className="py-12 px-4 sm:px-6 bg-bg-page">
        <div className="max-w-7xl mx-auto flex flex-col gap-6">
          {categories.length > 1 && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2" role="group" aria-label="Filter news by category">
                {categories.map((c) => (
                  <button
                    key={c}
                    type="button"
                    aria-pressed={effectiveCategory === c}
                    onClick={() => updateNewsParams(c, 1)}
                    className={`px-3.5 py-2 rounded-md text-xs font-semibold cursor-pointer ${
                      effectiveCategory === c
                        ? 'bg-brand-green text-white'
                        : 'bg-surface border border-border-control text-ink-muted hover:text-ink'
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <p className="text-xs text-ink-muted tabular-nums">
                {filtered.length} article{filtered.length === 1 ? '' : 's'}
              </p>
            </div>
          )}

          {loadingContent && published.length === 0 ? (
            <GridSkeleton count={3} cols={3} heightClass="h-72" label="Loading news articles" />
          ) : published.length === 0 && contentError ? (
            <EmptyState
              title="Unable to load news articles"
              description={contentError}
              action={
                <button
                  type="button"
                  onClick={() => void refreshContent()}
                  className="px-4 py-2 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover cursor-pointer"
                >
                  Retry
                </button>
              }
            />
          ) : filtered.length === 0 ? (
            <EmptyState
              title="No news articles found"
              description="Announcements, fieldwork updates, and institutional commentary for this category will appear here."
            />
          ) : (
            <>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {paginated.map((item) => (
                  <Link
                    key={item.id}
                    to={`/news/${item.slug}`}
                    className="bg-surface border border-border-hairline rounded-md overflow-hidden hover:border-brand-green transition-colors flex flex-col"
                  >
                    {item.featuredImage && (
                      <div className="aspect-[16/10] overflow-hidden border-b border-border-hairline">
                        <SafeImage
                          src={item.featuredImage}
                          alt={item.featuredImageAlt ?? item.title}
                          sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                          className="w-full h-full object-cover"
                        />
                      </div>
                    )}
                    <div className="p-6 flex flex-col gap-2">
                      <p className="text-xs text-ink-muted">
                        <span className="font-semibold text-brand-green">{item.category}</span> ·{' '}
                        <span className="tabular-nums">{formatDateShort(item.publicationDate)}</span>
                      </p>
                      <h2 className="font-title text-lg font-semibold text-ink leading-snug">
                        {item.title}
                      </h2>
                      <p className="text-sm text-ink-muted leading-relaxed">{item.summary}</p>
                    </div>
                  </Link>
                ))}
              </div>
              <Pagination
                page={page}
                totalPages={totalPages}
                onPageChange={(next) => updateNewsParams(effectiveCategory, next)}
                ariaLabel="News pagination"
              />
            </>
          )}
        </div>
      </section>
    </div>
  );
}

/* -------------------- EVENTS -------------------- */
export function EventsPage() {
  const { slug } = useParams<{ slug?: string }>();
  const { db, loadingContent, contentError, refreshContent } = usePlatform();
  const [searchParams, setSearchParams] = useSearchParams();
  const rawStatus = searchParams.get('status');
  const statusFilter: 'all' | 'upcoming' | 'past' =
    rawStatus === 'upcoming' || rawStatus === 'past' ? rawStatus : 'all';
  const rawPage = Number.parseInt(searchParams.get('page') || '1', 10);
  const requestedPage = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;

  const published = useMemo(
    () => db.events.filter((e) => e.publishStatus === 'published'),
    [db.events]
  );

  const isPastEvent = (ev: { eventStatus?: string; date: string }) => {
    if (ev.eventStatus === 'past' || ev.eventStatus === 'completed') return true;
    if (ev.eventStatus === 'upcoming') return false;
    const parsed = Date.parse(ev.date);
    return Number.isFinite(parsed) && parsed < Date.now();
  };

  const filtered = useMemo(() => {
    if (statusFilter === 'all') return published;
    return published.filter((e) => (statusFilter === 'past' ? isPastEvent(e) : !isPastEvent(e)));
  }, [published, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / COMMUNITY_PAGE_SIZE));
  const page = Math.min(requestedPage, totalPages);
  const paginated = useMemo(
    () => filtered.slice((page - 1) * COMMUNITY_PAGE_SIZE, page * COMMUNITY_PAGE_SIZE),
    [filtered, page]
  );

  const updateEventParams = (nextStatus: 'all' | 'upcoming' | 'past', nextPage: number) => {
    const next = new URLSearchParams();
    if (nextStatus !== 'all') next.set('status', nextStatus);
    if (nextPage > 1) next.set('page', String(nextPage));
    setSearchParams(next);
  };

  if (slug) {
    const ev = published.find((e) => e.slug === slug);
    if (!ev) {
      return (
        <div className="py-20 px-6 text-center">
          <h1 className="font-headline text-3xl font-semibold mb-3">Event Not Found</h1>
          <Link to="/events" className="text-sm font-semibold text-brand-green hover:underline">
            Back to Events
          </Link>
        </div>
      );
    }
    const past = isPastEvent(ev);
    return (
      <div className="flex flex-col">
        <PageHero
          breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Events', to: '/events' }, { label: ev.title }]}
          title={ev.title}
          description={`${formatDateShort(ev.date)} · ${ev.time} · ${ev.venue}`}
        />
        <section className="py-12 px-4 sm:px-6 bg-bg-page">
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-8 flex flex-col gap-6">
              <div className="bg-surface border border-border-hairline rounded-md p-6 sm:p-8 flex flex-col gap-5">
                <h2 className="font-headline text-2xl font-semibold text-ink">About This Event</h2>
                <FormattedProse text={ev.description} />
                <div className="bg-surface-muted border border-border-hairline rounded-md p-4 text-sm text-ink">
                  <strong>Participation:</strong> {ev.registrationInfo}
                </div>
              </div>
              <Link to="/events" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-green hover:underline w-fit">
                Back to Events
              </Link>
            </div>
            <aside className="lg:col-span-4 flex flex-col gap-5">
              <div className="bg-surface border border-border-hairline rounded-md p-6 flex flex-col gap-3 text-sm">
                <h3 className="font-headline text-lg font-semibold text-ink border-b border-border-hairline pb-2">
                  Event Details
                </h3>
                <dl className="flex flex-col gap-3">
                  <div>
                    <dt className="text-xs text-ink-muted">Status</dt>
                    <dd className="font-semibold text-ink capitalize">{past ? 'Past' : 'Upcoming'}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">Date</dt>
                    <dd className="tabular-nums text-ink">{formatDateShort(ev.date)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">Time</dt>
                    <dd className="text-ink">{ev.time}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">Venue</dt>
                    <dd className="text-ink">{ev.venue}</dd>
                  </div>
                </dl>
              </div>
            </aside>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <PageHero
        breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Events' }]}
        title="Events & Forums"
        description="Public roundtables, workshops, and academic forums convened by Xaladhalay Institute."
      />
      <section className="py-12 px-4 sm:px-6 bg-bg-page">
        <div className="max-w-5xl mx-auto flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Filter events by schedule">
              {([
                ['all', 'All Events'],
                ['upcoming', 'Upcoming'],
                ['past', 'Past'],
              ] as const).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  aria-pressed={statusFilter === key}
                  onClick={() => updateEventParams(key, 1)}
                  className={`px-3.5 py-2 rounded-md text-xs font-semibold cursor-pointer ${
                    statusFilter === key
                      ? 'bg-brand-green text-white'
                      : 'bg-surface border border-border-control text-ink-muted hover:text-ink'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <p className="text-xs text-ink-muted tabular-nums">
              {filtered.length} event{filtered.length === 1 ? '' : 's'}
            </p>
          </div>

          {loadingContent && published.length === 0 ? (
            <GridSkeleton count={2} cols={2} heightClass="h-44" label="Loading events" />
          ) : published.length === 0 && contentError ? (
            <EmptyState
              title="Unable to load events"
              description={contentError}
              action={
                <button
                  type="button"
                  onClick={() => void refreshContent()}
                  className="px-4 py-2 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover cursor-pointer"
                >
                  Retry
                </button>
              }
            />
          ) : filtered.length === 0 ? (
            <EmptyState
              title="No matching events found"
              description={
                statusFilter === 'upcoming'
                  ? 'No upcoming events are currently scheduled. Check back soon or browse past events.'
                  : 'Events matching this filter will appear here.'
              }
            />
          ) : (
            <>
              <div className="flex flex-col gap-5">
                {paginated.map((ev) => (
                  <Link
                    key={ev.id}
                    to={`/events/${ev.slug}`}
                    className="bg-surface border border-border-hairline rounded-md p-6 hover:border-brand-green transition-colors flex flex-col gap-2"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-brand-green">
                      <Calendar className="w-4 h-4" aria-hidden="true" />
                      <span className="tabular-nums">{formatDateShort(ev.date)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-ink-muted font-normal">{ev.time}</span>
                      <span aria-hidden="true">·</span>
                      <span className="text-ink-muted font-normal">{ev.venue}</span>
                    </div>
                    <h2 className="font-title text-xl font-semibold text-ink">{ev.title}</h2>
                    <p className="text-sm text-ink-muted leading-relaxed line-clamp-2">{ev.description}</p>
                  </Link>
                ))}
              </div>
              <Pagination
                page={page}
                totalPages={totalPages}
                onPageChange={(next) => updateEventParams(statusFilter, next)}
                ariaLabel="Events pagination"
              />
            </>
          )}
        </div>
      </section>
    </div>
  );
}

/* -------------------- GALLERY -------------------- */
export function GalleryPage() {
  const { db, loadingContent, contentError, refreshContent } = usePlatform();
  const [cat, setCat] = useState('All');
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const triggerRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);
  const lastOpenedIdxRef = useRef<number | null>(null);

  const items = db.galleryItems
    .filter((g) => g.status === 'published')
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const categories = ['All', ...Array.from(new Set(items.map((i) => i.category)))];
  const filtered = cat === 'All' ? items : items.filter((i) => i.category === cat);

  const activeItem = lightboxIdx !== null ? filtered[lightboxIdx] ?? null : null;

  const openLightbox = (idx: number) => {
    lastOpenedIdxRef.current = idx;
    setLightboxIdx(idx);
  };

  const closeLightbox = () => {
    const returnIdx = lastOpenedIdxRef.current;
    setLightboxIdx(null);
    requestAnimationFrame(() => {
      if (returnIdx !== null) {
        triggerRefs.current[returnIdx]?.focus();
      }
    });
  };

  const goPrev = () => {
    setLightboxIdx((curr) =>
      curr === null || filtered.length === 0 ? curr : (curr - 1 + filtered.length) % filtered.length
    );
  };

  const goNext = () => {
    setLightboxIdx((curr) =>
      curr === null || filtered.length === 0 ? curr : (curr + 1) % filtered.length
    );
  };

  useEffect(() => {
    if (lightboxIdx === null) return;
    closeBtnRef.current?.focus();
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closeLightbox();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goPrev();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goNext();
      } else if (e.key === 'Tab' && modalRef.current) {
        const focusable = Array.from(
          modalRef.current.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])'
          )
        );
        if (focusable.length === 0) return;
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [lightboxIdx, filtered.length]);

  useEffect(() => {
    setLightboxIdx(null);
  }, [cat]);

  return (
    <div className="flex flex-col">
      <PageHero
        breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Gallery' }]}
        title="Institutional Gallery"
        description="Photographs documenting community dialogues, archival research, workshops, and academic forums."
      />
      <section className="py-10 px-4 sm:px-6 bg-bg-page">
        <div className="max-w-7xl mx-auto flex flex-col gap-6">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter gallery by category">
            {categories.map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={cat === c}
                onClick={() => setCat(c)}
                className={`px-3.5 py-2 rounded-md text-xs font-semibold cursor-pointer ${
                  cat === c
                    ? 'bg-brand-green text-white'
                    : 'bg-surface border border-border-control text-ink-muted hover:text-ink'
                }`}
              >
                {c}
              </button>
            ))}
          </div>
          {loadingContent && items.length === 0 ? (
            <GridSkeleton count={3} cols={3} heightClass="h-72" label="Loading gallery items" />
          ) : items.length === 0 && contentError ? (
            <EmptyState
              title="Unable to load gallery photographs"
              description={contentError}
              action={
                <button
                  type="button"
                  onClick={() => void refreshContent()}
                  className="px-4 py-2 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover cursor-pointer"
                >
                  Retry
                </button>
              }
            />
          ) : filtered.length === 0 ? (
            <EmptyState
              title="No gallery photographs found"
              description="Published photographs for this category will appear here."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {filtered.map((item, idx) => (
                <figure
                  key={item.id}
                  className="bg-surface border border-border-hairline rounded-md overflow-hidden flex flex-col"
                >
                  <button
                    ref={(el) => {
                      triggerRefs.current[idx] = el;
                    }}
                    type="button"
                    onClick={() => openLightbox(idx)}
                    aria-label={`View larger image: ${item.title}`}
                    className="group relative aspect-[16/10] w-full overflow-hidden bg-surface-muted cursor-pointer text-left focus-visible:outline-offset-[-2px]"
                  >
                    <SafeImage
                      src={item.url}
                      alt={item.altText}
                      sizes="(max-width: 768px) 100vw, (max-width: 1024px) 50vw, 33vw"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      fallbackTitle={item.title}
                    />
                  </button>
                  <figcaption className="p-4 flex flex-col gap-1">
                    <span className="text-xs font-semibold text-brand-green">{item.category}</span>
                    <span className="font-title text-base font-semibold text-ink">{item.title}</span>
                    <span className="text-xs text-ink-muted leading-relaxed">{item.caption}</span>
                  </figcaption>
                </figure>
              ))}
            </div>
          )}
        </div>
      </section>

      {activeItem && lightboxIdx !== null && (
        <div
          ref={modalRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="gallery-lightbox-title"
          aria-describedby="gallery-lightbox-caption"
          className="fixed inset-0 z-50 bg-ink/85 flex items-center justify-center p-4 sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeLightbox();
          }}
        >
          <div className="bg-surface rounded-md border border-border-hairline max-w-4xl w-full overflow-hidden shadow-xl flex flex-col max-h-[90vh]">
            <div className="flex items-center justify-between gap-4 px-4 sm:px-5 py-3 border-b border-border-hairline">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-brand-green">{activeItem.category}</p>
                <h2
                  id="gallery-lightbox-title"
                  className="font-title text-base sm:text-lg font-semibold text-ink truncate"
                >
                  {activeItem.title}
                </h2>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className="text-xs text-ink-muted tabular-nums">
                  {lightboxIdx + 1} / {filtered.length}
                </span>
                <button
                  ref={closeBtnRef}
                  type="button"
                  onClick={closeLightbox}
                  aria-label="Close image viewer"
                  className="inline-flex items-center justify-center w-10 h-10 rounded-md border border-border-control text-ink hover:bg-surface-muted cursor-pointer"
                >
                  <X className="w-5 h-5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="relative bg-ink flex items-center justify-center overflow-hidden min-h-[240px] max-h-[65vh]">
              <SafeImage
                src={activeItem.url}
                alt={activeItem.altText}
                sizes="100vw"
                eager
                className="w-full max-h-[65vh] object-contain"
                fallbackTitle={activeItem.title}
              />
              {filtered.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={goPrev}
                    aria-label="Previous photograph"
                    className="absolute left-3 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface/90 text-ink border border-border-hairline hover:bg-surface cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={goNext}
                    aria-label="Next photograph"
                    className="absolute right-3 top-1/2 -translate-y-1/2 inline-flex items-center justify-center w-10 h-10 rounded-full bg-surface/90 text-ink border border-border-hairline hover:bg-surface cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" aria-hidden="true" />
                  </button>
                </>
              )}
            </div>

            <p
              id="gallery-lightbox-caption"
              className="px-4 sm:px-5 py-3 text-sm text-ink-muted border-t border-border-hairline"
            >
              {activeItem.caption}
            </p>
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------- TEAM -------------------- */
export function TeamPage() {
  const { slug } = useParams<{ slug?: string }>();
  const { db, loadingContent, contentError, refreshContent } = usePlatform();
  const members = db.teamMembers
    .filter((t) => t.status === 'published')
    .sort((a, b) => a.displayOrder - b.displayOrder);

  if (slug) {
    const member = members.find((m) => m.slug === slug);
    if (!member) {
      return (
        <div className="py-20 px-6 text-center">
          <h1 className="font-headline text-3xl font-semibold mb-3">Profile Not Found</h1>
          <Link to="/team" className="text-sm font-semibold text-brand-green hover:underline">
            Back to Team
          </Link>
        </div>
      );
    }
    return (
      <div className="flex flex-col">
        <PageHero
          breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Our Team', to: '/team' }, { label: member.name }]}
          title={member.name}
          description={member.position}
        />
        <section className="py-12 px-4 sm:px-6 bg-bg-page">
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-8 flex flex-col gap-6">
              <div className="bg-surface border border-border-hairline rounded-md p-6 sm:p-8 flex flex-col gap-4">
                <h2 className="font-headline text-2xl font-semibold text-ink">Biography</h2>
                <FormattedProse text={member.biography} />
              </div>
              <Link to="/team" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-green hover:underline w-fit">
                Back to Team
              </Link>
            </div>
            <aside className="lg:col-span-4 flex flex-col gap-5">
              <div className="bg-surface border border-border-hairline rounded-md p-6 flex flex-col gap-3 text-sm">
                <h3 className="font-headline text-lg font-semibold text-ink border-b border-border-hairline pb-2">
                  Profile Details
                </h3>
                <dl className="flex flex-col gap-3">
                  <div>
                    <dt className="text-xs text-ink-muted">Position</dt>
                    <dd className="font-semibold text-ink">{member.position}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-muted">Unit</dt>
                    <dd className="text-ink">{member.unit}</dd>
                  </div>
                </dl>
              </div>
            </aside>
          </div>
        </section>
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <PageHero
        breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Our Team' }]}
        title="Our Team & Institutional Units"
        description="Meet the scholars, facilitators, and institutional units advancing peace studies and reconciliation."
      />
      <section className="py-12 px-4 sm:px-6 bg-bg-page">
        <div className="max-w-7xl mx-auto">
          {loadingContent && members.length === 0 ? (
            <GridSkeleton count={3} cols={3} heightClass="h-48" label="Loading team members" />
          ) : members.length === 0 && contentError ? (
            <EmptyState
              title="Unable to load team profiles"
              description={contentError}
              action={
                <button
                  type="button"
                  onClick={() => void refreshContent()}
                  className="px-4 py-2 rounded-md bg-brand-green text-white text-xs font-semibold hover:bg-brand-green-hover cursor-pointer"
                >
                  Retry
                </button>
              }
            />
          ) : members.length === 0 ? (
            <EmptyState
              title="No team profiles published yet"
              description="Approved leadership and research unit profiles will appear here."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {members.map((m) => (
                <Link
                  key={m.id}
                  to={`/team/${m.slug}`}
                  className="bg-surface border border-border-hairline rounded-md p-6 hover:border-brand-green transition-colors flex flex-col gap-2"
                >
                  <p className="text-xs font-semibold text-brand-green">{m.unit}</p>
                  <h2 className="font-title text-lg font-semibold text-ink">{m.name}</h2>
                  <p className="text-xs text-ink-muted">{m.position}</p>
                  <p className="text-sm text-ink-muted leading-relaxed mt-1">{m.biography}</p>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

/* -------------------- CONTACT & PARTNERSHIP -------------------- */
const contactSchema = z.object({
  senderName: z.string().min(2, 'Please enter your name.'),
  email: z.string().email('Please enter a valid email address.'),
  subject: z.string().min(3, 'Please enter a subject.'),
  message: z.string().min(10, 'Message must be at least 10 characters.'),
});

const inquirySchema = z.object({
  organization: z.string().min(2, 'Please enter your organization.'),
  contactPerson: z.string().min(2, 'Please enter a contact person.'),
  email: z.string().email('Please enter a valid email address.'),
  inquiryType: z.enum([
    'Academic Partnership',
    'Policy Collaboration',
    'Community Dialogue',
    'Research Grant',
    'Media & Press',
  ]),
  message: z.string().min(10, 'Please provide details on your proposed collaboration.'),
});

export function ContactPage() {
  const [params, setParams] = useSearchParams();
  const { db, submitContactMessage, submitPartnershipInquiry } = usePlatform();
  const mode = params.get('mode') === 'partnership' ? 'partnership' : 'contact';
  const s = db.siteSettings;

  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const contactTabRef = useRef<HTMLButtonElement>(null);
  const partnershipTabRef = useRef<HTMLButtonElement>(null);

  const [contactForm, setContactForm] = useState({
    senderName: '',
    email: '',
    subject: '',
    message: '',
  });
  const [inquiryForm, setInquiryForm] = useState({
    organization: '',
    contactPerson: '',
    email: '',
    inquiryType: 'Academic Partnership' as const,
    message: '',
  });

  const selectMode = (next: 'contact' | 'partnership', focusTab = false) => {
    setParams(next === 'partnership' ? { mode: 'partnership' } : {});
    setSent(false);
    setError(null);
    if (focusTab) {
      requestAnimationFrame(() => {
        if (next === 'contact') contactTabRef.current?.focus();
        else partnershipTabRef.current?.focus();
      });
    }
  };

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      selectMode(mode === 'contact' ? 'partnership' : 'contact', true);
    } else if (e.key === 'Home') {
      e.preventDefault();
      selectMode('contact', true);
    } else if (e.key === 'End') {
      e.preventDefault();
      selectMode('partnership', true);
    }
  };

  const handleContact = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const res = contactSchema.safeParse(contactForm);
    if (!res.success) {
      setError(res.error.issues[0]?.message ?? 'Invalid input.');
      setSent(false);
      return;
    }
    setError(null);
    setSent(false);
    setSubmitting(true);
    try {
      const outcome = await submitContactMessage(res.data);
      if (outcome.ok) {
        setContactForm({ senderName: '', email: '', subject: '', message: '' });
        setSent(true);
      } else {
        setError(outcome.error ?? 'Unable to send your message right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleInquiry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const res = inquirySchema.safeParse(inquiryForm);
    if (!res.success) {
      setError(res.error.issues[0]?.message ?? 'Invalid input.');
      setSent(false);
      return;
    }
    setError(null);
    setSent(false);
    setSubmitting(true);
    try {
      const outcome = await submitPartnershipInquiry(res.data);
      if (outcome.ok) {
        setInquiryForm({
          organization: '',
          contactPerson: '',
          email: '',
          inquiryType: 'Academic Partnership',
          message: '',
        });
        setSent(true);
      } else {
        setError(outcome.error ?? 'Unable to submit your partnership inquiry right now. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="flex flex-col">
      <PageHero
        breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Contact' }]}
        title="Contact & Partnerships"
        description="Reach the institute directly or submit an institutional collaboration inquiry."
      />
      <section className="py-12 px-4 sm:px-6 bg-bg-page">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-7 bg-surface border border-border-hairline rounded-md p-6 sm:p-8 flex flex-col gap-6">
            <div
              role="tablist"
              aria-label="Inquiry type"
              onKeyDown={handleTabKeyDown}
              className="flex flex-wrap gap-6 border-b border-border-hairline"
            >
              <button
                ref={contactTabRef}
                id="tab-contact"
                type="button"
                role="tab"
                aria-selected={mode === 'contact'}
                aria-controls="panel-contact"
                tabIndex={mode === 'contact' ? 0 : -1}
                onClick={() => selectMode('contact')}
                className={`-mb-px pb-3 pt-1 text-sm font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'contact'
                    ? 'border-brand-green text-ink'
                    : 'border-transparent text-ink-muted hover:text-ink hover:border-border-control'
                }`}
              >
                General Message
              </button>
              <button
                ref={partnershipTabRef}
                id="tab-partnership"
                type="button"
                role="tab"
                aria-selected={mode === 'partnership'}
                aria-controls="panel-partnership"
                tabIndex={mode === 'partnership' ? 0 : -1}
                onClick={() => selectMode('partnership')}
                className={`-mb-px pb-3 pt-1 text-sm font-semibold border-b-2 transition-colors cursor-pointer whitespace-nowrap ${
                  mode === 'partnership'
                    ? 'border-brand-green text-ink'
                    : 'border-transparent text-ink-muted hover:text-ink hover:border-border-control'
                }`}
              >
                Partnership Inquiry
              </button>
            </div>

            {sent && (
              <AlertBanner tone="success">
                Your submission has been recorded for review by the institute desk.
              </AlertBanner>
            )}

            {error && <AlertBanner tone="danger">{error}</AlertBanner>}

            {mode === 'contact' ? (
              <div role="tabpanel" id="panel-contact" aria-labelledby="tab-contact">
                <form noValidate onSubmit={handleContact} className="flex flex-col gap-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                      Full Name
                      <input
                        required
                        autoComplete="name"
                        value={contactForm.senderName}
                        onChange={(e) => setContactForm({ ...contactForm, senderName: e.target.value })}
                        className="rounded-md border border-border-control px-3 py-2.5 text-sm font-normal"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                      Email
                      <input
                        required
                        type="email"
                        autoComplete="email"
                        value={contactForm.email}
                        onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                        className="rounded-md border border-border-control px-3 py-2.5 text-sm font-normal"
                      />
                    </label>
                  </div>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                    Subject
                    <input
                      required
                      value={contactForm.subject}
                      onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
                      className="rounded-md border border-border-control px-3 py-2.5 text-sm font-normal"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                    Message
                    <textarea
                      required
                      rows={5}
                      value={contactForm.message}
                      onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                      className="rounded-md border border-border-control px-3 py-2.5 text-sm font-normal"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-6 py-2.5 rounded-md bg-brand-green text-white text-sm font-semibold hover:bg-brand-green-hover disabled:opacity-60 disabled:cursor-not-allowed w-fit cursor-pointer"
                  >
                    {submitting ? 'Sending…' : 'Send Message'}
                  </button>
                </form>
              </div>
            ) : (
              <div role="tabpanel" id="panel-partnership" aria-labelledby="tab-partnership">
                <form noValidate onSubmit={handleInquiry} className="flex flex-col gap-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                      Organization
                      <input
                        required
                        autoComplete="organization"
                        value={inquiryForm.organization}
                        onChange={(e) => setInquiryForm({ ...inquiryForm, organization: e.target.value })}
                        className="rounded-md border border-border-control px-3 py-2.5 text-sm font-normal"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                      Contact Person
                      <input
                        required
                        autoComplete="name"
                        value={inquiryForm.contactPerson}
                        onChange={(e) => setInquiryForm({ ...inquiryForm, contactPerson: e.target.value })}
                        className="rounded-md border border-border-control px-3 py-2.5 text-sm font-normal"
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                      Email
                      <input
                        required
                        type="email"
                        autoComplete="email"
                        value={inquiryForm.email}
                        onChange={(e) => setInquiryForm({ ...inquiryForm, email: e.target.value })}
                        className="rounded-md border border-border-control px-3 py-2.5 text-sm font-normal"
                      />
                    </label>
                    <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                      Inquiry Type
                      <select
                        value={inquiryForm.inquiryType}
                        onChange={(e) =>
                          setInquiryForm({
                            ...inquiryForm,
                            inquiryType: e.target.value as typeof inquiryForm.inquiryType,
                          })
                        }
                        className="rounded-md border border-border-control px-3 py-2.5 text-sm font-normal bg-surface"
                      >
                        <option>Academic Partnership</option>
                        <option>Policy Collaboration</option>
                        <option>Community Dialogue</option>
                        <option>Research Grant</option>
                        <option>Media & Press</option>
                      </select>
                    </label>
                  </div>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                    Proposal Details
                    <textarea
                      required
                      rows={5}
                      value={inquiryForm.message}
                      onChange={(e) => setInquiryForm({ ...inquiryForm, message: e.target.value })}
                      className="rounded-md border border-border-control px-3 py-2.5 text-sm font-normal"
                    />
                  </label>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-6 py-2.5 rounded-md bg-brand-green text-white text-sm font-semibold hover:bg-brand-green-hover disabled:opacity-60 disabled:cursor-not-allowed w-fit cursor-pointer"
                  >
                    {submitting ? 'Submitting…' : 'Submit Partnership Inquiry'}
                  </button>
                </form>
              </div>
            )}
          </div>

          <aside className="lg:col-span-5 bg-surface border border-border-hairline rounded-md p-6 sm:p-8 flex flex-col gap-5">
            <h2 className="font-headline text-2xl font-semibold text-ink">Official Details</h2>
            <dl className="flex flex-col gap-4 text-sm">
              <div className="flex items-start gap-3">
                <MapPin className="w-5 h-5 text-brand-green shrink-0 mt-0.5" />
                <div>
                  <dt className="text-xs text-ink-muted">Location</dt>
                  <dd className="font-medium text-ink">{s.location}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Mail className="w-5 h-5 text-brand-green shrink-0 mt-0.5" />
                <div>
                  <dt className="text-xs text-ink-muted">Email</dt>
                  <dd className="font-medium text-ink">{s.email}</dd>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="w-5 h-5 text-brand-green shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <dt className="text-xs text-ink-muted">Telephone</dt>
                  <dd className="font-mono tabular-nums text-ink">{s.phone}</dd>
                </div>
              </div>
              {s.socialLinks.facebook && isSafeUrl(s.socialLinks.facebook) && (
                <div className="flex items-start gap-3">
                  <ExternalLink className="w-5 h-5 text-brand-green shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <dt className="text-xs text-ink-muted">Official Facebook Page</dt>
                    <dd>
                      <a
                        href={s.socialLinks.facebook}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="font-medium text-brand-green hover:text-brand-green-hover hover:underline"
                      >
                        Xaladhalay 4 Peace Studies
                      </a>
                    </dd>
                  </div>
                </div>
              )}
            </dl>
          </aside>
        </div>
      </section>
    </div>
  );
}

/* -------------------- LEGAL -------------------- */
export function LegalPage({ kind }: { kind: 'privacy' | 'terms' }) {
  const { db } = usePlatform();
  const s = db.siteSettings;
  const isPrivacy = kind === 'privacy';
  return (
    <div className="flex flex-col">
      <PageHero
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: isPrivacy ? 'Privacy Policy' : 'Terms of Use' },
        ]}
        title={isPrivacy ? 'Privacy Policy' : 'Terms of Use'}
        description="Institutional data stewardship and public archive usage terms."
      />
      <section className="py-12 px-4 sm:px-6 bg-bg-page">
        <div className="max-w-3xl mx-auto bg-surface border border-border-hairline rounded-md p-6 sm:p-8 flex flex-col gap-6 text-sm text-ink-muted leading-relaxed">
          {isPrivacy ? (
            <>
              <section className="flex flex-col gap-2">
                <h2 className="font-headline text-lg font-semibold text-ink">1. Information We Collect</h2>
                <p>
                  {s.institutionName} collects only the information you voluntarily submit through the public contact or partnership inquiry forms (such as your name, organization, email address, subject, and message). Public browsing of research records and publications does not require an account.
                </p>
              </section>
              <section className="flex flex-col gap-2">
                <h2 className="font-headline text-lg font-semibold text-ink">2. How Information Is Used</h2>
                <p>
                  Submitted inquiries are used strictly for institutional correspondence, academic collaboration, and partnership review. We do not sell, rent, or trade visitor information with third parties.
                </p>
              </section>
              <section className="flex flex-col gap-2">
                <h2 className="font-headline text-lg font-semibold text-ink">3. Storage and Security</h2>
                <p>
                  Form submissions and institutional records are stored in the platform&apos;s centralized server-side database rather than browser local storage. Administrative access to submitted correspondence is restricted by server-enforced authentication, role-based access control (RBAC), rate limiting, and audit logging.
                </p>
              </section>
              <section className="flex flex-col gap-2">
                <h2 className="font-headline text-lg font-semibold text-ink">4. Your Rights and Contact</h2>
                <p>
                  You may request access to, correction of, or removal of correspondence you have submitted by emailing{' '}
                  <a href={`mailto:${s.email}`} className="font-medium text-brand-green hover:underline">
                    {s.email}
                  </a>{' '}
                  or using the{' '}
                  <Link to="/contact" className="font-medium text-brand-green hover:underline">
                    Contact page
                  </Link>
                  .
                </p>
              </section>
            </>
          ) : (
            <>
              <section className="flex flex-col gap-2">
                <h2 className="font-headline text-lg font-semibold text-ink">1. Use of Published Materials</h2>
                <p>
                  Published research records, policy briefs, and educational resources may be cited and shared for academic, civic, and non-commercial purposes with clear attribution to {s.institutionName}.
                </p>
              </section>
              <section className="flex flex-col gap-2">
                <h2 className="font-headline text-lg font-semibold text-ink">2. Ongoing Research and Accuracy</h2>
                <p>
                  Ongoing research entries describe active institutional inquiries and remain subject to peer review and revision prior to final publication. Materials are provided for informational and educational reference.
                </p>
              </section>
              <section className="flex flex-col gap-2">
                <h2 className="font-headline text-lg font-semibold text-ink">3. Acceptable Use</h2>
                <p>
                  Visitors agree not to misuse public forms, attempt unauthorized access to the administrative portal, or misrepresent institutional authorship. Unauthorized access attempts are strictly prohibited.
                </p>
              </section>
              <section className="flex flex-col gap-2">
                <h2 className="font-headline text-lg font-semibold text-ink">4. Institutional Inquiries</h2>
                <p>
                  For permission to reproduce full reports or inquire about institutional collaborations, please contact{' '}
                  <a href={`mailto:${s.email}`} className="font-medium text-brand-green hover:underline">
                    {s.email}
                  </a>{' '}
                  or submit a request via the{' '}
                  <Link to="/contact?mode=partnership" className="font-medium text-brand-green hover:underline">
                    Partnership Inquiry form
                  </Link>
                  .
                </p>
              </section>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
