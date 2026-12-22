import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Search, Download, Copy, Check, ArrowLeft } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import type { Publication, PublicationCategorySlug } from '../../types/platform';
import { formatDateShort, isSafeUrl } from '../../utils/security';
import { PageHero } from './AboutPages';

function downloadPublicationBrief(pub: Publication) {
  if (pub.pdfUrl && isSafeUrl(pub.pdfUrl)) {
    const link = document.createElement('a');
    link.href = pub.pdfUrl;
    link.rel = 'noopener noreferrer';
    link.download = pub.pdfFileName || `${pub.slug}.pdf`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    return;
  }
  const text = [
    'XALADHALAY INSTITUTE OF PEACE STUDIES AND RECONCILIATION',
    'Mogadishu, Somalia | info@xaladhalay.so | 61 3454488',
    '----------------------------------------------------------------',
    pub.title,
    `Category: ${pub.categoryName} | Author: ${pub.author} | Date: ${pub.publicationDate}`,
    '',
    'ABSTRACT',
    pub.abstract,
    '',
    'Note: Full formatted PDF file will be linked once uploaded by the Editorial Desk.',
  ].join('\n');
  const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = pub.pdfFileName || `${pub.slug}-summary.txt`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

const PAGE_SIZE = 9;

export function PublicationsListPage({
  presetCategory,
}: {
  presetCategory?: PublicationCategorySlug;
}) {
  const { db } = usePlatform();
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<string>(presetCategory ?? 'all');
  const [year, setYear] = useState('all');
  const [page, setPage] = useState(1);

  useEffect(() => {
    setCategory(presetCategory ?? 'all');
    setPage(1);
  }, [presetCategory]);

  useEffect(() => {
    setPage(1);
  }, [query, category, year]);

  const published = useMemo(
    () => db.publications.filter((p) => p.status === 'published'),
    [db.publications]
  );

  const years = useMemo(
    () => Array.from(new Set(published.map((p) => p.year))).sort((a, b) => Number(b) - Number(a)),
    [published]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return published.filter((pub) => {
      const mQ =
        !q ||
        pub.title.toLowerCase().includes(q) ||
        pub.abstract.toLowerCase().includes(q) ||
        pub.author.toLowerCase().includes(q);
      const mCat = category === 'all' || pub.categorySlug === category;
      const mYr = year === 'all' || pub.year === year;
      return mQ && mCat && mYr;
    });
  }, [published, query, category, year]);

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
          { label: 'Publications', to: '/publications' },
          ...(presetCategory
            ? [
                {
                  label:
                    db.publicationCategories.find((c) => c.slug === presetCategory)?.name ??
                    presetCategory,
                },
              ]
            : []),
        ]}
        title="Publications Library"
        description="Research papers, policy briefs, institutional reports, academic articles, and educational resources from Xaladhalay Institute."
      />

      <section className="py-6 px-4 sm:px-6 bg-surface-muted border-b border-border-hairline">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
          <div className="md:col-span-6">
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
              Search publications
              <div className="relative flex items-center">
                <Search className="w-4 h-4 text-ink-subtle absolute left-3 pointer-events-none" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search title, abstract, or author..."
                  className="w-full rounded-md border border-border-hairline bg-surface pl-10 pr-3 py-2 text-sm font-normal focus:border-brand-green"
                />
              </div>
            </label>
          </div>
          <div className="md:col-span-3">
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
              Category
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-md border border-border-hairline bg-surface px-3 py-2 text-sm font-normal"
              >
                <option value="all">All Categories</option>
                {db.publicationCategories.map((c) => (
                  <option key={c.id} value={c.slug}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
          <div className="md:col-span-3">
            <label className="flex flex-col gap-1.5 text-xs font-semibold text-ink">
              Year
              <select
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full rounded-md border border-border-hairline bg-surface px-3 py-2 text-sm font-normal"
              >
                <option value="all">All Years</option>
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </section>

      <section className="py-12 px-4 sm:px-6 bg-bg-page">
        <div className="max-w-7xl mx-auto flex flex-col gap-6">
          <p className="text-sm text-ink-muted tabular-nums">
            Showing {filtered.length} publication{filtered.length === 1 ? '' : 's'}
          </p>

          {filtered.length === 0 ? (
            <div className="bg-surface border border-border-hairline rounded-md p-10 text-center">
              <p className="font-semibold text-ink">No matching publications found</p>
              <p className="text-sm text-ink-muted mt-1">Adjust your search or filter selections.</p>
            </div>
          ) : (
            <>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
              {paginated.map((pub) => (
                <article
                  key={pub.id}
                  className="bg-surface border border-border-hairline rounded-md p-6 flex flex-col justify-between gap-5 hover:border-brand-green transition-colors"
                >
                  <div className="flex flex-col gap-2.5">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-brand-green">{pub.categoryName}</span>
                      <span className="font-mono text-ink-muted tabular-nums">{pub.year}</span>
                    </div>
                    <h2 className="font-title text-lg font-semibold text-ink leading-snug">
                      {pub.title}
                    </h2>
                    <p className="text-xs text-ink-muted">
                      {pub.author}
                      {pub.pages ? ` · ${pub.pages} pages` : ''}
                    </p>
                    <p className="text-sm text-ink-muted leading-relaxed">{pub.abstract}</p>
                  </div>

                  <div className="pt-4 border-t border-border-hairline flex items-center justify-between gap-2 text-xs">
                    <Link
                      to={`/publications/${pub.slug}`}
                      className="font-semibold text-ink hover:text-brand-green"
                    >
                      View Record →
                    </Link>
                    {pub.pdfUrl || pub.pdfFileName ? (
                      <button
                        type="button"
                        onClick={() => downloadPublicationBrief(pub)}
                        className="inline-flex items-center gap-1 font-semibold text-brand-green hover:underline cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" aria-hidden="true" />
                        Download
                      </button>
                    ) : (
                      <span className="font-mono text-ink-subtle">PDF Pending</span>
                    )}
                  </div>
                </article>
              ))}
            </div>
            {totalPages > 1 && (
              <nav aria-label="Publications pagination" className="flex items-center justify-center gap-2 pt-2">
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

export function PublicationDetailPage() {
  const { slug } = useParams<{ slug: string }>();
  const { db } = usePlatform();
  const [copied, setCopied] = useState(false);

  const pub = db.publications.find((p) => p.slug === slug && p.status === 'published');
  if (!pub) {
    return (
      <div className="py-20 px-6 text-center max-w-xl mx-auto">
        <h1 className="font-headline text-3xl font-semibold text-ink mb-3">
          Publication Not Found
        </h1>
        <Link to="/publications" className="text-sm font-semibold text-brand-green hover:underline">
          ← Back to Publications Library
        </Link>
      </div>
    );
  }

  const citation = `${pub.author} (${pub.year}). ${pub.title}. Xaladhalay Institute of Peace Studies and Reconciliation.`;

  return (
    <div className="flex flex-col">
      <PageHero
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Publications', to: '/publications' },
          { label: pub.categoryName },
        ]}
        title={pub.title}
        description={`${pub.author} · ${formatDateShort(pub.publicationDate)}`}
      />

      <section className="py-12 px-4 sm:px-6 bg-bg-page">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-8 flex flex-col gap-6">
            <div className="bg-surface border border-border-hairline rounded-md p-6 sm:p-8 flex flex-col gap-5">
              <h2 className="font-headline text-2xl font-semibold text-ink">Abstract</h2>
              <p className="text-base text-ink-muted leading-relaxed">{pub.abstract}</p>
              <div className="pt-4 border-t border-border-hairline flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => downloadPublicationBrief(pub)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-brand-green text-white text-sm font-semibold hover:bg-brand-green-secondary cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  {pub.pdfUrl ? 'Download PDF' : 'Download Summary Sheet'}
                </button>
              </div>
            </div>
            <Link to="/publications" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-green hover:underline w-fit">
              <ArrowLeft className="w-4 h-4" /> Back to Publications Library
            </Link>
          </div>

          <aside className="lg:col-span-4 flex flex-col gap-5">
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
