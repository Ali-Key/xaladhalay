import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { PlatformProvider } from './context/PlatformContext';
import { PublicLayout } from './components/public/PublicLayout';
import { HomePage } from './pages/public/HomePage';
import { PageSkeleton } from './components/PageSkeleton';

// Lazy-load secondary public routes so the initial homepage payload stays minimal
const AboutPage = lazy(() =>
  import('./pages/public/AboutPages').then((m) => ({ default: m.AboutPage }))
);
const OurWorkPage = lazy(() =>
  import('./pages/public/OurWorkPages').then((m) => ({ default: m.OurWorkPage }))
);
const ResearchListPage = lazy(() =>
  import('./pages/public/ResearchPages').then((m) => ({ default: m.ResearchListPage }))
);
const ResearchDetailPage = lazy(() =>
  import('./pages/public/ResearchPages').then((m) => ({ default: m.ResearchDetailPage }))
);
const PublicationsListPage = lazy(() =>
  import('./pages/public/PublicationPages').then((m) => ({ default: m.PublicationsListPage }))
);
const PublicationDetailPage = lazy(() =>
  import('./pages/public/PublicationPages').then((m) => ({ default: m.PublicationDetailPage }))
);
const ProgramsPage = lazy(() =>
  import('./pages/public/CommunityPages').then((m) => ({ default: m.ProgramsPage }))
);
const NewsPage = lazy(() =>
  import('./pages/public/CommunityPages').then((m) => ({ default: m.NewsPage }))
);
const EventsPage = lazy(() =>
  import('./pages/public/CommunityPages').then((m) => ({ default: m.EventsPage }))
);
const GalleryPage = lazy(() =>
  import('./pages/public/CommunityPages').then((m) => ({ default: m.GalleryPage }))
);
const TeamPage = lazy(() =>
  import('./pages/public/CommunityPages').then((m) => ({ default: m.TeamPage }))
);
const ContactPage = lazy(() =>
  import('./pages/public/CommunityPages').then((m) => ({ default: m.ContactPage }))
);
const LegalPage = lazy(() =>
  import('./pages/public/CommunityPages').then((m) => ({ default: m.LegalPage }))
);
const GlobalSearchPage = lazy(() =>
  import('./pages/public/SearchFaqPages').then((m) => ({ default: m.GlobalSearchPage }))
);
const FaqPage = lazy(() =>
  import('./pages/public/SearchFaqPages').then((m) => ({ default: m.FaqPage }))
);

