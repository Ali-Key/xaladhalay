import { Link, useParams } from 'react-router-dom';
import { ASSETS } from '../../data/assets';
import { usePlatform } from '../../context/PlatformContext';
import { SafeImage } from '../../components/SafeImage';

export function PageHero({
  breadcrumb,
  title,
  description,
}: {
  breadcrumb: Array<{ label: string; to?: string }>;
  title: string;
  description: string;
}) {
  return (
    <section className="bg-surface border-b border-border-hairline py-10 lg:py-12 px-4 sm:px-6">
      <div className="max-w-7xl mx-auto flex flex-col gap-3">
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs font-medium text-ink-muted">
          {breadcrumb.map((item, idx) => (
            <span key={item.label} className="inline-flex items-center gap-2">
              {idx > 0 && <span aria-hidden="true">/</span>}
              {item.to ? (
                <Link to={item.to} className="hover:text-brand-green">
                  {item.label}
                </Link>
              ) : (
                <span className="text-ink" aria-current="page">
                  {item.label}
                </span>
              )}
            </span>
          ))}
        </nav>
        <h1 className="font-display text-3xl sm:text-4xl lg:text-5xl font-bold text-ink leading-tight">
          {title}
        </h1>
        <p className="text-base sm:text-lg text-ink-muted leading-relaxed max-w-prose">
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
      <div className="bg-surface-muted border-b border-border-hairline px-4 sm:px-6 py-3">
        <div className="max-w-7xl mx-auto flex flex-wrap gap-2">
          {tabs.map((tab) => {
            const active = section === tab.key;
            return (
              <Link
                key={tab.to}
                to={tab.to}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-brand-green text-white'
                    : 'text-ink-muted hover:text-ink hover:bg-surface'
                }`}
              >
                {tab.label}
              </Link>
            );
          })}
        </div>
      </div>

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
                <p className="text-sm bg-surface-muted border border-border-hairline rounded-md p-4 text-ink-muted">
                  <strong>Editorial note:</strong> Specific founding dates, formal charter records, and approved institutional leadership biographies will be published here once confirmed via the Administration CMS.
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
                  Individual leadership biographies are published only upon institutional approval in the Administration CMS. Current active institutional units are listed below.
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
              <Link to="/our-work" className="text-sm font-medium text-brand-green hover:underline">
                Areas of Focus →
              </Link>
              <Link to="/research" className="text-sm font-medium text-brand-green hover:underline">
                Research Directory →
              </Link>
              <Link to="/publications" className="text-sm font-medium text-brand-green hover:underline">
                Publications Library →
              </Link>
              <Link to="/contact" className="text-sm font-medium text-brand-green hover:underline">
                Contact & Partnerships →
              </Link>
            </div>
          </aside>
        </div>
      </section>
    </div>
  );
}
