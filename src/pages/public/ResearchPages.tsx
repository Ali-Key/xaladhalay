import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Search, Copy, Check, ArrowLeft, CheckCircle2 } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import { SafeImage } from '../../components/SafeImage';
import { PageHero } from './AboutPages';

const PAGE_SIZE = 9;

export function ResearchListPage({ presetStatus }: { presetStatus?: 'ongoing' | 'completed' }) {
  const { db } = usePlatform();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('all');
  const [status, setStatus] = useState(presetStatus ?? 'all');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setStatus(presetStatus ?? 'all');
    setPage(1);
  }, [presetStatus]);

  useEffect(() => {
    setPage(1);
  }, [query, category, status]);

  const published = useMemo(
    () => db.researchProjects.filter((r) => r.publishStatus === 'published'),
    [db.researchProjects]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return published.filter((item) => {
      const mQ =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.summary.toLowerCase().includes(q) ||
        item.region.toLowerCase().includes(q);
      const mCat = category === 'all' || item.categoryId === category;
      const mSt = status === 'all' || item.projectStatus === status;
      return mQ && mCat && mSt;
    });
  }, [published, query, category, status]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const paginated = useMemo(
    () => filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    [filtered, page]
  );

  return (
    <div className="flex flex-col">
      <PageHero
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Research', to: '/research' },
          ...(presetStatus ? [{ label: presetStatus === 'ongoing' ? 'Ongoing' : 'Completed' }] : []),
        ]}
        title={
          presetStatus === 'ongoing'
            ? 'Ongoing Research'
            : presetStatus === 'completed'
            ? 'Completed Research'
            : 'Research Directory'
        }
        description="Academic inquiries, archival fieldwork, and completed studies examining peacebuilding, historical memory, and reconciliation in Somalia."
      />

      <section className="py-6 px-4 sm:px-6 bg-surface-muted border-b border-border-hairline">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-5">
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
              Search research
              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-ink-subtle absolute left-3 pointer-events-none" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by title, region, or keyword..."
                  className="w-full rounded-md border border-border-hairline bg-surface pl-10 pr-3 py-2 text-sm font-normal focus:border-brand-green focus:ring-1 focus:ring-brand-green"
                />
              </div>
            </label>
          </div>
          <div className="md:col-span-4">
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
              Category
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-md border border-border-hairline bg-surface px-3 py-2 text-sm font-normal focus:border-brand-green"
              >
                <option value="all">All Categories</option>
                {db.researchCategories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="md:col-span-3">
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
              Project status
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className="w-full rounded-md border border-border-hairline bg-surface px-3 py-2 text-sm font-normal focus:border-brand-green"
              >
                <option value="all">All Statuses</option>
                <option value="ongoing">Ongoing</option>
                <option value="completed">Completed</option>
              </select>
            </label>
          </div>
        </div>
      </section>

      <section className="py-12 px-4 sm:px-6 bg-bg-page">
        <div className="max-w-7xl mx-auto flex flex-col gap-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-ink-muted tabular-nums">
              Showing {filtered.length} research record{filtered.length === 1 ? '' : 's'}
            </p>
            <div className="flex items-center gap-2 text-xs font-semibold">
              <Link
                to="/research"
                aria-current={!presetStatus ? 'page' : undefined}
                className={`px-3 py-1.5 rounded-md ${!presetStatus ? 'bg-brand-green text-white' : 'bg-surface border border-border-control text-ink-muted hover:text-ink'}`}
              >
                All
              </Link>
              <Link
                to="/research/ongoing"
                aria-current={presetStatus === 'ongoing' ? 'page' : undefined}
                className={`px-3 py-1.5 rounded-md ${presetStatus === 'ongoing' ? 'bg-brand-green text-white' : 'bg-surface border border-border-control text-ink-muted hover:text-ink'}`}
              >
                Ongoing
              </Link>
              <Link
                to="/research/completed"
                aria-current={presetStatus === 'completed' ? 'page' : undefined}
                className={`px-3 py-1.5 rounded-md ${presetStatus === 'completed' ? 'bg-brand-green text-white' : 'bg-surface border border-border-control text-ink-muted hover:text-ink'}`}
              >
                Completed
              </Link>
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="bg-surface border border-border-hairline rounded-md p-10 text-center">
              <p className="text-base font-semibold text-ink">No matching research records</p>
              <p className="text-sm text-ink-muted mt-1">Adjust your filters or search query.</p>
            </div>
          ) : (
            <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
              {paginated.map((item) => (
                <article
                  key={item.id}
                  className="bg-surface border border-border-hairline rounded-md overflow-hidden flex flex-col justify-between hover:border-brand-green transition-colors"
                >
                  <div>
                    {item.imageUrl && (
                      <div className="h-48 overflow-hidden border-b border-border-hairline">
                        <SafeImage
                          src={item.imageUrl}
                          alt={item.imageAlt ?? item.title}
                          className="w-full h-full object-cover"
                          fallbackTitle={item.title}
                        />
                      </div>
                    )}
                    <div className="p-6 flex flex-col gap-2.5">
                      <div className="flex items-center justify-between text-xs">
                        <span
                          className={
                            item.projectStatus === 'ongoing'
                              ? 'font-semibold text-brand-blue capitalize'
                              : 'font-semibold text-brand-green capitalize'
                          }
                        >
                          {item.projectStatus}
                        </span>
                        <span className="text-ink-muted">{item.categoryName}</span>
                      </div>
                      <h2 className="font-title text-lg font-semibold text-ink leading-snug">
                        {item.title}
                      </h2>
                      <p className="text-sm text-ink-muted leading-relaxed">{item.summary}</p>
                    </div>
                  </div>
                  <div className="px-6 py-3.5 border-t border-border-hairline bg-surface-subtle flex items-center justify-between text-xs">
                    <span className="font-mono text-ink-muted">
                      {item.region} · {item.startYear}
                    </span>
                    <Link
                      to={`/research/${item.slug}`}
                      className="font-semibold text-brand-green hover:underline"
                    >
                      View Details →
                    </Link>
                  </div>
                </article>
              ))}
            </div>
            {totalPages > 1 && (
              <nav aria-label="Research pagination" className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  disabled={page === 1}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="px-3.5 py-2 rounded-md border border-border-control bg-surface text-xs font-semibold text-ink disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <span className="text-xs font-mono text-ink-muted tabular-nums px-2">
                  Page {page} of {totalPages}
                </span>
                <button
                  type="button"
                  disabled={page === totalPages}
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  className="px-3.5 py-2 rounded-md border border-border-control bg-surface text-xs font-semibold text-ink disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </nav>
            )}
            </>
          )}
        </div>
      </section>
    </div>
  );
}

