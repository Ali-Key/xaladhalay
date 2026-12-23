import { useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Calendar, CheckCircle2, ExternalLink, Mail, MapPin, Phone } from 'lucide-react';
import { z } from 'zod';
import { usePlatform } from '../../context/PlatformContext';
import { SafeImage } from '../../components/SafeImage';
import { formatDateShort, isSafeUrl } from '../../utils/security';
import { PageHero } from './AboutPages';
import { AlertBanner } from '../../components/ui/InstitutionalUI';

/* -------------------- PROGRAMS -------------------- */
export function ProgramsPage() {
  const { slug } = useParams<{ slug?: string }>();
  const { db } = usePlatform();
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
              <div className="rounded-md overflow-hidden border border-border-hairline bg-surface">
                <SafeImage src={prog.imageUrl} alt={prog.imageAlt ?? prog.title} className="w-full h-80 object-cover" />
              </div>
            )}
            <div className="bg-surface border border-border-hairline rounded-md p-8 flex flex-col gap-6">
              <p className="text-base text-ink-muted leading-relaxed">{prog.description}</p>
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
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6">
          {published.map((prog) => (
            <Link
              key={prog.id}
              to={`/programs/${prog.slug}`}
              className="bg-surface border border-border-hairline rounded-md overflow-hidden hover:border-brand-green transition-colors flex flex-col"
            >
              {prog.imageUrl && (
                <div className="h-56 overflow-hidden border-b border-border-hairline">
                  <SafeImage src={prog.imageUrl} alt={prog.imageAlt ?? prog.title} className="w-full h-full object-cover" />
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
      </section>
    </div>
  );
}

/* -------------------- NEWS -------------------- */
export function NewsPage() {
  const { slug } = useParams<{ slug?: string }>();
  const { db } = usePlatform();
  const published = db.newsArticles.filter((n) => n.status === 'published');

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
              <div className="rounded-md overflow-hidden border border-border-hairline bg-surface">
                <SafeImage src={article.featuredImage} alt={article.featuredImageAlt ?? article.title} className="w-full h-80 object-cover" />
              </div>
            )}
            <div className="bg-surface border border-border-hairline rounded-md p-8 flex flex-col gap-4 text-base text-ink-muted leading-relaxed">
              <p className="font-medium text-ink">{article.summary}</p>
              <p>{article.content}</p>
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
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {published.map((item) => (
            <Link
              key={item.id}
              to={`/news/${item.slug}`}
              className="bg-surface border border-border-hairline rounded-md overflow-hidden hover:border-brand-green transition-colors flex flex-col"
            >
              {item.featuredImage && (
                <div className="h-44 overflow-hidden border-b border-border-hairline">
                  <SafeImage src={item.featuredImage} alt={item.featuredImageAlt ?? item.title} className="w-full h-full object-cover" />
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
      </section>
    </div>
  );
}

/* -------------------- EVENTS -------------------- */
export function EventsPage() {
  const { slug } = useParams<{ slug?: string }>();
  const { db } = usePlatform();
  const published = db.events.filter((e) => e.publishStatus === 'published');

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
    return (
      <div className="flex flex-col">
        <PageHero
          breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Events', to: '/events' }, { label: ev.title }]}
          title={ev.title}
          description={`${formatDateShort(ev.date)} · ${ev.time} · ${ev.venue}`}
        />
        <section className="py-12 px-4 sm:px-6 bg-bg-page">
          <div className="max-w-4xl mx-auto bg-surface border border-border-hairline rounded-md p-8 flex flex-col gap-5">
            <p className="text-base text-ink-muted leading-relaxed">{ev.description}</p>
            <div className="bg-surface-muted border border-border-hairline rounded-md p-4 text-sm text-ink">
              <strong>Participation:</strong> {ev.registrationInfo}
            </div>
            <Link to="/events" className="inline-flex items-center gap-1.5 text-sm font-semibold text-brand-green hover:underline w-fit">
              Back to Events
            </Link>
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
        <div className="max-w-5xl mx-auto flex flex-col gap-5">
          {published.map((ev) => (
            <Link
              key={ev.id}
              to={`/events/${ev.slug}`}
              className="bg-surface border border-border-hairline rounded-md p-6 hover:border-brand-green transition-colors flex flex-col gap-2"
            >
              <div className="flex flex-wrap items-center gap-2 text-xs font-semibold text-brand-green">
                <Calendar className="w-4 h-4" />
                <span className="tabular-nums">{formatDateShort(ev.date)}</span>
                <span aria-hidden="true">·</span>
                <span className="text-ink-muted font-normal">{ev.time}</span>
                <span aria-hidden="true">·</span>
                <span className="text-ink-muted font-normal">{ev.venue}</span>
              </div>
              <h2 className="font-title text-xl font-semibold text-ink">{ev.title}</h2>
              <p className="text-sm text-ink-muted leading-relaxed">{ev.description}</p>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}

/* -------------------- GALLERY -------------------- */
export function GalleryPage() {
  const { db } = usePlatform();
  const [cat, setCat] = useState('All');
  const items = db.galleryItems
    .filter((g) => g.status === 'published')
    .sort((a, b) => a.sortOrder - b.sortOrder);
  const categories = ['All', ...Array.from(new Set(items.map((i) => i.category)))];
  const filtered = cat === 'All' ? items : items.filter((i) => i.category === cat);

  return (
    <div className="flex flex-col">
      <PageHero
        breadcrumb={[{ label: 'Home', to: '/' }, { label: 'Gallery' }]}
        title="Institutional Gallery"
        description="Illustrative institutional photography from dialogues, archival studies, and educational seminars."
      />
      <section className="py-10 px-4 sm:px-6 bg-bg-page">
        <div className="max-w-7xl mx-auto flex flex-col gap-6">
          <div className="flex flex-wrap gap-2">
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
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((item) => (
              <figure
                key={item.id}
                className="bg-surface border border-border-hairline rounded-md overflow-hidden"
              >
                <div className="h-56 overflow-hidden">
                  <SafeImage
                    src={item.url}
                    alt={item.altText}
                    className="w-full h-full object-cover"
                    fallbackTitle={item.title}
                  />
                </div>
                <figcaption className="p-4 flex flex-col gap-1">
                  <span className="text-xs font-semibold text-brand-green">{item.category}</span>
                  <span className="font-title text-base font-semibold text-ink">{item.title}</span>
                  <span className="text-xs text-ink-muted">{item.caption}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}

/* -------------------- TEAM -------------------- */
export function TeamPage() {
  const { slug } = useParams<{ slug?: string }>();
  const { db } = usePlatform();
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
          <div className="max-w-3xl mx-auto bg-surface border border-border-hairline rounded-md p-8 flex flex-col gap-4">
            <p className="text-xs font-semibold text-brand-green">{member.unit}</p>
            <p className="text-base text-ink-muted leading-relaxed">{member.biography}</p>
            <Link to="/team" className="text-sm font-semibold text-brand-green hover:underline pt-2">
              Back to Team
            </Link>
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
        description="Only formally approved staff profiles are displayed publicly. Individual biographies can be published through the Administration CMS."
      />
      <section className="py-12 px-4 sm:px-6 bg-bg-page">
        <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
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

  const handleContact = (e: React.FormEvent) => {
    e.preventDefault();
    const res = contactSchema.safeParse(contactForm);
    if (!res.success) {
      setError(res.error.issues[0]?.message ?? 'Invalid input.');
      return;
    }
    setError(null);
    submitContactMessage(res.data);
    setContactForm({ senderName: '', email: '', subject: '', message: '' });
    setSent(true);
  };

  const handleInquiry = (e: React.FormEvent) => {
    e.preventDefault();
    const res = inquirySchema.safeParse(inquiryForm);
    if (!res.success) {
      setError(res.error.issues[0]?.message ?? 'Invalid input.');
      return;
    }
    setError(null);
    submitPartnershipInquiry(res.data);
    setInquiryForm({
      organization: '',
      contactPerson: '',
      email: '',
      inquiryType: 'Academic Partnership',
      message: '',
    });
    setSent(true);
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
              className="flex flex-wrap gap-2 border-b border-border-hairline pb-4"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'contact'}
                onClick={() => {
                  setParams({});
                  setSent(false);
                  setError(null);
                }}
                className={`px-4 py-2.5 rounded-md text-sm font-semibold cursor-pointer ${
                  mode === 'contact'
                    ? 'bg-brand-green text-white'
                    : 'bg-surface-muted text-ink-subtle hover:text-ink'
                }`}
              >
                General Message
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'partnership'}
                onClick={() => {
                  setParams({ mode: 'partnership' });
                  setSent(false);
                  setError(null);
                }}
                className={`px-4 py-2.5 rounded-md text-sm font-semibold cursor-pointer ${
                  mode === 'partnership'
                    ? 'bg-brand-green text-white'
                    : 'bg-surface-muted text-ink-subtle hover:text-ink'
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
              <form noValidate onSubmit={handleContact} className="flex flex-col gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                    Full Name
                    <input
                      required
                      autoComplete="name"
                      value={contactForm.senderName}
                      onChange={(e) => setContactForm({ ...contactForm, senderName: e.target.value })}
                      className="rounded-md border border-border-control px-3 py-2 text-sm font-normal"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                    Email
                    <input
                      required
                      type="email"
                      value={contactForm.email}
                      onChange={(e) => setContactForm({ ...contactForm, email: e.target.value })}
                      className="rounded-md border border-border-control px-3 py-2 text-sm font-normal"
                    />
                  </label>
                </div>
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                  Subject
                  <input
                    required
                    value={contactForm.subject}
                    onChange={(e) => setContactForm({ ...contactForm, subject: e.target.value })}
                    className="rounded-md border border-border-control px-3 py-2 text-sm font-normal"
                  />
                </label>
                <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                  Message
                  <textarea
                    required
                    rows={5}
                    value={contactForm.message}
                    onChange={(e) => setContactForm({ ...contactForm, message: e.target.value })}
                    className="rounded-md border border-border-control px-3 py-2 text-sm font-normal"
                  />
                </label>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-md bg-brand-green text-white text-sm font-semibold hover:bg-brand-green-hover w-fit cursor-pointer"
                >
                  Send Message
                </button>
              </form>
            ) : (
              <form noValidate onSubmit={handleInquiry} className="flex flex-col gap-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                    Organization
                    <input
                      required
                      autoComplete="organization"
                      value={inquiryForm.organization}
                      onChange={(e) => setInquiryForm({ ...inquiryForm, organization: e.target.value })}
                      className="rounded-md border border-border-control px-3 py-2 text-sm font-normal"
                    />
                  </label>
                  <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                    Contact Person
                    <input
                      required
                      value={inquiryForm.contactPerson}
                      onChange={(e) => setInquiryForm({ ...inquiryForm, contactPerson: e.target.value })}
                      className="rounded-md border border-border-control px-3 py-2 text-sm font-normal"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="flex flex-col gap-1 text-xs font-semibold text-ink">
                    Email
                    <input
                      required
                      type="email"
                      value={inquiryForm.email}
                      onChange={(e) => setInquiryForm({ ...inquiryForm, email: e.target.value })}
                      className="rounded-md border border-border-control px-3 py-2 text-sm font-normal"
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
                      className="rounded-md border border-border-control px-3 py-2 text-sm font-normal bg-surface"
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
                    className="rounded-md border border-border-control px-3 py-2 text-sm font-normal"
                  />
                </label>
                <button
                  type="submit"
                  className="px-6 py-2.5 rounded-md bg-brand-green text-white text-sm font-semibold hover:bg-brand-green-hover w-fit cursor-pointer"
                >
                  Submit Partnership Inquiry
                </button>
              </form>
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
                <h2 className="font-headline text-lg font-semibold text-ink">3. Storage and Preview Environment</h2>
                <p>
                  In this browser-based preview environment, form submissions and editorial records are stored locally in your browser via <code>localStorage</code> rather than on a remote server. When connected to a live PostgreSQL / Supabase deployment, records are protected by server-side access controls and encrypted transport.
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
