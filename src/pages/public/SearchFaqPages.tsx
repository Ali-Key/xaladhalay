import { useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ArrowRight, ChevronDown, Search } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import { WORK_AREAS } from '../../data/initialDatabase';
import { formatDateShort } from '../../utils/security';
import { PageHero } from './AboutPages';
import { EmptyState } from '../../components/ui/InstitutionalUI';

type SearchScope =
  | 'all'
  | 'research'
  | 'publications'
  | 'programs'
  | 'news'
  | 'events'
  | 'focus-areas'
  | 'team';

interface SearchResult {
  id: string;
  scope: Exclude<SearchScope, 'all'>;
  typeLabel: string;
  title: string;
  summary: string;
  meta: string;
  to: string;
}

const SCOPE_OPTIONS: Array<{ value: SearchScope; label: string }> = [
  { value: 'all', label: 'All Results' },
  { value: 'research', label: 'Research' },
  { value: 'publications', label: 'Publications' },
  { value: 'programs', label: 'Programs' },
  { value: 'news', label: 'News & Insights' },
  { value: 'events', label: 'Events' },
  { value: 'focus-areas', label: 'Focus Areas' },
  { value: 'team', label: 'Team' },
];

export function GlobalSearchPage() {
  const { db } = usePlatform();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQ = searchParams.get('q') ?? '';
  const [query, setQuery] = useState(initialQ);
  const [scope, setScope] = useState<SearchScope>('all');

  const allEntries = useMemo<SearchResult[]>(() => {
    const items: SearchResult[] = [];

    for (const r of db.researchProjects) {
      if (r.publishStatus !== 'published') continue;
      items.push({
        id: `res-${r.id}`,
        scope: 'research',
        typeLabel: 'Research Project',
        title: r.title,
        summary: r.summary,
        meta: `${r.categoryName} · ${r.region} · ${r.projectStatus}`,
        to: `/research/${r.slug}`,
      });
    }

    for (const p of db.publications) {
      if (p.status !== 'published') continue;
      items.push({
        id: `pub-${p.id}`,
        scope: 'publications',
        typeLabel: 'Publication',
        title: p.title,
        summary: p.abstract,
        meta: `${p.categoryName} · ${p.author} · ${p.year}`,
        to: `/publications/${p.slug}`,
      });
    }

    for (const prog of db.programs) {
      if (prog.publishStatus !== 'published') continue;
      items.push({
        id: `prog-${prog.id}`,
        scope: 'programs',
        typeLabel: 'Program',
        title: prog.title,
        summary: prog.summary,
        meta: `${prog.programStatus} program`,
        to: `/programs/${prog.slug}`,
      });
    }

    for (const n of db.newsArticles) {
      if (n.status !== 'published') continue;
      items.push({
        id: `news-${n.id}`,
        scope: 'news',
        typeLabel: 'News & Insight',
        title: n.title,
        summary: n.summary,
        meta: `${n.category} · ${formatDateShort(n.publicationDate)}`,
        to: `/news/${n.slug}`,
      });
    }

    for (const ev of db.events) {
      if (ev.publishStatus !== 'published') continue;
      items.push({
        id: `evt-${ev.id}`,
        scope: 'events',
        typeLabel: 'Event',
        title: ev.title,
        summary: ev.description,
        meta: `${formatDateShort(ev.date)} · ${ev.venue}`,
        to: `/events/${ev.slug}`,
      });
    }

    for (const area of WORK_AREAS) {
      items.push({
        id: `area-${area.slug}`,
        scope: 'focus-areas',
        typeLabel: 'Focus Area',
        title: area.title,
        summary: area.tagline,
        meta: 'Core Mandate',
        to: `/our-work/${area.slug}`,
      });
    }

    for (const member of db.teamMembers) {
      if (member.status !== 'published') continue;
      items.push({
        id: `team-${member.id}`,
        scope: 'team',
        typeLabel: 'Team / Unit',
        title: member.name,
        summary: member.biography,
        meta: `${member.position} · ${member.unit}`,
        to: `/team/${member.slug}`,
      });
    }

    return items;
  }, [db]);

  const trimmed = query.trim().toLowerCase();

  const matches = useMemo(() => {
    return allEntries.filter((entry) => {
      if (scope !== 'all' && entry.scope !== scope) return false;
      if (!trimmed) return true;
      return (
        entry.title.toLowerCase().includes(trimmed) ||
        entry.summary.toLowerCase().includes(trimmed) ||
        entry.meta.toLowerCase().includes(trimmed) ||
        entry.typeLabel.toLowerCase().includes(trimmed)
      );
    });
  }, [allEntries, scope, trimmed]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      setSearchParams({ q: query.trim() }, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  };

  return (
    <div className="flex flex-col">
      <PageHero
        breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Search' }]}
        title="Search the Institute"
        description="Find published research projects, publications, programs, news, events, focus areas, and institutional units."
      />

      <section className="py-6 px-4 sm:px-6 bg-surface border-b border-border-hairline">
        <form
          onSubmit={handleSubmit}
          role="search"
          className="max-w-7xl mx-auto flex flex-col gap-4"
        >
          <div className="flex flex-col sm:flex-row gap-3">
            <div className="relative flex-1 flex items-center">
              <Search
                className="w-4 h-4 text-ink-subtle absolute left-3.5 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  const val = e.target.value;
                  setQuery(val);
                  setSearchParams(val.trim() ? { q: val.trim() } : {}, { replace: true });
                }}
                placeholder="Search by keyword, topic, author, or region..."
                aria-label="Search institutional content"
                className="w-full h-11 rounded-md border border-border-control bg-surface pl-10 pr-4 text-sm text-ink placeholder:text-ink-subtle focus:border-brand-blue-dark"
              />
            </div>
            <button
              type="submit"
              className="h-11 px-6 rounded-md bg-brand-blue-dark text-white text-sm font-semibold hover:bg-brand-blue-hover transition-colors cursor-pointer shrink-0"
            >
              Search
            </button>
          </div>

          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter search results by section">
            {SCOPE_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={scope === opt.value}
                onClick={() => setScope(opt.value)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  scope === opt.value
                    ? 'bg-brand-blue-dark text-white'
                    : 'bg-surface border border-border-control text-ink-muted hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </form>
      </section>

      <section className="py-12 px-4 sm:px-6 bg-bg-page">
        <div className="max-w-7xl mx-auto flex flex-col gap-5">
          <p className="text-sm text-ink-muted tabular-nums" aria-live="polite">
            {matches.length} result{matches.length === 1 ? '' : 's'}
            {trimmed ? ` for "${query.trim()}"` : ' available across published records'}
          </p>

          {matches.length === 0 ? (
            <EmptyState
              title="No matching records found"
              description="Try a broader keyword or select a different section filter."
              action={
                <button
                  type="button"
                  onClick={() => {
                    setQuery('');
                    setScope('all');
                    setSearchParams({}, { replace: true });
                  }}
                  className="px-4 py-2 rounded-md border border-border-control bg-surface text-xs font-semibold text-ink hover:bg-surface-muted cursor-pointer"
                >
                  Clear search
                </button>
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {matches.map((item) => (
                <Link
                  key={item.id}
                  to={item.to}
                  className="bg-surface border border-border-hairline rounded-md p-5 sm:p-6 hover:border-brand-blue transition-colors flex flex-col gap-2"
                >
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    <span className="font-semibold text-brand-green">
                      {item.typeLabel}
                    </span>
                    <span aria-hidden="true" className="text-ink-subtle">·</span>
                    <span className="text-ink-muted">{item.meta}</span>
                  </div>
                  <h2 className="text-lg font-semibold text-ink leading-snug">
                    {item.title}
                  </h2>
                  <p className="text-sm text-ink-muted line-clamp-2 max-w-3xl">
                    {item.summary}
                  </p>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-brand-blue-dark mt-1">
                    Open record <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </Link>
              ))}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

export function FaqPage() {
  const { db } = usePlatform();
  const s = db.siteSettings;

  const faqs = [
    {
      q: 'What is Xaladhalay Institute of Peace Studies and Reconciliation?',
      a: `Based in ${s.location}, the institute is an educational research centre advancing peacebuilding, conflict resolution, inclusive dialogue, and reconciliation. Its name draws from the Somali xala-dhalay peace and reconciliation principle.`,
    },
    {
      q: 'How can I access published research papers and policy briefs?',
      a: 'All approved and published records are freely browsable in the Research Directory and Publications Library. When a full PDF file has been uploaded by the Editorial Desk, it can be downloaded directly from the publication record page.',
    },
    {
      q: 'How do organizations propose a partnership or collaboration?',
      a: 'Universities, policy bodies, and civil society organizations can submit a formal inquiry through the Contact page by selecting the Partnership Inquiry tab. Submissions are routed directly to the institute administration queue.',
    },
    {
      q: 'How are staff profiles and institutional records reviewed before publishing?',
      a: 'Draft content created by contributors enters an editorial review workflow. Only Editors and Super Administrators can approve and publish research findings, announcements, events, and team profiles to the public website.',
    },
    {
      q: 'Where can I find official contact details and updates?',
      a: `You can reach the institute via email at ${s.email}, by telephone on ${s.phone}, through the online contact form, or via the official Facebook page linked in the footer.`,
    },
  ];

  return (
    <div className="flex flex-col">
      <PageHero
        breadcrumb={[{ label: 'Home', to: '/' }, { label: 'FAQ' }]}
        title="Frequently Asked Questions"
        description="Straightforward answers regarding our mandate, research publications, editorial review process, and official contact channels."
      />

      <section className="py-12 lg:py-16 px-4 sm:px-6 bg-bg-page">
        <div className="max-w-3xl mx-auto flex flex-col gap-3">
          {faqs.map((item) => (
            <details
              key={item.q}
              className="group bg-surface border border-border-hairline rounded-md open:border-brand-blue transition-colors"
            >
              <summary className="list-none px-6 py-4 flex items-center justify-between gap-4 cursor-pointer text-sm sm:text-base font-semibold text-ink">
                <span>{item.q}</span>
                <ChevronDown
                  className="w-4 h-4 text-ink-subtle shrink-0 transition-transform group-open:rotate-180"
                  aria-hidden="true"
                />
              </summary>
              <div className="px-6 pb-5 pt-1 text-sm sm:text-base text-ink-muted leading-relaxed border-t border-border-hairline/70">
                {item.a}
              </div>
            </details>
          ))}

          <div className="mt-6 bg-surface border border-border-hairline rounded-md p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-ink">Have another question?</h2>
              <p className="text-sm text-ink-muted mt-0.5">
                Contact the institute directly or submit a partnership inquiry.
              </p>
            </div>
            <Link
              to="/contact"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-brand-blue-dark text-white text-sm font-semibold hover:bg-brand-blue-hover transition-colors whitespace-nowrap"
            >
              Contact Us <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