export function ResearchDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { db } = usePlatform();
  const [copied, setCopied] = useState(false);

  const project = db.researchProjects.find(
    (r) => r.slug === slug && r.publishStatus === 'published'
  );

  if (!project) {
    return (
      <div className="py-20 px-6 text-center max-w-xl mx-auto">
        <h1 className="font-headline text-3xl font-semibold text-ink mb-3">
          Research Record Not Found
        </h1>
        <Link to="/research" className="text-sm font-semibold text-brand-green hover:underline">
          ← Back to Research Directory
        </Link>
      </div>
    );
  }

  const citation = `Xaladhalay Institute (${project.startYear}). "${project.title}." ${project.leadUnit}, Mogadishu, Somalia.`;

  return (
    <div className="flex flex-col">
      <PageHero
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Research', to: '/research' },
          { label: project.categoryName },
        ]}
        title={project.title}
        description={project.summary}
      />

      <section className="py-12 px-4 sm:px-6 bg-bg-page">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-8 flex flex-col gap-6">
            {project.imageUrl && (
              <div className="rounded-md overflow-hidden border border-border-hairline bg-surface">
                <SafeImage
                  src={project.imageUrl}
                  alt={project.imageAlt ?? project.title}
                  className="w-full h-80 object-cover"
                  fallbackTitle={project.title}
                />
              </div>
            )}
            <div className="bg-surface border border-border-hairline rounded-md p-6 sm:p-8 flex flex-col gap-6">
              <div>
                <h2 className="font-headline text-2xl font-semibold text-ink mb-2">Overview</h2>
                <p className="text-base text-ink-muted leading-relaxed">{project.description}</p>
              </div>
              {project.objectives.length > 0 && (
                <div>
                  <h2 className="font-headline text-xl font-semibold text-ink mb-3">
                    Research Objectives
                  </h2>
                  <ul className="flex flex-col gap-2 text-sm text-ink-muted">
                    {project.objectives.map((obj) => (
                      <li key={obj} className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-brand-green shrink-0 mt-0.5" />
                        <span>{obj}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div>
                <h2 className="font-headline text-xl font-semibold text-ink mb-2">Methodology</h2>
                <p className="text-sm text-ink-muted leading-relaxed">{project.methodology}</p>
              </div>
            </div>
            <Link to="/research" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-green hover:underline w-fit">
              <ArrowLeft className="w-4 h-4" /> Back to Research Directory
            </Link>
          </div>

          <aside className="lg:col-span-4 flex flex-col gap-5">
            <div className="bg-surface border border-border-hairline rounded-md p-6 flex flex-col gap-3 text-sm">
              <h3 className="font-headline text-lg font-semibold text-ink border-b border-border-hairline pb-2">
                Record Metadata
              </h3>
              <dl className="flex flex-col gap-3">
                <div>
                  <dt className="text-xs text-ink-muted">Status</dt>
                  <dd className="font-semibold text-ink capitalize">{project.projectStatus}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">Phase</dt>
                  <dd className="text-ink">{project.phaseLabel}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">Region</dt>
                  <dd className="text-ink">{project.region}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">Lead Unit</dt>
                  <dd className="text-ink">{project.leadUnit}</dd>
                </div>
                <div>
                  <dt className="text-xs text-ink-muted">Initiated</dt>
                  <dd className="font-mono tabular-nums text-ink">{project.startYear}</dd>
                </div>
              </dl>
            </div>

            <div className="bg-surface border border-border-hairline rounded-md p-6 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-ink-muted">
                  Citation
                </h3>
                <button
                  type="button"
                  onClick={() => {
                    navigator.clipboard?.writeText(citation).catch(() => {});
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1800);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-brand-green hover:underline cursor-pointer"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  {copied ? 'Copied' : 'Copy'}
                </button>
              </div>
              <p className="font-mono text-xs text-ink-muted leading-relaxed">{citation}</p>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
