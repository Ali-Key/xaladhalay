import { Link, useParams } from 'react-router-dom';
import { CheckCircle2 } from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import { PageHero } from './AboutPages';
import { EmptyState } from '../../components/ui/InstitutionalUI';

export function OurWorkPage() {
  const { slug } = useParams<{ slug?: string }>();
  const { db, loadingContent, contentError, refreshContent } = usePlatform();

  if (slug) {
    if (loadingContent && db.workAreas.length === 0) {
      return (
        <div className="py-20 px-6 text-center max-w-2xl mx-auto text-sm text-ink-muted">
          Loading focus area…
        </div>
      );
    }
    const area = db.workAreas.find((w) => w.slug === slug);
    if (!area) {
      return (
        <div className="py-20 px-6 text-center max-w-2xl mx-auto">
          <h1 className="font-headline text-3xl font-semibold text-ink mb-3">
            Focus Area Not Found
          </h1>
          <Link to="/our-work" className="text-sm font-semibold text-brand-green hover:underline">
            Return to Our Work
          </Link>
        </div>
      );
    }

    const relatedResearch = db.researchProjects.filter(
      (r) =>
        r.publishStatus === 'published' &&
        r.categoryName.toLowerCase().includes(area.relatedResearchCategory.replace('-', ' '))
    );

    return (
      <div className="flex flex-col">
        <PageHero
          breadcrumb={[
            { label: 'Home', to: '/' },
            { label: 'Our Work', to: '/our-work' },
            { label: area.title },
          ]}
          title={area.title}
          description={area.tagline}
        />
        <section className="py-14 px-4 sm:px-6 bg-bg-page">
          <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10">
            <div className="lg:col-span-8 flex flex-col gap-8">
              <p className="text-base sm:text-lg text-ink leading-relaxed">
                {area.overview}
              </p>
              <div className="bg-surface border border-border-hairline rounded-md p-6 flex flex-col gap-3">
                <h2 className="font-headline text-2xl font-semibold text-ink">
                  Core Priorities
                </h2>
                <ul className="flex flex-col gap-3 text-sm text-ink-muted">
                  {area.mandatePoints.map((pt) => (
                    <li key={pt} className="flex items-start gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-brand-green shrink-0 mt-0.5" />
                      <span>{pt}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {relatedResearch.length > 0 && (
                <div className="flex flex-col gap-4">
                  <h2 className="font-headline text-2xl font-semibold text-ink">
                    Related Research
                  </h2>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {relatedResearch.map((r) => (
                      <Link
                        key={r.id}
                        to={`/research/${r.slug}`}
                        className="bg-surface border border-border-hairline rounded-md p-5 hover:border-brand-green transition-colors flex flex-col gap-2"
                      >
                        <span className="text-xs font-semibold text-brand-green capitalize">
                          {r.projectStatus} · {r.region}
                        </span>
                        <h3 className="font-title text-base font-semibold text-ink">
                          {r.title}
                        </h3>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <aside className="lg:col-span-4 flex flex-col gap-4">
              <div className="bg-surface border border-border-hairline rounded-md p-6 flex flex-col gap-2">
                <h3 className="font-headline text-lg font-semibold text-ink mb-2">
                  All Focus Areas
                </h3>
                {db.workAreas.map((w) => (
                  <Link
                    key={w.slug}
                    to={`/our-work/${w.slug}`}
                    className={`px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                      w.slug === slug
                        ? 'bg-brand-green-tint text-brand-green font-semibold'
                        : 'text-ink-muted hover:bg-surface-muted hover:text-ink'
                    }`}
                  >
                    {w.title}
                  </Link>
                ))}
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
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'Our Work' },
        ]}
        title="Our Work"
        description="Six interconnected areas of focus advancing sustainable peacebuilding, historical understanding, and community resilience in Somalia."
      />
      <section className="py-14 px-4 sm:px-6 bg-bg-page">
        <div className="max-w-7xl mx-auto">
          {loadingContent && db.workAreas.length === 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-36 bg-surface border border-border-hairline rounded-md p-6 animate-pulse"
                  aria-hidden="true"
                />
              ))}
            </div>
          ) : db.workAreas.length === 0 && contentError ? (
            <EmptyState
              title="Unable to load focus areas"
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
          ) : db.workAreas.length === 0 ? (
            <EmptyState
              title="No focus areas published yet"
              description="Institutional mandate pillars will appear here once published."
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {db.workAreas.map((area) => (
                <Link
                  key={area.slug}
                  to={`/our-work/${area.slug}`}
                  className="group bg-surface border border-border-hairline rounded-md p-6 flex flex-col justify-between gap-4 hover:border-brand-green transition-colors"
                >
                  <div className="flex flex-col gap-2.5">
                    <h2 className="font-headline text-2xl font-semibold text-ink group-hover:text-brand-green transition-colors">
                      {area.title}
                    </h2>
                    <p className="text-sm text-ink-muted leading-relaxed">{area.tagline}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-green">
                    Learn more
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