// Lazy-load the entire Admin CMS + Recharts bundle on demand
const AdminLoginPage = lazy(() =>
  import('./pages/admin/AdminLoginPage').then((m) => ({ default: m.AdminLoginPage }))
);
const AdminLayout = lazy(() =>
  import('./components/admin/AdminLayout').then((m) => ({ default: m.AdminLayout }))
);
const AdminDashboardPage = lazy(() =>
  import('./pages/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage }))
);
const AdminPagesModule = lazy(() =>
  import('./pages/admin/AdminContentModules').then((m) => ({ default: m.AdminPagesModule }))
);
const AdminResearchModule = lazy(() =>
  import('./pages/admin/AdminContentModules').then((m) => ({ default: m.AdminResearchModule }))
);
const AdminPublicationsModule = lazy(() =>
  import('./pages/admin/AdminContentModules').then((m) => ({ default: m.AdminPublicationsModule }))
);
const AdminNewsModule = lazy(() =>
  import('./pages/admin/AdminContentModules').then((m) => ({ default: m.AdminNewsModule }))
);
const AdminProgramsModule = lazy(() =>
  import('./pages/admin/AdminOperationsModules').then((m) => ({ default: m.AdminProgramsModule }))
);
const AdminEventsModule = lazy(() =>
  import('./pages/admin/AdminOperationsModules').then((m) => ({ default: m.AdminEventsModule }))
);
const AdminGalleryModule = lazy(() =>
  import('./pages/admin/AdminOperationsModules').then((m) => ({ default: m.AdminGalleryModule }))
);
const AdminTeamModule = lazy(() =>
  import('./pages/admin/AdminOperationsModules').then((m) => ({ default: m.AdminTeamModule }))
);
const AdminMessagesModule = lazy(() =>
  import('./pages/admin/AdminOperationsModules').then((m) => ({ default: m.AdminMessagesModule }))
);
const AdminInquiriesModule = lazy(() =>
  import('./pages/admin/AdminOperationsModules').then((m) => ({ default: m.AdminInquiriesModule }))
);
const AdminMediaModule = lazy(() =>
  import('./pages/admin/AdminSystemModules').then((m) => ({ default: m.AdminMediaModule }))
);
const AdminUsersModule = lazy(() =>
  import('./pages/admin/AdminSystemModules').then((m) => ({ default: m.AdminUsersModule }))
);
const AdminSettingsModule = lazy(() =>
  import('./pages/admin/AdminSystemModules').then((m) => ({ default: m.AdminSettingsModule }))
);
const AdminAuditLogsModule = lazy(() =>
  import('./pages/admin/AdminSystemModules').then((m) => ({ default: m.AdminAuditLogsModule }))
);

export default function App() {
  return (
    <PlatformProvider>
      <BrowserRouter>
        <Suspense fallback={<PageSkeleton />}>
          <Routes>
            {/* Public Institutional Website */}
            <Route element={<PublicLayout />}>
              <Route path="/" element={<HomePage />} />

              {/* About Us */}
              <Route path="/about" element={<AboutPage />} />
              <Route path="/about/:section" element={<AboutPage />} />

              {/* Our Work */}
              <Route path="/our-work" element={<OurWorkPage />} />
              <Route path="/our-work/:slug" element={<OurWorkPage />} />

              {/* Research */}
              <Route path="/research" element={<ResearchListPage />} />
              <Route
                path="/research/ongoing"
                element={<ResearchListPage presetStatus="ongoing" />}
              />
              <Route
                path="/research/completed"
                element={<ResearchListPage presetStatus="completed" />}
              />
              <Route path="/research/:slug" element={<ResearchDetailPage />} />

              {/* Publications */}
              <Route path="/publications" element={<PublicationsListPage />} />
              <Route
                path="/publications/research-papers"
                element={<PublicationsListPage presetCategory="research-papers" />}
              />
              <Route
                path="/publications/reports"
                element={<PublicationsListPage presetCategory="reports" />}
              />
              <Route
                path="/publications/policy-briefs"
                element={<PublicationsListPage presetCategory="policy-briefs" />}
              />
              <Route
                path="/publications/academic-articles"
                element={<PublicationsListPage presetCategory="academic-articles" />}
              />
              <Route
                path="/publications/educational-resources"
                element={<PublicationsListPage presetCategory="educational-resources" />}
              />
              <Route path="/publications/:slug" element={<PublicationDetailPage />} />

              {/* Programs, News, Events, Gallery, Team, Contact, Legal */}
              <Route path="/programs" element={<ProgramsPage />} />
              <Route path="/programs/:slug" element={<ProgramsPage />} />
              <Route path="/news" element={<NewsPage />} />
              <Route path="/news/:slug" element={<NewsPage />} />
              <Route path="/events" element={<EventsPage />} />
              <Route path="/events/:slug" element={<EventsPage />} />
              <Route path="/gallery" element={<GalleryPage />} />
              <Route path="/team" element={<TeamPage />} />
              <Route path="/team/:slug" element={<TeamPage />} />
              <Route path="/contact" element={<ContactPage />} />
              <Route path="/search" element={<GlobalSearchPage />} />
              <Route path="/faq" element={<FaqPage />} />
              <Route path="/privacy-policy" element={<LegalPage kind="privacy" />} />
              <Route path="/terms" element={<LegalPage kind="terms" />} />
            </Route>

            {/* Secure Admin Portal (separate lazy-loaded bundle) */}
            <Route path="/admin/login" element={<AdminLoginPage />} />
            <Route
              path="/admin"
              element={
                <Suspense fallback={<PageSkeleton admin />}>
                  <AdminLayout />
                </Suspense>
              }
            >
              <Route index element={<AdminDashboardPage />} />
              <Route path="pages" element={<AdminPagesModule />} />
              <Route path="research" element={<AdminResearchModule />} />
              <Route path="publications" element={<AdminPublicationsModule />} />
              <Route path="programs" element={<AdminProgramsModule />} />
              <Route path="news" element={<AdminNewsModule />} />
              <Route path="events" element={<AdminEventsModule />} />
              <Route path="gallery" element={<AdminGalleryModule />} />
              <Route path="team" element={<AdminTeamModule />} />
              <Route path="messages" element={<AdminMessagesModule />} />
              <Route path="inquiries" element={<AdminInquiriesModule />} />
              <Route path="media" element={<AdminMediaModule />} />
              <Route path="users" element={<AdminUsersModule />} />
              <Route path="settings" element={<AdminSettingsModule />} />
              <Route path="audit-logs" element={<AdminAuditLogsModule />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </BrowserRouter>
    </PlatformProvider>
  );
}
