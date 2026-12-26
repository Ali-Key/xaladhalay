import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import type {
  ContactMessage,
  EventRecord,
  FaqItem,
  GalleryItem,
  MediaAsset,
  NavigationItem,
  NewsArticle,
  PageRecord,
  PartnershipInquiry,
  PlatformDatabase,
  ProgramRecord,
  Publication,
  ResearchProject,
  SafeUser,
  SiteSettings,
  TeamMember,
  UserRole,
  WorkAreaInfo,
} from '../types/platform';
import { generateId, isSafeUrl } from '../utils/security';
import { useAuth } from './AuthContext';
import { apiRequest } from '../services/api';

const EMPTY_SITE_SETTINGS: SiteSettings = {
  institutionName: '',
  shortName: 'Xaladhalay Institute',
  tagline: '',
  logoUrl: '',
  location: '',
  email: '',
  phone: '',
  website: '',
  footerDescription: '',
  defaultSeoTitle: '',
  defaultMetaDescription: '',
  socialLinks: {
    twitter: '',
    linkedin: '',
    facebook: '',
    youtube: '',
  },
  updatedAt: '',
};

const EMPTY_DATABASE: PlatformDatabase = {
  profiles: [],
  pages: [],
  workAreas: [],
  faqs: [],
  navigation: [],
  researchCategories: [],
  researchProjects: [],
  publicationCategories: [],
  publications: [],
  programs: [],
  newsArticles: [],
  events: [],
  galleryItems: [],
  teamMembers: [],
  mediaAssets: [],
  contactMessages: [],
  partnershipInquiries: [],
  notifications: [],
  siteSettings: EMPTY_SITE_SETTINGS,
  auditLogs: [],
};

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'error' | 'info';
}

export type Permission =
  | 'manage_users'
  | 'manage_settings'
  | 'view_audit_logs'
  | 'publish_content'
  | 'delete_content'
  | 'manage_inquiries'
  | 'manage_content';

interface PlatformContextValue {
  db: PlatformDatabase;
  loadingContent: boolean;
  contentError: string | null;
  refreshContent: () => Promise<void>;
  currentUser: SafeUser | null;
  needsAdminSetup: boolean;
  toasts: ToastItem[];
  dismissToast: (id: string) => void;
  notify: (title: string, description?: string, tone?: ToastItem['tone']) => void;
  can: (permission: Permission) => boolean;

