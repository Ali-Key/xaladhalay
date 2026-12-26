import { Link, useParams } from 'react-router-dom';
import { ASSETS } from '../../data/assets';
import { usePlatform } from '../../context/PlatformContext';
import { SafeImage } from '../../components/SafeImage';
import { Breadcrumbs, type BreadcrumbItem } from '../../components/ui/InstitutionalUI';

export function PageHero({
  breadcrumb,
  title,
  description,
}: {
  breadcrumb: BreadcrumbItem[];
  title: string;
  description: string;
}) {
  return (
    <section className="bg-surface-muted border-b border-border-hairline py-10 lg:py-12 px-4 sm:px-6">
      <div className="max-w-7xl mx-auto flex flex-col gap-3">
        <Breadcrumbs items={breadcrumb} />
        <div className="flex items-center gap-1" aria-hidden="true">
          <span className="inline-block w-7 h-[2px] bg-brand-green" />
          <span className="inline-block w-4 h-[2px] bg-brand-green" />
        </div>
        <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-ink leading-tight">
          {title}
        </h1>
        <p className="text-base sm:text-lg text-ink-subtle leading-relaxed max-w-prose">
          {description}
        </p>
      </div>
    </section>
  );
}

export function AboutPage() {
  const { section } = useParams<{ section?: string }>();
  const { db } = usePlatform();

  const tabs = [
    { label: 'Overview', to: '/about', key: undefined },
    { label: 'History & Origin', to: '/about/history', key: 'history' },
    { label: 'Mission & Vision', to: '/about/mission-vision', key: 'mission-vision' },
    { label: 'Values', to: '/about/values', key: 'values' },
    { label: 'Leadership', to: '/about/leadership', key: 'leadership' },
  ];

  const teamPublished = db.teamMembers.filter((t) => t.status === 'published');

  return (
    <div className="flex flex-col">
      <PageHero
        breadcrumb={[
          { label: 'Home', to: '/' },
          { label: 'About Us', to: '/about' },
          ...(section ? [{ label: tabs.find((t) => t.key === section)?.label ?? section }] : []),
        ]}
        title={
          section === 'history'
            ? 'Origin & History'
            : section === 'mission-vision'
            ? 'Mission & Vision'
            : section === 'values'
            ? 'Institutional Values'
            : section === 'leadership'
            ? 'Leadership & Units'
            : 'About Xaladhalay Institute'
        }
        description="An educational research centre based in Mogadishu, Somalia, dedicated to peacebuilding, conflict resolution, dialogue, and reconciliation."
      />

      {/* Sub-navigation */}
      <nav aria-label="About section navigation" className="bg-surface border-b border-border-hairline px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex items-center gap-6 overflow-x-auto">
          {tabs.map((tab) => {
            const active = section === tab.key;
            return (
              <Link
                key={tab.to}
                to={tab.to}
                aria-current={active ? 'page' : undefined}
                className={`-mb-px py-3.5 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-brand-green text-ink font-semibold'
                    : 'border-transparent text-ink-muted hover:text-ink hover:border-border-control'
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>
      </nav>

      <section className="py-14 px-4 sm:px-6 bg-bg-page">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-8 flex flex-col gap-6 text-base text-ink-muted leading-relaxed">
            {section === 'history' ? (
              <>
                <h2 className="font-headline text-3xl font-semibold text-ink">
                  The Xaladhalay Reconciliation Concept
                </h2>
                <p>
                  Xaladhalay Institute of Peace Studies and Reconciliation takes its name from the Somali <strong>xala-dhalay</strong> concept—a traditional peace and reconciliation principle invoked in customary dispute resolution (<em>&ldquo;laga noqdo xaladhalay&rdquo;</em>) to set past grievances aside, end cycles of retaliation, and allow communities to begin anew.
                </p>
                <p>
                  Engaging communities across Galmudug, Mogadishu, and wider Somalia, the institute connects traditional elders, youth, women, civil society, researchers, and policymakers to address local conflict dynamics and strengthen social cohesion.
                </p>
                <p className="text-sm bg-surface-muted border-l-2 border-brand-green px-4 py-3 text-ink-muted">
                  Additional archival documentation—including formal charter records and institutional milestones—is periodically added as historical records are verified by our research desk.
                </p>
              </>
            ) : section === 'mission-vision' ? (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="bg-surface border border-border-hairline rounded-md p-6">
                  <h2 className="font-headline text-2xl font-semibold text-ink mb-2">Mission</h2>
                  <p>
                    To advance evidence-informed peacebuilding, historical understanding, inclusive dialogue, and peace education across Somalia through independent research, publications, and community engagement.
                  </p>
                </div>
                <div className="bg-surface border border-border-hairline rounded-md p-6">
                  <h2 className="font-headline text-2xl font-semibold text-ink mb-2">Vision</h2>
                  <p>
                    A cohesive and peaceful Somali society in which collective memory supports reconciliation, civic institutions inspire public trust, and disputes are addressed through constructive dialogue.
                  </p>
                </div>
              </div>
            ) : section === 'values' ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {[
                  ['Evidentiary Integrity', 'Separating verified historical evidence from rumor or unsubstantiated narratives.'],
                  ['Impartial Facilitation', 'Convening diverse communities with fairness, balance, and mutual respect.'],
                  ['Community Dignity', 'Ensuring elders, women, youth, and minority voices are heard meaningfully.'],
                  ['Educational Stewardship', 'Sharing research openly in accessible formats for educators and practitioners.'],
                ].map(([t, d]) => (
                  <div key={t} className="bg-surface border border-border-hairline rounded-md p-6">
                    <h3 className="font-title text-lg font-semibold text-ink mb-1.5">{t}</h3>
                    <p className="text-sm">{d}</p>
                  </div>
                ))}
              </div>
            ) : section === 'leadership' ? (
              <div className="flex flex-col gap-5">
                <p>
                  Our active institutional units and approved leadership profiles are presented below.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                  {teamPublished.map((member) => (
                    <Link
                      key={member.id}
                      to={`/team/${member.slug}`}
                      className="bg-surface border border-border-hairline rounded-md p-6 hover:border-brand-green transition-colors"
                    >
                      <p className="text-xs font-semibold text-brand-green">{member.unit}</p>
                      <h3 className="font-title text-lg font-semibold text-ink mt-1">
                        {member.name}
                      </h3>
                      <p className="text-xs text-ink-muted mt-0.5">{member.position}</p>
                      <p className="text-sm mt-3">{member.biography}</p>
                    </Link>
                  ))}
                </div>
              </div>
            ) : (
              <>
                <h2 className="font-headline text-3xl font-semibold text-ink">
                  Advancing Peace Studies & Reconciliation in Somalia
                </h2>
                <p>
                  Xaladhalay Institute of Peace Studies and Reconciliation is an educational research centre headquartered in Mogadishu, Somalia. Our work brings together historical research, policy development, community dialogue, and peace education.
                </p>
                <p>
                  We maintain strict institutional integrity: ongoing inquiries are documented transparently while peer-reviewed findings and verified staff profiles are released exclusively after formal editorial review.
                </p>
                <div className="rounded-md overflow-hidden border border-border-hairline">
                  <SafeImage
                    src={ASSETS.researchArchive}
                    alt="Researchers examining historical archival documents"
                    className="w-full h-72 object-cover"
                    fallbackTitle="Archival Research Desk"
                  />
                </div>
              </>
            )}
          </div>

          <aside className="lg:col-span-4 flex flex-col gap-5">
            <div className="bg-surface border border-border-hairline rounded-md p-6 flex flex-col gap-3">
              <h3 className="font-headline text-xl font-semibold text-ink">Explore Further</h3>
              <Link to="/our-work" className="text-sm font-medium text-brand-green hover:text-brand-green-hover hover:underline">
                Areas of Focus
              </Link>
              <Link to="/research" className="text-sm font-medium text-brand-green hover:text-brand-green-hover hover:underline">
                Research Directory
              </Link>
              <Link to="/publications" className="text-sm font-medium text-brand-green hover:text-brand-green-hover hover:underline">
                Publications Library
              </Link>
              <Link to="/contact" className="text-sm font-medium text-brand-green hover:text-brand-green-hover hover:underline">
                Contact & Partnerships
              </Link>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
