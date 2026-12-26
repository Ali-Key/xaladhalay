import { Link } from 'react-router-dom';
import {
  Calendar,
  BookOpen,
  Scale,
  Users,
  MessageSquare,
  GraduationCap,
  Handshake,
  Mail,
  MapPin,
  Phone,
} from 'lucide-react';
import { usePlatform } from '../../context/PlatformContext';
import { ASSETS } from '../../data/assets';
import { SafeImage } from '../../components/SafeImage';
import { formatDateShort } from '../../utils/security';

const AREA_ICON_MAP = {
  Handshake,
  Scale,
  Users,
  MessageSquare,
  GraduationCap,
  BookOpen,
};

export function HomePage() {
  const { db, loadingContent } = usePlatform();
  const s = db.siteSettings;

  const publishedResearch = db.researchProjects.filter(
    (r) => r.publishStatus === 'published'
  );
  const leadResearch =
    publishedResearch.find((r) => r.featured) ?? publishedResearch[0];
  const secondaryResearch = publishedResearch
    .filter((r) => r.id !== leadResearch?.id)
    .slice(0, 2);

  const publishedPubs = db.publications
    .filter((p) => p.status === 'published')
    .slice(0, 3);

  const publishedPrograms = db.programs
    .filter((p) => p.publishStatus === 'published')
    .slice(0, 2);

  const publishedNews = db.newsArticles
    .filter((n) => n.status === 'published')
    .slice(0, 2);

  const upcomingEvents = db.events
    .filter((e) => e.publishStatus === 'published' && e.eventStatus === 'upcoming')
    .slice(0, 2);

  return (
    <div className="flex flex-col">
      {/* 1. Hero Section */}
      <section className="bg-bg-page border-b border-border-hairline py-12 lg:py-16 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center gap-6">
            <p className="inline-flex items-center gap-2.5 text-xs font-semibold text-brand-green tracking-[0.04em]">
              <span className="inline-block w-7 h-[2px] bg-brand-green" aria-hidden="true" />
              {s.shortName} · {s.location}
            </p>
            <h1 className="font-display text-4xl lg:text-5xl font-bold text-ink leading-[1.12] tracking-[-0.02em] text-balance">
              Building Peace Through Research, Dialogue and Reconciliation.
            </h1>
            <p className="text-lg text-ink-muted leading-relaxed max-w-prose text-pretty">
              {s.institutionName} advances peacebuilding, research, dialogue and reconciliation through knowledge, education and community engagement.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <Link
                to="/our-work"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-brand-green text-white text-sm font-semibold hover:bg-brand-green-hover transition-colors whitespace-nowrap"
              >
                <span>Discover Our Work</span>
              </Link>
              <Link
                to="/research"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-md border border-brand-green text-brand-green text-sm font-semibold hover:bg-brand-green-tint transition-colors whitespace-nowrap"
              >
                Explore Research
              </Link>
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col">
            <figure className="h-full rounded-md overflow-hidden border border-border-hairline bg-surface-muted flex flex-col">
              <div className="flex-1 aspect-[4/3] lg:aspect-auto lg:min-h-[380px] overflow-hidden">
                <SafeImage
                  src={ASSETS.heroDialogue}
                  alt="Community dialogue and reconciliation roundtable session in Mogadishu"
                  eager
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="w-full h-full object-cover"
                  fallbackTitle="Community Dialogue Roundtable"
                />
              </div>
              <figcaption className="px-4 py-2.5 text-xs text-ink-muted border-t border-border-hairline bg-surface-subtle">
                Community dialogue and consensus-building roundtable in Mogadishu.
              </figcaption>
            </figure>
          </div>
        </div>
      </section>

      {/* 2. Institutional Introduction & 3. Mission and Vision */}
      <section className="py-16 lg:py-20 px-4 sm:px-6 bg-surface-muted border-b border-border-hairline">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-5 flex flex-col gap-3">
            <p className="text-xs font-semibold text-brand-green">
              Institutional Identity
            </p>
            <h2 className="font-headline text-3xl lg:text-4xl font-semibold text-ink">
              Who We Are
            </h2>
            <p className="text-base text-ink-subtle leading-relaxed text-pretty mt-1">
              Based in {s.location}, the institute draws its name from the historical <strong>Xaladhalay</strong> peace concept—grounding contemporary scholarship and policy dialogue in enduring Somali traditions of reconciliation and mutual understanding.
            </p>
            <Link
              to="/about/history"
              className="mt-2 inline-flex items-center gap-1.5 text-sm font-semibold text-brand-green hover:text-brand-green-hover hover:underline w-fit"
            >
              Read our origin story
            </Link>
          </div>

          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-6">
            <div className="bg-surface border border-border-hairline rounded-md p-6 flex flex-col gap-2.5">
              <p className="text-xs font-semibold text-brand-green">
                Mission
              </p>
              <h3 className="font-title text-lg font-semibold text-ink">
                Evidence-Informed Peacebuilding
              </h3>
              <p className="text-sm text-ink-muted leading-relaxed">
                To conduct rigorous historical and social research, facilitate inclusive community dialogue, and strengthen peace education curricula supporting durable social cohesion across Somalia.
              </p>
            </div>
            <div className="bg-surface border border-border-hairline rounded-md p-6 flex flex-col gap-2.5">
              <p className="text-xs font-semibold text-brand-green">
                Vision
              </p>
              <h3 className="font-title text-lg font-semibold text-ink">
                A Cohesive, Peaceful Society
              </h3>
              <p className="text-sm text-ink-muted leading-relaxed">
                A resilient society where historical memory informs reconciliation, local institutions inspire trust, and civic disputes are resolved through dignified, constructive dialogue.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 4. Areas of Focus */}
      <section className="py-16 lg:py-20 px-4 sm:px-6 bg-bg-page border-b border-border-hairline">
        <div className="max-w-7xl mx-auto flex flex-col gap-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl flex flex-col gap-2">
              <p className="text-xs font-semibold text-brand-green">
                Core Mandate
              </p>
              <h2 className="font-headline text-3xl lg:text-4xl font-semibold text-ink">
                Areas of Focus
              </h2>
              <p className="text-base text-ink-muted">
                Six interconnected pillars guiding our research, educational initiatives, and community engagement.
              </p>
            </div>
            <Link
              to="/our-work"
              className="text-sm font-semibold text-brand-green hover:text-brand-green-hover hover:underline whitespace-nowrap"
            >
              View all focus areas
            </Link>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {loadingContent && db.workAreas.length === 0
              ? Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="h-36 bg-surface-muted border border-border-hairline rounded-md p-6 animate-pulse"
                    aria-hidden="true"
                  />
                ))
              : db.workAreas.map((area) => {
                  const Icon =
                    (area.iconName &&
                      AREA_ICON_MAP[area.iconName as keyof typeof AREA_ICON_MAP]) ||
                    BookOpen;
                  return (
                    <Link
                      key={area.slug}
                      to={`/our-work/${area.slug}`}
                      className="group bg-surface-muted border border-border-hairline rounded-md p-6 flex flex-col justify-between gap-4 hover:border-brand-green hover:bg-surface transition-colors"
                    >
                      <div className="flex flex-col gap-3">
                        <div className="flex items-center">
                          <Icon className="w-6 h-6 text-brand-green" strokeWidth={1.75} aria-hidden="true" />
                        </div>
                        <h3 className="font-title text-lg font-semibold text-ink group-hover:text-brand-green transition-colors">
                          {area.title}
                        </h3>
                        <p className="text-sm text-ink-subtle leading-relaxed">
                          {area.tagline}
                        </p>
                      </div>
                    </Link>
                  );
                })}
          </div>
        </div>
      </section>

      {/* 5. Featured Research */}
      <section className="py-16 lg:py-20 px-4 sm:px-6 bg-surface-muted border-b border-border-hairline">
        <div className="max-w-7xl mx-auto flex flex-col gap-10">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="flex flex-col gap-2">
              <p className="text-xs font-semibold text-brand-green">
                Academic Inquiry
              </p>
              <h2 className="font-headline text-3xl lg:text-4xl font-semibold text-ink">
                Featured Research
              </h2>
            </div>
            <Link
              to="/research"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-green hover:text-brand-green-hover hover:underline"
            >
              View all research
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {leadResearch && (
              <article className="lg:col-span-7 bg-surface border border-border-hairline rounded-md overflow-hidden flex flex-col justify-between">
                <div className="h-64 overflow-hidden border-b border-border-hairline">
                  <SafeImage
                    src={leadResearch.imageUrl ?? ASSETS.researchArchive}
                    alt={leadResearch.imageAlt ?? leadResearch.title}
                    sizes="(max-width: 1024px) 100vw, 58vw"
                    className="w-full h-full object-cover"
                    fallbackTitle={leadResearch.title}
                  />
                </div>
                <div className="p-6 flex flex-col gap-4 flex-1 justify-between">
                  <div className="flex flex-col gap-2.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={
                          leadResearch.projectStatus === 'ongoing'
                            ? 'text-status-info font-semibold'
                            : 'text-brand-green font-semibold'
                        }
                      >
                        {leadResearch.projectStatus === 'ongoing'
                          ? 'Ongoing Research'
                          : 'Completed Study'}
                      </span>
                      <span aria-hidden="true" className="text-ink-subtle">·</span>
                      <span className="text-ink-muted">{leadResearch.categoryName}</span>
                      <span aria-hidden="true" className="text-ink-subtle">·</span>
                      <span className="text-ink-muted">{leadResearch.region}</span>
                    </div>
                    <h3 className="font-headline text-2xl font-semibold text-ink leading-snug">
                      {leadResearch.title}
                    </h3>
                    <p className="text-sm sm:text-base text-ink-muted leading-relaxed">
                      {leadResearch.description}
                    </p>
                  </div>
                  <div className="pt-4 border-t border-border-hairline flex items-center justify-between gap-4">
                    <span className="font-mono text-xs text-ink-muted">
                      {leadResearch.phaseLabel}
                    </span>
                    <Link
                      to={`/research/${leadResearch.slug}`}
                      className="text-sm font-semibold text-brand-green hover:text-brand-green-hover hover:underline whitespace-nowrap"
                    >
                      Inspect Topic
                    </Link>
                  </div>
                </div>
              </article>
            )}

            <div className="lg:col-span-5 flex flex-col gap-6">
              {secondaryResearch.map((item) => (
                <article
                  key={item.id}
                  className="flex-1 bg-surface border border-border-hairline rounded-md p-6 flex flex-col justify-between gap-4"
                >
                  <div className="flex flex-col gap-2">
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-brand-green">
                        {item.categoryName}
                      </span>
                      <span aria-hidden="true" className="text-ink-subtle">·</span>
                      <span className="text-ink-muted capitalize">{item.projectStatus}</span>
                    </div>
                    <h3 className="font-title text-lg font-semibold text-ink leading-snug">
                      {item.title}
                    </h3>
                    <p className="text-sm text-ink-muted leading-relaxed">{item.summary}</p>
                  </div>
                  <div className="pt-3 border-t border-border-hairline flex items-center justify-between text-xs">
                    <span className="text-ink-muted">{item.region}</span>
                    <Link
                      to={`/research/${item.slug}`}
                      className="font-semibold text-brand-green hover:text-brand-green-hover hover:underline"
                    >
                      Read brief
                    </Link>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 6. Institutional Approach Band */}
      <section className="py-16 px-4 sm:px-6 bg-bg-page border-b border-border-hairline">
        <div className="max-w-7xl mx-auto flex flex-col gap-10">
          <div className="max-w-2xl flex flex-col gap-2">
            <p className="text-xs font-semibold text-brand-green">
              Methodology
            </p>
            <h2 className="font-headline text-3xl lg:text-4xl font-semibold text-ink">
              Our Institutional Approach
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              ['Research-Based Understanding', 'Grounding peace interventions in rigorous historical inquiry and empirical evidence.'],
              ['Inclusive Dialogue', 'Creating safe, structured spaces where diverse stakeholders are heard with dignity.'],
              ['Community Engagement', 'Working alongside elders, women, youth, and educators from the ground up.'],
              ['Sustainable Reconciliation', 'Building durable social trust that outlives short-term mediation efforts.'],
            ].map(([title, body]) => (
              <div
                key={title}
                className="border-t-2 border-brand-green pt-5 flex flex-col gap-2"
              >
                <h3 className="font-title text-lg font-semibold text-ink">{title}</h3>
                <p className="text-sm text-ink-muted leading-relaxed">{body}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7. Publications & Programs */}
      <section className="py-16 lg:py-20 px-4 sm:px-6 bg-surface-muted border-b border-border-hairline">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-6 flex flex-col gap-5">
            <div className="flex items-end justify-between border-b border-border-hairline pb-4">
              <div>
                <p className="text-xs font-semibold text-brand-green mb-1">
                  Library
                </p>
                <h2 className="font-headline text-2xl lg:text-3xl font-semibold text-ink">
                  Latest Publications
                </h2>
              </div>
              <Link to="/publications" className="text-sm font-semibold text-brand-green hover:text-brand-green-hover hover:underline">
                Browse Library
              </Link>
            </div>
            <div className="divide-y divide-border-hairline border-b border-border-hairline">
              {publishedPubs.map((pub) => (
                <Link
                  key={pub.id}
                  to={`/publications/${pub.slug}`}
                  className="group py-5 first:pt-2 flex flex-col gap-1.5 transition-colors"
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-brand-green">{pub.categoryName}</span>
                    <span className="font-mono text-ink-muted tabular-nums">{pub.year}</span>
                  </div>
                  <h3 className="font-title text-lg font-semibold text-ink group-hover:text-brand-green transition-colors leading-snug">
                    {pub.title}
                  </h3>
                  <p className="text-sm text-ink-muted line-clamp-2">{pub.abstract}</p>
                </Link>
              ))}
            </div>
          </div>

          <div className="lg:col-span-6 flex flex-col gap-5">
            <div className="flex items-end justify-between border-b border-border-hairline pb-4">
              <div>
                <p className="text-xs font-semibold text-brand-green mb-1">
                  Initiatives
                </p>
                <h2 className="font-headline text-2xl lg:text-3xl font-semibold text-ink">
                  Programs & Activities
                </h2>
              </div>
              <Link to="/programs" className="text-sm font-semibold text-brand-green hover:text-brand-green-hover hover:underline">
                All Programs
              </Link>
            </div>
            <div className="grid grid-cols-1 gap-4">
              {publishedPrograms.slice(0, 2).map((prog) => (
                <Link
                  key={prog.id}
                  to={`/programs/${prog.slug}`}
                  className="group bg-surface border border-border-hairline rounded-md overflow-hidden hover:border-brand-green transition-colors flex flex-col sm:flex-row"
                >
                  <div className="sm:w-44 h-44 sm:h-auto shrink-0 overflow-hidden border-b sm:border-b-0 sm:border-r border-border-hairline">
                    <SafeImage
                      src={prog.imageUrl ?? ASSETS.peaceWorkshop}
                      alt={prog.imageAlt ?? prog.title}
                      sizes="(max-width: 640px) 100vw, 180px"
                      className="w-full h-full object-cover"
                      fallbackTitle={prog.title}
                    />
                  </div>
                  <div className="p-5 flex flex-col justify-center gap-1.5 min-w-0">
                    <span className="text-xs font-semibold text-brand-green capitalize">
                      {prog.programStatus} Program
                    </span>
                    <h3 className="font-title text-lg font-semibold text-ink group-hover:text-brand-green transition-colors leading-snug">
                      {prog.title}
                    </h3>
                    <p className="text-sm text-ink-muted leading-relaxed line-clamp-2">
                      {prog.summary}
                    </p>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 8. Latest News & 9. Upcoming Events */}
      <section className="py-16 lg:py-20 px-4 sm:px-6 bg-bg-page border-b border-border-hairline">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 flex flex-col gap-4">
            <div className="flex items-end justify-between border-b border-border-hairline pb-3">
              <h2 className="font-headline text-2xl lg:text-3xl font-semibold text-ink">
                Latest News & Insights
              </h2>
              <Link to="/news" className="text-sm font-semibold text-brand-green hover:text-brand-green-hover hover:underline">
                View all
              </Link>
            </div>
            <div className="divide-y divide-border-hairline border-b border-border-hairline">
              {publishedNews.map((article) => (
                <Link
                  key={article.id}
                  to={`/news/${article.slug}`}
                  className="group py-5 first:pt-2 flex flex-col gap-1.5"
                >
                  <div className="text-xs text-ink-subtle flex items-center gap-2">
                    <span className="font-semibold text-brand-green">{article.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{formatDateShort(article.publicationDate)}</span>
                  </div>
                  <h3 className="font-title text-xl font-semibold text-ink group-hover:text-brand-green transition-colors">
                    {article.title}
                  </h3>
                  <p className="text-sm text-ink-subtle leading-relaxed">{article.summary}</p>
                </Link>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 flex flex-col gap-4">
            <div className="flex items-end justify-between border-b border-border-hairline pb-3">
              <h2 className="font-headline text-2xl lg:text-3xl font-semibold text-ink">
                Upcoming Events
              </h2>
              <Link to="/events" className="text-sm font-semibold text-brand-green hover:text-brand-green-hover hover:underline">
                View all
              </Link>
            </div>
            <div className="divide-y divide-border-hairline border-b border-border-hairline">
              {upcomingEvents.map((ev) => (
                <Link
                  key={ev.id}
                  to={`/events/${ev.slug}`}
                  className="group py-5 first:pt-2 flex flex-col gap-1.5"
                >
                  <div className="flex items-center gap-2 text-xs font-semibold text-brand-green">
                    <Calendar className="w-4 h-4 shrink-0" />
                    <span className="tabular-nums">{formatDateShort(ev.date)}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-normal text-ink-subtle truncate">{ev.venue}</span>
                  </div>
                  <h3 className="font-title text-lg font-semibold text-ink group-hover:text-brand-green transition-colors">{ev.title}</h3>
                  <p className="text-sm text-ink-subtle line-clamp-2">{ev.description}</p>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 10. Partnership CTA & 11. Contact */}
      <section className="py-16 lg:py-20 px-4 sm:px-6 bg-surface-muted">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 bg-brand-green-tint border border-brand-green/30 rounded-md p-8 lg:p-10 flex flex-col justify-center gap-4">
            <p className="text-xs font-semibold text-brand-green">
              Institutional Collaboration
            </p>
            <h2 className="font-headline text-3xl lg:text-4xl font-semibold text-ink text-balance">
              Working Together for a Peaceful Future.
            </h2>
            <p className="text-base text-ink-subtle max-w-prose leading-relaxed">
              We welcome academic partnerships, policy collaborations, and community dialogue initiatives with organizations committed to peacebuilding and reconciliation.
            </p>
            <div className="pt-2">
              <Link
                to="/contact?mode=partnership"
                className="inline-flex items-center gap-2 px-6 py-3 rounded-md bg-brand-green text-white text-sm font-semibold hover:bg-brand-green-hover transition-colors"
              >
                Submit Partnership Inquiry
              </Link>
            </div>
          </div>

          <div className="lg:col-span-5 bg-surface border border-border-hairline rounded-md p-8 lg:p-10 flex flex-col gap-4">
            <h2 className="font-headline text-2xl font-semibold text-ink">
              Official Contact
            </h2>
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
                <Phone className="w-5 h-5 text-brand-green shrink-0 mt-0.5" />
                <div>
                  <dt className="text-xs text-ink-muted">Telephone</dt>
                  <dd className="font-mono tabular-nums text-ink">{s.phone}</dd>
                </div>
              </div>
            </dl>
          </div>
        </div>
      </section>
    </div>
  );
}