  // Auth
  setupSuperAdmin: (fullName: string, email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  login: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;

  // Public submissions (persisted in SQLite)
  submitContactMessage: (
    msg: Omit<ContactMessage, 'id' | 'read' | 'archived' | 'submittedAt'>
  ) => Promise<{ ok: boolean; error?: string }>;
  submitPartnershipInquiry: (
    inq: Omit<PartnershipInquiry, 'id' | 'submittedAt' | 'status' | 'internalNotes'>
  ) => Promise<{ ok: boolean; error?: string }>;

  // Centralized CMS mutations (RBAC + Server-Validated + Audit Logged)
  upsertPage: (page: PageRecord) => boolean;
  deletePage: (id: string) => boolean;

  upsertResearch: (item: ResearchProject) => boolean;
  deleteResearch: (id: string) => boolean;

  upsertPublication: (item: Publication) => boolean;
  deletePublication: (id: string) => boolean;

  upsertProgram: (item: ProgramRecord) => boolean;
  deleteProgram: (id: string) => boolean;

  upsertNews: (item: NewsArticle) => boolean;
  deleteNews: (id: string) => boolean;

  upsertEvent: (item: EventRecord) => boolean;
  deleteEvent: (id: string) => boolean;

  upsertGalleryItem: (item: GalleryItem) => boolean;
  deleteGalleryItem: (id: string) => boolean;

  upsertTeamMember: (item: TeamMember) => boolean;
  deleteTeamMember: (id: string) => boolean;

  upsertWorkArea: (item: WorkAreaInfo) => boolean;
  deleteWorkArea: (slug: string) => boolean;
  upsertNavigationItem: (item: NavigationItem) => boolean;
  deleteNavigationItem: (id: string) => boolean;
  upsertFaq: (item: FaqItem) => boolean;
  deleteFaq: (id: string) => boolean;
  markNotificationRead: (id: string) => boolean;
  markAllNotificationsRead: () => boolean;
  deleteNotification: (id: string) => boolean;

  addMediaAsset: (asset: MediaAsset) => boolean;
  updateMediaAsset: (asset: MediaAsset) => boolean;
  deleteMediaAsset: (id: string) => boolean;

  updateContactMessage: (id: string, patch: Partial<ContactMessage>) => boolean;
  deleteContactMessage: (id: string) => boolean;

  updateInquiry: (id: string, patch: Partial<PartnershipInquiry>) => boolean;
  deleteInquiry: (id: string) => boolean;

  createStaffUser: (input: {
    fullName: string;
    email: string;
    title: string;
    role: UserRole;
    password: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  updateUserRole: (id: string, role: UserRole, active: boolean) => boolean;

  refreshSiteSettings: () => Promise<void>;
  updateSiteSettings: (settings: SiteSettings) => Promise<{ ok: boolean; error?: string }>;
  uploadSiteLogo: (
    dataUrl: string
  ) => Promise<{ ok: boolean; error?: string; siteSettings?: SiteSettings; message?: string }>;
  removeSiteLogo: () => Promise<{ ok: boolean; error?: string; siteSettings?: SiteSettings; message?: string }>;
  createDatabaseBackup: () => Promise<{ ok: boolean; fileName?: string; sizeBytes?: number; error?: string }>;
  resetDemoContent: () => void;
}

const PlatformContext = createContext<PlatformContextValue | null>(null);

export function PlatformProvider({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  const [db, setDb] = useState<PlatformDatabase>(EMPTY_DATABASE);
  const [loadingContent, setLoadingContent] = useState<boolean>(true);
  const [contentError, setContentError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const currentUser: SafeUser | null = useMemo(() => {
    if (!auth.user) return null;
    return {
      id: auth.user.id,
      email: auth.user.email,
      fullName: auth.user.fullName,
      role: auth.user.role,
      title: auth.user.title,
      active: auth.user.active,
      createdAt: auth.user.createdAt,
      lastLoginAt: auth.user.lastLoginAt ?? undefined,
    };
  }, [auth.user]);

  const applyFavicon = useCallback((logoUrl: string) => {
    try {
      const iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (
        iconLink &&
        logoUrl &&
        isSafeUrl(logoUrl) &&
        !logoUrl.startsWith('data:application/pdf')
      ) {
        iconLink.href = logoUrl;
      }
    } catch {
      // Ignore DOM access issues
    }
  }, []);

  const applyServerSiteSettings = useCallback(
    (next: SiteSettings) => {
      setDb((prev) => ({
        ...prev,
        siteSettings: next,
      }));
      applyFavicon(next.logoUrl);
    },
    [applyFavicon]
  );

  const refreshContent = useCallback(async () => {
    setContentError(null);
    const endpoint = auth.isAdminTier ? '/api/admin/content/bootstrap' : '/api/content/bootstrap';
    const res = await apiRequest<Partial<PlatformDatabase>>(endpoint);
    if (!res.ok || !res.data) {
      // If admin bootstrap fails (e.g., session expired), fall back to public published data
      if (auth.isAdminTier) {
        const pubRes = await apiRequest<Partial<PlatformDatabase>>('/api/content/bootstrap');
        if (pubRes.ok && pubRes.data) {
          setDb((prev) => ({ ...EMPTY_DATABASE, ...prev, ...pubRes.data }));
          if (pubRes.data.siteSettings?.logoUrl) applyFavicon(pubRes.data.siteSettings.logoUrl);
          setLoadingContent(false);
          return;
        }
      }
      setContentError(res.error ?? 'Unable to load website content from the server.');
      setLoadingContent(false);
      return;
    }
    setDb({
      ...EMPTY_DATABASE,
      ...res.data,
      siteSettings: {
        ...EMPTY_SITE_SETTINGS,
        ...(res.data.siteSettings ?? {}),
        socialLinks: {
          ...EMPTY_SITE_SETTINGS.socialLinks,
          ...(res.data.siteSettings?.socialLinks ?? {}),
        },
      },
    });
    if (res.data.siteSettings?.logoUrl) applyFavicon(res.data.siteSettings.logoUrl);
    setLoadingContent(false);
  }, [applyFavicon, auth.isAdminTier]);

  useEffect(() => {
    if (auth.loading) return;
    void refreshContent();
  }, [auth.loading, auth.user?.id, auth.isAdminTier, refreshContent]);

  const refreshSiteSettings = useCallback(async () => {
    const res = await apiRequest<{ siteSettings: SiteSettings }>('/api/settings');
    if (res.ok && res.data?.siteSettings) {
      applyServerSiteSettings(res.data.siteSettings);
    }
  }, [applyServerSiteSettings]);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (title: string, description?: string, tone: ToastItem['tone'] = 'success') => {
      const id = generateId('toast');
      setToasts((prev) => [...prev.slice(-3), { id, title, description, tone }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4200);
    },
    []
  );

  const can = useCallback(
    (permission: Permission) => {
      if (!auth.user || !auth.user.active) return false;
      return auth.hasPermission(permission);
    },
    [auth]
  );

  const guardPermission = useCallback(
    (permission: Permission, label: string): boolean => {
      if (!currentUser) {
        notify('Authentication required', 'Please sign in to perform this action.', 'error');
        return false;
      }
      if (!can(permission)) {
        notify('Permission denied', `Your role cannot ${label}.`, 'error');
        return false;
      }
      return true;
    },
    [can, currentUser, notify]
  );

  const needsAdminSetup = auth.needsAdminSetup;

  const setupSuperAdmin = useCallback(
    async (fullName: string, email: string, password: string) => {
      const res = await auth.setupSuperAdmin(fullName, email, password);
      if (res.ok && res.user) {
        notify('Admin account created', `Signed in as ${res.user.fullName}.`);
      }
      return { ok: res.ok, error: res.error };
    },
    [auth, notify]
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await auth.login(email, password, 'admin');
      if (res.ok && res.user) {
        notify('Welcome back', `Signed in as ${res.user.fullName}.`);
      }
      return { ok: res.ok, error: res.error };
    },
    [auth, notify]
  );

  const logout = useCallback(() => {
    void auth.logout();
    notify('Signed out', 'Your session has ended.', 'info');
  }, [auth, notify]);

  /* ==================== PUBLIC SUBMISSIONS ==================== */

  const submitContactMessage = useCallback(
    async (
      msg: Omit<ContactMessage, 'id' | 'read' | 'archived' | 'submittedAt'>
    ): Promise<{ ok: boolean; error?: string }> => {
      const res = await apiRequest<{ ok: boolean; message?: ContactMessage }>('/api/public/contact', {
        method: 'POST',
        body: {
          senderName: String(msg.senderName ?? '').trim().slice(0, 120),
          email: String(msg.email ?? '').trim().toLowerCase().slice(0, 254),
          subject: String(msg.subject ?? '').trim().slice(0, 200),
          message: String(msg.message ?? '').trim().slice(0, 5000),
        },
      });
      if (!res.ok || !res.data?.message) {
        const errMsg = res.error ?? 'Could not save your message. Please try again.';
        notify('Submission failed', errMsg, 'error');
        return { ok: false, error: errMsg };
      }
      const saved = res.data.message;
      if (auth.isAdminTier && can('manage_inquiries')) {
        setDb((prev) => ({
          ...prev,
          contactMessages: [saved, ...prev.contactMessages],
        }));
      }
      notify('Message sent', 'Thank you for contacting Xaladhalay Institute.');
      return { ok: true };
    },
    [auth.isAdminTier, can, notify]
  );

  const submitPartnershipInquiry = useCallback(
    async (
      inq: Omit<PartnershipInquiry, 'id' | 'submittedAt' | 'status' | 'internalNotes'>
    ): Promise<{ ok: boolean; error?: string }> => {
      const res = await apiRequest<{ ok: boolean; inquiry?: PartnershipInquiry }>('/api/public/inquiries', {
        method: 'POST',
        body: {
          organization: String(inq.organization ?? '').trim().slice(0, 160),
          contactPerson: String(inq.contactPerson ?? '').trim().slice(0, 120),
          email: String(inq.email ?? '').trim().toLowerCase().slice(0, 254),
          inquiryType: inq.inquiryType,
          message: String(inq.message ?? '').trim().slice(0, 5000),
        },
      });
      if (!res.ok || !res.data?.inquiry) {
        const errMsg = res.error ?? 'Could not submit inquiry. Please try again.';
        notify('Submission failed', errMsg, 'error');
        return { ok: false, error: errMsg };
      }
      const saved = res.data.inquiry;
      if (auth.isAdminTier && can('manage_inquiries')) {
        setDb((prev) => ({
          ...prev,
          partnershipInquiries: [saved, ...prev.partnershipInquiries],
        }));
      }
      notify('Inquiry submitted', 'Your partnership proposal has been recorded.');
      return { ok: true };
    },
    [auth.isAdminTier, can, notify]
  );

  /* ==================== CENTRALIZED CMS CRUD ==================== */

  const upsertPage = useCallback(
    (page: PageRecord) => {
      if (!guardPermission('manage_content', 'edit pages')) return false;
      if (page.featuredImage && !isSafeUrl(page.featuredImage)) {
        notify('Invalid image URL', 'Featured image URL must use https://, a root-relative path, or a raster image data URL.', 'error');
        return false;
      }
      void (async () => {
        const res = await apiRequest<{ record: PageRecord }>(
          `/api/admin/content/pages/${encodeURIComponent(page.id)}`,
          { method: 'PUT', body: page }
        );
        if (!res.ok || !res.data?.record) {
          notify('Save failed', res.error ?? 'Could not save page.', 'error');
          return;
        }
        const record = res.data.record;
        setDb((prev) => {
          const exists = prev.pages.some((p) => p.id === record.id);
          return {
            ...prev,
            pages: exists ? prev.pages.map((p) => (p.id === record.id ? record : p)) : [record, ...prev.pages],
          };
        });
        notify('Page saved', `"${record.title}" saved as ${record.status.replace(/_/g, ' ')}.`);
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const deletePage = useCallback(
    (id: string) => {
      if (!guardPermission('delete_content', 'delete pages')) return false;
      void (async () => {
        const res = await apiRequest(`/api/admin/content/pages/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (!res.ok) {
          notify('Delete failed', res.error, 'error');
          return;
        }
        setDb((prev) => ({ ...prev, pages: prev.pages.filter((p) => p.id !== id) }));
        notify('Page deleted', undefined, 'info');
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const upsertResearch = useCallback(
    (item: ResearchProject) => {
      if (!guardPermission('manage_content', 'edit research projects')) return false;
      if (item.imageUrl && !isSafeUrl(item.imageUrl)) {
        notify('Invalid image URL', 'Project image URL must use https://, a root-relative path, or a raster image data URL.', 'error');
        return false;
      }
      void (async () => {
        const res = await apiRequest<{ record: ResearchProject }>(
          `/api/admin/content/research/${encodeURIComponent(item.id)}`,
          { method: 'PUT', body: item }
        );
        if (!res.ok || !res.data?.record) {
          notify('Save failed', res.error ?? 'Could not save research project.', 'error');
          return;
        }
        const record = res.data.record;
        setDb((prev) => {
          const exists = prev.researchProjects.some((r) => r.id === record.id);
          return {
            ...prev,
            researchProjects: exists
              ? prev.researchProjects.map((r) => (r.id === record.id ? record : r))
              : [record, ...prev.researchProjects],
          };
        });
        notify('Research saved', `"${record.title}" has been saved.`);
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const deleteResearch = useCallback(
    (id: string) => {
      if (!guardPermission('delete_content', 'delete research projects')) return false;
      void (async () => {
        const res = await apiRequest(`/api/admin/content/research/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (!res.ok) {
          notify('Delete failed', res.error, 'error');
          return;
        }
        setDb((prev) => ({
          ...prev,
          researchProjects: prev.researchProjects.filter((r) => r.id !== id),
        }));
        notify('Research deleted', undefined, 'info');
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const upsertPublication = useCallback(
    (item: Publication) => {
      if (!guardPermission('manage_content', 'edit publications')) return false;
      if (item.pdfUrl && !isSafeUrl(item.pdfUrl)) {
        notify('Invalid document URL', 'PDF URL must use https://, a root-relative path, or a PDF data URL.', 'error');
        return false;
      }
      void (async () => {
        const res = await apiRequest<{ record: Publication }>(
          `/api/admin/content/publications/${encodeURIComponent(item.id)}`,
          { method: 'PUT', body: item }
        );
        if (!res.ok || !res.data?.record) {
          notify('Save failed', res.error ?? 'Could not save publication.', 'error');
          return;
        }
        const record = res.data.record;
        setDb((prev) => {
          const exists = prev.publications.some((p) => p.id === record.id);
          return {
            ...prev,
            publications: exists
              ? prev.publications.map((p) => (p.id === record.id ? record : p))
              : [record, ...prev.publications],
          };
        });
        notify('Publication saved', `"${record.title}" has been updated.`);
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const deletePublication = useCallback(
    (id: string) => {
      if (!guardPermission('delete_content', 'delete publications')) return false;
      void (async () => {
        const res = await apiRequest(`/api/admin/content/publications/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (!res.ok) {
          notify('Delete failed', res.error, 'error');
          return;
        }
        setDb((prev) => ({
          ...prev,
          publications: prev.publications.filter((p) => p.id !== id),
        }));
        notify('Publication deleted', undefined, 'info');
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const upsertProgram = useCallback(
    (item: ProgramRecord) => {
      if (!guardPermission('manage_content', 'edit programs')) return false;
      if (item.imageUrl && !isSafeUrl(item.imageUrl)) {
        notify('Invalid image URL', 'Program image URL must use https://, a root-relative path, or a raster image data URL.', 'error');
        return false;
      }
      void (async () => {
        const res = await apiRequest<{ record: ProgramRecord }>(
          `/api/admin/content/programs/${encodeURIComponent(item.id)}`,
          { method: 'PUT', body: item }
        );
        if (!res.ok || !res.data?.record) {
          notify('Save failed', res.error ?? 'Could not save program.', 'error');
          return;
        }
        const record = res.data.record;
        setDb((prev) => {
          const exists = prev.programs.some((p) => p.id === record.id);
          return {
            ...prev,
            programs: exists
              ? prev.programs.map((p) => (p.id === record.id ? record : p))
              : [record, ...prev.programs],
          };
        });
        notify('Program saved', `"${record.title}" saved.`);
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const deleteProgram = useCallback(
    (id: string) => {
      if (!guardPermission('delete_content', 'delete programs')) return false;
      void (async () => {
        const res = await apiRequest(`/api/admin/content/programs/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (!res.ok) {
          notify('Delete failed', res.error, 'error');
          return;
        }
        setDb((prev) => ({ ...prev, programs: prev.programs.filter((p) => p.id !== id) }));
        notify('Program deleted', undefined, 'info');
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const upsertNews = useCallback(
    (item: NewsArticle) => {
      if (!guardPermission('manage_content', 'edit news articles')) return false;
      if (item.featuredImage && !isSafeUrl(item.featuredImage)) {
        notify('Invalid image URL', 'Featured image URL must use https://, a root-relative path, or a raster image data URL.', 'error');
        return false;
      }
      void (async () => {
        const res = await apiRequest<{ record: NewsArticle }>(
          `/api/admin/content/news/${encodeURIComponent(item.id)}`,
          { method: 'PUT', body: item }
        );
        if (!res.ok || !res.data?.record) {
          notify('Save failed', res.error ?? 'Could not save article.', 'error');
          return;
        }
        const record = res.data.record;
        setDb((prev) => {
          const exists = prev.newsArticles.some((n) => n.id === record.id);
          return {
            ...prev,
            newsArticles: exists
              ? prev.newsArticles.map((n) => (n.id === record.id ? record : n))
              : [record, ...prev.newsArticles],
          };
        });
        notify('Article saved', `"${record.title}" saved.`);
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const deleteNews = useCallback(
    (id: string) => {
      if (!guardPermission('delete_content', 'delete news articles')) return false;
      void (async () => {
        const res = await apiRequest(`/api/admin/content/news/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (!res.ok) {
          notify('Delete failed', res.error, 'error');
          return;
        }
        setDb((prev) => ({ ...prev, newsArticles: prev.newsArticles.filter((n) => n.id !== id) }));
        notify('Article deleted', undefined, 'info');
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const upsertEvent = useCallback(
    (item: EventRecord) => {
      if (!guardPermission('manage_content', 'edit events')) return false;
      void (async () => {
        const res = await apiRequest<{ record: EventRecord }>(
          `/api/admin/content/events/${encodeURIComponent(item.id)}`,
          { method: 'PUT', body: item }
        );
        if (!res.ok || !res.data?.record) {
          notify('Save failed', res.error ?? 'Could not save event.', 'error');
          return;
        }
        const record = res.data.record;
        setDb((prev) => {
          const exists = prev.events.some((e) => e.id === record.id);
          return {
            ...prev,
            events: exists ? prev.events.map((e) => (e.id === record.id ? record : e)) : [record, ...prev.events],
          };
        });
        notify('Event saved', `"${record.title}" saved as ${record.publishStatus.replace(/_/g, ' ')}.`);
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const deleteEvent = useCallback(
    (id: string) => {
      if (!guardPermission('delete_content', 'delete events')) return false;
      void (async () => {
        const res = await apiRequest(`/api/admin/content/events/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (!res.ok) {
          notify('Delete failed', res.error, 'error');
          return;
        }
        setDb((prev) => ({ ...prev, events: prev.events.filter((e) => e.id !== id) }));
        notify('Event deleted', undefined, 'info');
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const upsertGalleryItem = useCallback(
    (item: GalleryItem) => {
      if (!guardPermission('manage_content', 'manage gallery items')) return false;
      if (!isSafeUrl(item.url)) {
        notify('Invalid media URL', 'Please provide a valid https://, root-relative, or image data URL.', 'error');
        return false;
      }
      void (async () => {
        const res = await apiRequest<{ record: GalleryItem }>(
          `/api/admin/content/gallery/${encodeURIComponent(item.id)}`,
          { method: 'PUT', body: item }
        );
        if (!res.ok || !res.data?.record) {
          notify('Save failed', res.error ?? 'Could not save gallery item.', 'error');
          return;
        }
        const record = res.data.record;
        setDb((prev) => {
          const exists = prev.galleryItems.some((g) => g.id === record.id);
          return {
            ...prev,
            galleryItems: exists
              ? prev.galleryItems.map((g) => (g.id === record.id ? record : g))
              : [record, ...prev.galleryItems],
          };
        });
        notify('Gallery updated', `"${record.title}" saved as ${record.status.replace(/_/g, ' ')}.`);
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const deleteGalleryItem = useCallback(
    (id: string) => {
      if (!guardPermission('delete_content', 'delete gallery items')) return false;
      void (async () => {
        const res = await apiRequest(`/api/admin/content/gallery/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (!res.ok) {
          notify('Delete failed', res.error, 'error');
          return;
        }
        setDb((prev) => ({ ...prev, galleryItems: prev.galleryItems.filter((g) => g.id !== id) }));
        notify('Gallery item removed', undefined, 'info');
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const upsertTeamMember = useCallback(
    (item: TeamMember) => {
      if (!guardPermission('manage_content', 'manage team profiles')) return false;
      if (item.photoUrl && !isSafeUrl(item.photoUrl)) {
        notify('Invalid photo URL', 'Profile photo URL must use https://, a root-relative path, or a raster image data URL.', 'error');
        return false;
      }
      void (async () => {
        const res = await apiRequest<{ record: TeamMember }>(
          `/api/admin/content/team/${encodeURIComponent(item.id)}`,
          { method: 'PUT', body: item }
        );
        if (!res.ok || !res.data?.record) {
          notify('Save failed', res.error ?? 'Could not save team profile.', 'error');
          return;
        }
        const record = res.data.record;
        setDb((prev) => {
          const exists = prev.teamMembers.some((t) => t.id === record.id);
          return {
            ...prev,
            teamMembers: exists
              ? prev.teamMembers.map((t) => (t.id === record.id ? record : t))
              : [...prev.teamMembers, record],
          };
        });
        notify('Team profile saved', `"${record.name}" updated.`);
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const deleteTeamMember = useCallback(
    (id: string) => {
      if (!guardPermission('delete_content', 'delete team profiles')) return false;
      void (async () => {
        const res = await apiRequest(`/api/admin/content/team/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (!res.ok) {
          notify('Delete failed', res.error, 'error');
          return;
        }
        setDb((prev) => ({ ...prev, teamMembers: prev.teamMembers.filter((t) => t.id !== id) }));
        notify('Team profile deleted', undefined, 'info');
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const upsertWorkArea = useCallback(
    (item: WorkAreaInfo) => {
      if (!guardPermission('manage_content', 'manage focus areas')) return false;
      void (async () => {
        const res = await apiRequest<{ record: WorkAreaInfo }>(
          `/api/admin/content/work-areas/${encodeURIComponent(item.slug)}`,
          { method: 'PUT', body: item }
        );
        if (!res.ok || !res.data?.record) {
          notify('Save failed', res.error ?? 'Could not save focus area.', 'error');
          return;
        }
        const record = res.data.record;
        setDb((prev) => {
          const exists = prev.workAreas.some((w) => w.slug === record.slug);
          return {
            ...prev,
            workAreas: exists
              ? prev.workAreas.map((w) => (w.slug === record.slug ? record : w))
              : [...prev.workAreas, record],
          };
        });
        notify('Focus area saved', `"${record.title}" updated.`);
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const deleteWorkArea = useCallback(
    (slug: string) => {
      if (!guardPermission('delete_content', 'delete focus areas')) return false;
      void (async () => {
        const res = await apiRequest(`/api/admin/content/work-areas/${encodeURIComponent(slug)}`, { method: 'DELETE' });
        if (!res.ok) {
          notify('Delete failed', res.error, 'error');
          return;
        }
        setDb((prev) => ({ ...prev, workAreas: prev.workAreas.filter((w) => w.slug !== slug) }));
        notify('Focus area deleted', undefined, 'info');
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const upsertNavigationItem = useCallback(
    (item: NavigationItem) => {
      if (!guardPermission('manage_settings', 'manage navigation menus')) return false;
      void (async () => {
        const res = await apiRequest<{ record: NavigationItem }>(
          `/api/admin/content/navigation/${encodeURIComponent(item.id)}`,
          { method: 'PUT', body: item }
        );
        if (!res.ok || !res.data?.record) {
          notify('Save failed', res.error ?? 'Could not save navigation item.', 'error');
          return;
        }
        const record = res.data.record;
        setDb((prev) => {
          const exists = prev.navigation.some((n) => n.id === record.id);
          const next = exists
            ? prev.navigation.map((n) => (n.id === record.id ? record : n))
            : [...prev.navigation, record];
          next.sort((a, b) => a.menuLocation.localeCompare(b.menuLocation) || a.sortOrder - b.sortOrder);
          return { ...prev, navigation: next };
        });
        notify('Navigation item saved', `"${record.label}" updated.`);
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const deleteNavigationItem = useCallback(
    (id: string) => {
      if (!guardPermission('manage_settings', 'delete navigation items')) return false;
      void (async () => {
        const res = await apiRequest(`/api/admin/content/navigation/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (!res.ok) {
          notify('Delete failed', res.error, 'error');
          return;
        }
        setDb((prev) => ({
          ...prev,
          navigation: prev.navigation.filter((n) => n.id !== id && n.parentId !== id),
        }));
        notify('Navigation item deleted', undefined, 'info');
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const upsertFaq = useCallback(
    (item: FaqItem) => {
      if (!guardPermission('manage_content', 'manage FAQs')) return false;
      void (async () => {
        const res = await apiRequest<{ record: FaqItem }>(
          `/api/admin/content/faqs/${encodeURIComponent(item.id)}`,
          { method: 'PUT', body: item }
        );
        if (!res.ok || !res.data?.record) {
          notify('Save failed', res.error ?? 'Could not save FAQ.', 'error');
          return;
        }
        const record = res.data.record;
        setDb((prev) => {
          const exists = prev.faqs.some((f) => f.id === record.id);
          return {
            ...prev,
            faqs: exists ? prev.faqs.map((f) => (f.id === record.id ? record : f)) : [...prev.faqs, record],
          };
        });
        notify('FAQ saved');
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const deleteFaq = useCallback(
    (id: string) => {
      if (!guardPermission('delete_content', 'delete FAQs')) return false;
      void (async () => {
        const res = await apiRequest(`/api/admin/content/faqs/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (!res.ok) {
          notify('Delete failed', res.error, 'error');
          return;
        }
        setDb((prev) => ({ ...prev, faqs: prev.faqs.filter((f) => f.id !== id) }));
        notify('FAQ deleted', undefined, 'info');
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const markNotificationRead = useCallback(
    (id: string) => {
      void (async () => {
        const res = await apiRequest(`/api/admin/notifications/${encodeURIComponent(id)}/read`, { method: 'PATCH' });
        if (!res.ok) {
          notify('Update failed', res.error, 'error');
          return;
        }
        setDb((prev) => ({
          ...prev,
          notifications: prev.notifications.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
        }));
      })();
      return true;
    },
    [notify]
  );

  const markAllNotificationsRead = useCallback(() => {
    void (async () => {
      const res = await apiRequest<{ ok: boolean; updatedCount?: number }>(
        '/api/admin/notifications/read-all',
        { method: 'PATCH' }
      );
      if (!res.ok) {
        notify('Update failed', res.error, 'error');
        return;
      }
      setDb((prev) => ({
        ...prev,
        notifications: prev.notifications.map((n) => ({ ...n, isRead: true })),
      }));
      notify('Notifications cleared', 'All alerts marked as read.');
    })();
    return true;
  }, [notify]);

  const deleteNotification = useCallback(
    (id: string) => {
      if (!guardPermission('manage_settings', 'delete notifications')) return false;
      void (async () => {
        const res = await apiRequest(`/api/admin/notifications/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (!res.ok) {
          notify('Delete failed', res.error, 'error');
          return;
        }
        setDb((prev) => ({
          ...prev,
          notifications: prev.notifications.filter((n) => n.id !== id),
        }));
        notify('Notification deleted', undefined, 'info');
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const addMediaAsset = useCallback(
    (asset: MediaAsset) => {
      if (!guardPermission('manage_content', 'upload media')) return false;
      if (!isSafeUrl(asset.url)) {
        notify('Invalid media URL', 'Media asset URL must use https://, a root-relative path, or an allowed image/PDF data URL.', 'error');
        return false;
      }
      void (async () => {
        const res = await apiRequest<{ record: MediaAsset }>(
          `/api/admin/content/media/${encodeURIComponent(asset.id)}`,
          { method: 'PUT', body: asset }
        );
        if (!res.ok || !res.data?.record) {
          notify('Upload failed', res.error ?? 'Could not store media file.', 'error');
          return;
        }
        const record = res.data.record;
        setDb((prev) => ({ ...prev, mediaAssets: [record, ...prev.mediaAssets] }));
        notify('Media uploaded', `"${record.title}" saved to the server library.`);
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const updateMediaAsset = useCallback(
    (asset: MediaAsset) => {
      if (!guardPermission('manage_content', 'update media metadata')) return false;
      if (!isSafeUrl(asset.url)) {
        notify('Invalid media URL', 'Media asset URL must use https://, a root-relative path, or an allowed image/PDF data URL.', 'error');
        return false;
      }
      void (async () => {
        const res = await apiRequest<{ record: MediaAsset }>(
          `/api/admin/content/media/${encodeURIComponent(asset.id)}`,
          { method: 'PUT', body: asset }
        );
        if (!res.ok || !res.data?.record) {
          notify('Update failed', res.error ?? 'Could not update media asset.', 'error');
          return;
        }
        const record = res.data.record;
        setDb((prev) => ({
          ...prev,
          mediaAssets: prev.mediaAssets.map((m) => (m.id === record.id ? record : m)),
        }));
        notify('Media updated', `"${record.title}" metadata saved.`);
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const deleteMediaAsset = useCallback(
    (id: string) => {
      if (!guardPermission('delete_content', 'delete media')) return false;
      void (async () => {
        const res = await apiRequest(`/api/admin/content/media/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (!res.ok) {
          notify('Delete failed', res.error, 'error');
          return;
        }
        setDb((prev) => ({ ...prev, mediaAssets: prev.mediaAssets.filter((m) => m.id !== id) }));
        notify('Media deleted', undefined, 'info');
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const updateContactMessage = useCallback(
    (id: string, patch: Partial<ContactMessage>) => {
      if (!guardPermission('manage_inquiries', 'update contact messages')) return false;
      void (async () => {
        const res = await apiRequest<{ record: ContactMessage }>(
          `/api/admin/content/messages/${encodeURIComponent(id)}`,
          { method: 'PATCH', body: patch }
        );
        if (!res.ok || !res.data?.record) {
          notify('Update failed', res.error, 'error');
          return;
        }
        const record = res.data.record;
        setDb((prev) => ({
          ...prev,
          contactMessages: prev.contactMessages.map((m) => (m.id === record.id ? record : m)),
        }));
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const deleteContactMessage = useCallback(
    (id: string) => {
      if (
        !guardPermission('manage_inquiries', 'delete contact messages') ||
        !guardPermission('delete_content', 'delete contact messages')
      ) {
        return false;
      }
      void (async () => {
        const res = await apiRequest(`/api/admin/content/messages/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (!res.ok) {
          notify('Delete failed', res.error, 'error');
          return;
        }
        setDb((prev) => ({ ...prev, contactMessages: prev.contactMessages.filter((m) => m.id !== id) }));
        notify('Message deleted', undefined, 'info');
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const updateInquiry = useCallback(
    (id: string, patch: Partial<PartnershipInquiry>) => {
      if (!guardPermission('manage_inquiries', 'manage partnership inquiries')) return false;
      void (async () => {
        const res = await apiRequest<{ record: PartnershipInquiry }>(
          `/api/admin/content/inquiries/${encodeURIComponent(id)}`,
          { method: 'PATCH', body: patch }
        );
        if (!res.ok || !res.data?.record) {
          notify('Update failed', res.error, 'error');
          return;
        }
        const record = res.data.record;
        setDb((prev) => ({
          ...prev,
          partnershipInquiries: prev.partnershipInquiries.map((i) => (i.id === record.id ? record : i)),
        }));
        notify('Inquiry updated');
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const deleteInquiry = useCallback(
    (id: string) => {
      if (
        !guardPermission('manage_inquiries', 'delete partnership inquiries') ||
        !guardPermission('delete_content', 'delete partnership inquiries')
      ) {
        return false;
      }
      void (async () => {
        const res = await apiRequest(`/api/admin/content/inquiries/${encodeURIComponent(id)}`, { method: 'DELETE' });
        if (!res.ok) {
          notify('Delete failed', res.error, 'error');
          return;
        }
        setDb((prev) => ({
          ...prev,
          partnershipInquiries: prev.partnershipInquiries.filter((i) => i.id !== id),
        }));
        notify('Inquiry deleted', undefined, 'info');
      })();
      return true;
    },
    [guardPermission, notify]
  );

  const createStaffUser = useCallback(
    async (input: {
      fullName: string;
      email: string;
      title: string;
      role: UserRole;
      password: string;
    }) => {
      const res = await apiRequest('/api/admin/users', {
        method: 'POST',
        body: {
          fullName: input.fullName,
          email: input.email,
          position: input.title,
          role: input.role,
          password: input.password,
        },
      });
      if (!res.ok) return { ok: false, error: res.error };
      notify('User added', `${input.fullName} added via server user management.`);
      void refreshContent();
      return { ok: true };
    },
    [notify, refreshContent]
  );

  const updateUserRole = useCallback(
    (id: string, role: UserRole, active: boolean) => {
      void (async () => {
        const res = await apiRequest(`/api/admin/users/${encodeURIComponent(id)}/role`, {
          method: 'PATCH',
          body: { role },
        });
        if (!res.ok) {
          notify('Update failed', res.error, 'error');
          return;
        }
        const statusRes = await apiRequest(`/api/admin/users/${encodeURIComponent(id)}/status`, {
          method: 'PATCH',
          body: { status: active ? 'active' : 'deactivated' },
        });
        if (!statusRes.ok) {
          notify('Status update failed', statusRes.error, 'error');
          return;
        }
        notify('Permissions updated');
        void refreshContent();
      })();
      return true;
    },
    [notify, refreshContent]
  );

  const updateSiteSettings = useCallback(
    async (settings: SiteSettings): Promise<{ ok: boolean; error?: string }> => {
      if (!guardPermission('manage_settings', 'update site settings')) {
        return { ok: false, error: 'You do not have permission to update Site Settings.' };
      }
      if (settings.website && !isSafeUrl(settings.website)) {
        const msg = 'Website URL must start with https:// or http://.';
        notify('Invalid website URL', msg, 'error');
        return { ok: false, error: msg };
      }
      if (settings.socialLinks?.facebook && !isSafeUrl(settings.socialLinks.facebook)) {
        const msg = 'Social URL must start with https:// or http://.';
        notify('Invalid Facebook URL', msg, 'error');
        return { ok: false, error: msg };
      }
      const trimmedEmail = settings.email.trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail) || trimmedEmail.length > 254) {
        const msg = 'Please provide a valid institutional email address.';
        notify('Invalid email address', msg, 'error');
        return { ok: false, error: msg };
      }

      const res = await apiRequest<{ siteSettings: SiteSettings; message?: string }>(
        '/api/admin/settings',
        {
          method: 'PATCH',
          body: {
            institutionName: settings.institutionName.trim().slice(0, 160),
            shortName: settings.shortName.trim().slice(0, 80),
            tagline: settings.tagline.trim().slice(0, 160),
            location: settings.location.trim().slice(0, 120),
            email: trimmedEmail,
            phone: settings.phone.trim().slice(0, 40),
            website: settings.website.trim().slice(0, 254),
            footerDescription: settings.footerDescription.trim().slice(0, 500),
            socialLinks: {
              twitter: settings.socialLinks?.twitter?.trim().slice(0, 300) ?? '',
              linkedin: settings.socialLinks?.linkedin?.trim().slice(0, 300) ?? '',
              facebook: settings.socialLinks?.facebook?.trim().slice(0, 300) ?? '',
              youtube: settings.socialLinks?.youtube?.trim().slice(0, 300) ?? '',
            },
          },
        }
      );

      if (!res.ok || !res.data?.siteSettings) {
        const msg = res.error ?? 'Failed to save institutional site settings.';
        notify('Save failed', msg, 'error');
        return { ok: false, error: msg };
      }

      applyServerSiteSettings(res.data.siteSettings);
      notify('Settings saved', 'Public website branding and contact details updated.');
      return { ok: true };
    },
    [applyServerSiteSettings, guardPermission, notify]
  );

  const uploadSiteLogo = useCallback(
    async (dataUrl: string) => {
      if (!guardPermission('manage_settings', 'upload institutional logo')) {
        return { ok: false, error: 'You do not have permission to update the institutional logo.' };
      }
      const res = await apiRequest<{ siteSettings: SiteSettings; message: string }>(
        '/api/admin/settings/logo',
        { method: 'POST', body: { dataUrl } }
      );
      if (!res.ok || !res.data?.siteSettings) {
        const msg = res.error ?? 'Failed to upload institutional logo.';
        notify('Logo upload failed', msg, 'error');
        return { ok: false, error: msg };
      }
      applyServerSiteSettings(res.data.siteSettings);
      notify('Logo saved', res.data.message);
      return { ok: true, siteSettings: res.data.siteSettings, message: res.data.message };
    },
    [applyServerSiteSettings, guardPermission, notify]
  );

  const removeSiteLogo = useCallback(async () => {
    if (!guardPermission('manage_settings', 'remove institutional logo')) {
      return { ok: false, error: 'You do not have permission to remove the institutional logo.' };
    }
    const res = await apiRequest<{ siteSettings: SiteSettings; message: string }>(
      '/api/admin/settings/logo',
      { method: 'DELETE' }
    );
    if (!res.ok || !res.data?.siteSettings) {
      const msg = res.error ?? 'Failed to remove institutional logo.';
      notify('Logo removal failed', msg, 'error');
      return { ok: false, error: msg };
    }
    applyServerSiteSettings(res.data.siteSettings);
    notify('Logo removed', res.data.message, 'info');
    return { ok: true, siteSettings: res.data.siteSettings, message: res.data.message };
  }, [applyServerSiteSettings, guardPermission, notify]);

  const createDatabaseBackup = useCallback(async () => {
    if (!guardPermission('manage_settings', 'create database backups')) {
      return { ok: false, error: 'Only Super Administrators can create database backups.' };
    }
    const res = await apiRequest<{ backup: { fileName: string; sizeBytes: number } }>(
      '/api/admin/backups',
      { method: 'POST' }
    );
    if (!res.ok || !res.data?.backup) {
      const msg = res.error ?? 'Backup failed.';
      notify('Backup failed', msg, 'error');
      return { ok: false, error: msg };
    }
    notify('Backup created', `${res.data.backup.fileName} saved securely on the server.`);
    return {
      ok: true,
      fileName: res.data.backup.fileName,
      sizeBytes: res.data.backup.sizeBytes,
    };
  }, [guardPermission, notify]);

  const resetDemoContent = useCallback(() => {
    if (!guardPermission('manage_settings', 'restore baseline content')) return;
    void (async () => {
      const res = await apiRequest<{ ok: boolean; data?: Partial<PlatformDatabase> }>(
        '/api/admin/content/restore-baseline',
        { method: 'POST' }
      );
      if (!res.ok) {
        notify('Restore failed', res.error, 'error');
        return;
      }
      await refreshContent();
      notify('Baseline checked', 'Missing baseline records were restored in the database without overwriting your edits.', 'info');
    })();
  }, [guardPermission, notify, refreshContent]);

  const value: PlatformContextValue = useMemo(
    () => ({
      db,
      loadingContent,
      contentError,
      refreshContent,
      currentUser,
      needsAdminSetup,
      toasts,
      dismissToast,
      notify,
      can,
      setupSuperAdmin,
      login,
      logout,
      submitContactMessage,
      submitPartnershipInquiry,
      upsertPage,
      deletePage,
      upsertResearch,
      deleteResearch,
      upsertPublication,
      deletePublication,
      upsertProgram,
      deleteProgram,
      upsertNews,
      deleteNews,
      upsertEvent,
      deleteEvent,
      upsertGalleryItem,
      deleteGalleryItem,
      upsertTeamMember,
      deleteTeamMember,
      upsertWorkArea,
      deleteWorkArea,
      upsertNavigationItem,
      deleteNavigationItem,
      upsertFaq,
      deleteFaq,
      markNotificationRead,
      markAllNotificationsRead,
      deleteNotification,
      addMediaAsset,
      updateMediaAsset,
      deleteMediaAsset,
      updateContactMessage,
      deleteContactMessage,
      updateInquiry,
      deleteInquiry,
      createStaffUser,
      updateUserRole,
      refreshSiteSettings,
      updateSiteSettings,
      uploadSiteLogo,
      removeSiteLogo,
      createDatabaseBackup,
      resetDemoContent,
    }),
    [
      db,
      loadingContent,
      contentError,
      refreshContent,
      currentUser,
      needsAdminSetup,
      toasts,
      dismissToast,
      notify,
      can,
      setupSuperAdmin,
      login,
      logout,
      submitContactMessage,
      submitPartnershipInquiry,
      upsertPage,
      deletePage,
      upsertResearch,
      deleteResearch,
      upsertPublication,
      deletePublication,
      upsertProgram,
      deleteProgram,
      upsertNews,
      deleteNews,
      upsertEvent,
      deleteEvent,
      upsertGalleryItem,
      deleteGalleryItem,
      upsertTeamMember,
      deleteTeamMember,
      upsertWorkArea,
      deleteWorkArea,
      upsertNavigationItem,
      deleteNavigationItem,
      upsertFaq,
      deleteFaq,
      markNotificationRead,
      markAllNotificationsRead,
      deleteNotification,
      addMediaAsset,
      updateMediaAsset,
      deleteMediaAsset,
      updateContactMessage,
      deleteContactMessage,
      updateInquiry,
      deleteInquiry,
      createStaffUser,
      updateUserRole,
      refreshSiteSettings,
      updateSiteSettings,
      uploadSiteLogo,
      removeSiteLogo,
      createDatabaseBackup,
      resetDemoContent,
    ]
  );

  return (
    <PlatformContext.Provider value={value}>
      {children}
      {/* Accessible Toast Stack */}
      <div
        aria-live="polite"
        aria-atomic="true"
        className="fixed bottom-4 right-4 z-[100] flex flex-col gap-2 w-full max-w-sm pointer-events-none px-4 sm:px-0"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            role="status"
            className={`pointer-events-auto rounded-md border px-4 py-3 shadow-lg flex items-start justify-between gap-3 bg-surface ${
              t.tone === 'error'
                ? 'border-status-danger/40 text-status-danger'
                : t.tone === 'info'
                ? 'border-brand-green/50 text-brand-green'
                : 'border-brand-green/35 text-ink'
            }`}
          >
            <div className="min-w-0">
              <p className="text-sm font-semibold">{t.title}</p>
              {t.description && (
                <p className="text-xs text-ink-muted mt-0.5">{t.description}</p>
              )}
            </div>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
              className="text-xs text-ink-subtle hover:text-ink cursor-pointer shrink-0"
            >
              Close
            </button>
          </div>
        ))}
      </div>
    </PlatformContext.Provider>
  );
}

export function usePlatform() {
  const ctx = useContext(PlatformContext);
  if (!ctx) {
    throw new Error('usePlatform must be used within PlatformProvider');
  }
  return ctx;
}
