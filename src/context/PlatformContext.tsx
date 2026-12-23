import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { INITIAL_DATABASE } from '../data/initialDatabase';
import type {
  AuditLog,
  ContactMessage,
  EventRecord,
  GalleryItem,
  MediaAsset,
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
} from '../types/platform';
import {
  generateId,
  isSafeUrl,
} from '../utils/security';
import { useAuth } from './AuthContext';
import { apiRequest } from '../services/api';

const DB_STORAGE_KEY = 'xaladhalay_enterprise_db_v2';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'error' | 'info';
}



function loadDatabase(): PlatformDatabase {
  try {
    const raw = localStorage.getItem(DB_STORAGE_KEY);
    if (!raw) return INITIAL_DATABASE;
    const parsed = JSON.parse(raw) as Partial<PlatformDatabase>;
    return {
      ...INITIAL_DATABASE,
      ...parsed,
      siteSettings: {
        ...INITIAL_DATABASE.siteSettings,
        ...(parsed.siteSettings ?? {}),
        socialLinks: {
          ...INITIAL_DATABASE.siteSettings.socialLinks,
          ...(parsed.siteSettings?.socialLinks ?? {}),
          facebook:
            parsed.siteSettings?.socialLinks?.facebook ||
            INITIAL_DATABASE.siteSettings.socialLinks.facebook,
        },
      },
    };
  } catch {
    return INITIAL_DATABASE;
  }
}

export type Permission =
  | 'manage_users'
  | 'manage_settings'
  | 'view_audit_logs'
  | 'publish_content'
  | 'delete_content'
  | 'manage_inquiries'
  | 'manage_content';

const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  super_admin: [
    'manage_users',
    'manage_settings',
    'view_audit_logs',
    'publish_content',
    'delete_content',
    'manage_inquiries',
    'manage_content',
  ],
  admin: [
    'manage_users',
    'publish_content',
    'delete_content',
    'manage_inquiries',
    'manage_content',
  ],
  editor: [
    'publish_content',
    'delete_content',
    'manage_inquiries',
    'manage_content',
  ],
  contributor: ['manage_content'],
  user: [],
};

interface PlatformContextValue {
  db: PlatformDatabase;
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

  // Public submissions
  submitContactMessage: (msg: Omit<ContactMessage, 'id' | 'read' | 'archived' | 'submittedAt'>) => void;
  submitPartnershipInquiry: (
    inq: Omit<PartnershipInquiry, 'id' | 'submittedAt' | 'status' | 'internalNotes'>
  ) => void;

  // Generic CMS mutations (RBAC + Audit Logged)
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
  resetDemoContent: () => void;
}

const PlatformContext = createContext<PlatformContextValue | null>(null);

export function PlatformProvider({ children }: { children: React.ReactNode }) {
  const auth = useAuth();
  const [db, setDb] = useState<PlatformDatabase>(loadDatabase);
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

  useEffect(() => {
    const persist = () => {
      try {
        localStorage.setItem(DB_STORAGE_KEY, JSON.stringify(db));
      } catch {
        // Storage quota guard
      }
    };
    const win = globalThis as typeof globalThis & {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
      cancelIdleCallback?: (id: number) => void;
    };
    if (typeof win.requestIdleCallback === 'function') {
      const id = win.requestIdleCallback(persist, { timeout: 1000 });
      return () => win.cancelIdleCallback?.(id);
    }
    const timer = globalThis.setTimeout(persist, 150);
    return () => globalThis.clearTimeout(timer);
  }, [db]);

  const applyServerSiteSettings = useCallback((next: SiteSettings) => {
    setDb((prev) => ({
      ...prev,
      siteSettings: next,
    }));
    try {
      const iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
      if (iconLink && next.logoUrl && isSafeUrl(next.logoUrl)) {
        iconLink.href = next.logoUrl;
      }
    } catch {
      // Ignore DOM access issues
    }
  }, []);

  const refreshSiteSettings = useCallback(async () => {
    try {
      const res = await apiRequest<{ siteSettings: SiteSettings }>('/api/settings');
      if (res.ok && res.data?.siteSettings) {
        applyServerSiteSettings(res.data.siteSettings);
      }
    } catch {
      // Leave current state intact if backend is temporarily unreachable
    }
  }, [applyServerSiteSettings]);

  useEffect(() => {
    void refreshSiteSettings();
  }, [refreshSiteSettings]);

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
      return auth.hasPermission(permission) || ROLE_PERMISSIONS[auth.user.role]?.includes(permission) && auth.user.role === 'super_admin';
    },
    [auth]
  );

  const appendAudit = useCallback(
    (
      prev: PlatformDatabase,
      action: AuditLog['action'],
      entityType: string,
      summary: string,
      entityId?: string,
      actorOverride?: SafeUser
    ): AuditLog[] => {
      const actor = actorOverride ?? currentUser;
      const entry: AuditLog = {
        id: generateId('aud'),
        timestamp: new Date().toISOString(),
        actorId: actor?.id ?? 'public',
        actorName: actor?.fullName ?? 'Public Visitor',
        actorRole: actor?.role ?? 'contributor',
        action,
        entityType,
        entityId,
        summary,
      };
      return [entry, ...prev.auditLogs].slice(0, 200);
    },
    [currentUser]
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

  const submitContactMessage = useCallback(
    (msg: Omit<ContactMessage, 'id' | 'read' | 'archived' | 'submittedAt'>) => {
      // Explicit allowlist & length clamp (prevents mass assignment & storage abuse)
      const entry: ContactMessage = {
        id: generateId('msg'),
        senderName: String(msg.senderName ?? '').trim().slice(0, 120),
        email: String(msg.email ?? '').trim().toLowerCase().slice(0, 254),
        subject: String(msg.subject ?? '').trim().slice(0, 200),
        message: String(msg.message ?? '').trim().slice(0, 5000),
        read: false,
        archived: false,
        submittedAt: new Date().toISOString(),
      };
      setDb((prev) => ({
        ...prev,
        contactMessages: [entry, ...prev.contactMessages],
        auditLogs: appendAudit(
          prev,
          'create',
          'contact_message',
          `New contact message received from ${entry.senderName}`,
          entry.id
        ),
      }));
      notify('Message sent', 'Thank you for contacting Xaladhalay Institute.');
    },
    [appendAudit, notify]
  );

  const submitPartnershipInquiry = useCallback(
    (
      inq: Omit<PartnershipInquiry, 'id' | 'submittedAt' | 'status' | 'internalNotes'>
    ) => {
      // Explicit allowlist & length clamp (prevents mass assignment & storage abuse)
      const entry: PartnershipInquiry = {
        id: generateId('inq'),
        organization: String(inq.organization ?? '').trim().slice(0, 160),
        contactPerson: String(inq.contactPerson ?? '').trim().slice(0, 120),
        email: String(inq.email ?? '').trim().toLowerCase().slice(0, 254),
        inquiryType: inq.inquiryType,
        message: String(inq.message ?? '').trim().slice(0, 5000),
        submittedAt: new Date().toISOString(),
        status: 'new',
        internalNotes: '',
      };
      setDb((prev) => ({
        ...prev,
        partnershipInquiries: [entry, ...prev.partnershipInquiries],
        auditLogs: appendAudit(
          prev,
          'create',
          'partnership_inquiry',
          `Partnership inquiry received from ${entry.organization}`,
          entry.id
        ),
      }));
      notify('Inquiry submitted', 'Your partnership proposal has been recorded.');
    },
    [appendAudit, notify]
  );

  const upsertPage = useCallback(
    (page: PageRecord) => {
      if (!guardPermission('manage_content', 'edit pages')) return false;
      if (page.featuredImage && !isSafeUrl(page.featuredImage)) {
        notify('Invalid image URL', 'Featured image URL must use https://, a root-relative path, or a raster image data URL.', 'error');
        return false;
      }
      const effectiveStatus =
        page.status === 'published' && !can('publish_content') ? 'in_review' : page.status;
      const record = { ...page, status: effectiveStatus, updatedAt: new Date().toISOString(), updatedBy: currentUser!.fullName };
      setDb((prev) => {
        const exists = prev.pages.some((p) => p.id === record.id);
        return {
          ...prev,
          pages: exists
            ? prev.pages.map((p) => (p.id === record.id ? record : p))
            : [record, ...prev.pages],
          auditLogs: appendAudit(
            prev,
            effectiveStatus === 'published' ? 'publish' : exists ? 'update' : 'create',
            'page',
            `${exists ? 'Updated' : 'Created'} page "${record.title}" (${effectiveStatus})`,
            record.id
          ),
        };
      });
      notify('Page saved', `"${record.title}" saved as ${effectiveStatus.replace(/_/g, ' ')}.`);
      return true;
    },
    [appendAudit, can, currentUser, guardPermission, notify]
  );

  const deletePage = useCallback(
    (id: string) => {
      if (!guardPermission('delete_content', 'delete pages')) return false;
      setDb((prev) => {
        const target = prev.pages.find((p) => p.id === id);
        return {
          ...prev,
          pages: prev.pages.filter((p) => p.id !== id),
          auditLogs: appendAudit(prev, 'delete', 'page', `Deleted page "${target?.title ?? id}"`, id),
        };
      });
      notify('Page deleted', undefined, 'info');
      return true;
    },
    [appendAudit, guardPermission, notify]
  );

  const upsertResearch = useCallback(
    (item: ResearchProject) => {
      if (!guardPermission('manage_content', 'edit research projects')) return false;
      if (item.imageUrl && !isSafeUrl(item.imageUrl)) {
        notify('Invalid image URL', 'Project image URL must use https://, a root-relative path, or a raster image data URL.', 'error');
        return false;
      }
      const effectivePublish =
        item.publishStatus === 'published' && !can('publish_content')
          ? 'in_review'
          : item.publishStatus;
      const record: ResearchProject = {
        ...item,
        publishStatus: effectivePublish,
        updatedAt: new Date().toISOString(),
        authorId: item.authorId ?? currentUser!.id,
      };
      setDb((prev) => {
        const exists = prev.researchProjects.some((r) => r.id === record.id);
        return {
          ...prev,
          researchProjects: exists
            ? prev.researchProjects.map((r) => (r.id === record.id ? record : r))
            : [record, ...prev.researchProjects],
          auditLogs: appendAudit(
            prev,
            effectivePublish === 'published' ? 'publish' : exists ? 'update' : 'create',
            'research_project',
            `${exists ? 'Updated' : 'Created'} research "${record.title}"`,
            record.id
          ),
        };
      });
      notify('Research saved', `"${record.title}" has been saved.`);
      return true;
    },
    [appendAudit, can, currentUser, guardPermission, notify]
  );

  const deleteResearch = useCallback(
    (id: string) => {
      if (!guardPermission('delete_content', 'delete research projects')) return false;
      setDb((prev) => {
        const target = prev.researchProjects.find((r) => r.id === id);
        return {
          ...prev,
          researchProjects: prev.researchProjects.filter((r) => r.id !== id),
          auditLogs: appendAudit(
            prev,
            'delete',
            'research_project',
            `Deleted research "${target?.title ?? id}"`,
            id
          ),
        };
      });
      notify('Research deleted', undefined, 'info');
      return true;
    },
    [appendAudit, guardPermission, notify]
  );

  const upsertPublication = useCallback(
    (item: Publication) => {
      if (!guardPermission('manage_content', 'edit publications')) return false;
      if (item.pdfUrl && !isSafeUrl(item.pdfUrl)) {
        notify('Invalid document URL', 'PDF URL must use https://, a root-relative path, or a PDF data URL.', 'error');
        return false;
      }
      const effectiveStatus =
        item.status === 'published' && !can('publish_content') ? 'in_review' : item.status;
      const record: Publication = {
        ...item,
        status: effectiveStatus,
        updatedAt: new Date().toISOString(),
        authorId: item.authorId ?? currentUser!.id,
      };
      setDb((prev) => {
        const exists = prev.publications.some((p) => p.id === record.id);
        return {
          ...prev,
          publications: exists
            ? prev.publications.map((p) => (p.id === record.id ? record : p))
            : [record, ...prev.publications],
          auditLogs: appendAudit(
            prev,
            effectiveStatus === 'published' ? 'publish' : exists ? 'update' : 'create',
            'publication',
            `${exists ? 'Updated' : 'Created'} publication "${record.title}"`,
            record.id
          ),
        };
      });
      notify('Publication saved', `"${record.title}" has been updated.`);
      return true;
    },
    [appendAudit, can, currentUser, guardPermission, notify]
  );

  const deletePublication = useCallback(
    (id: string) => {
      if (!guardPermission('delete_content', 'delete publications')) return false;
      setDb((prev) => {
        const target = prev.publications.find((p) => p.id === id);
        return {
          ...prev,
          publications: prev.publications.filter((p) => p.id !== id),
          auditLogs: appendAudit(
            prev,
            'delete',
            'publication',
            `Deleted publication "${target?.title ?? id}"`,
            id
          ),
        };
      });
      notify('Publication deleted', undefined, 'info');
      return true;
    },
    [appendAudit, guardPermission, notify]
  );

  const upsertProgram = useCallback(
    (item: ProgramRecord) => {
      if (!guardPermission('manage_content', 'edit programs')) return false;
      if (item.imageUrl && !isSafeUrl(item.imageUrl)) {
        notify('Invalid image URL', 'Program image URL must use https://, a root-relative path, or a raster image data URL.', 'error');
        return false;
      }
      const effectiveStatus =
        item.publishStatus === 'published' && !can('publish_content')
          ? 'in_review'
          : item.publishStatus;
      const record = { ...item, publishStatus: effectiveStatus, updatedAt: new Date().toISOString() };
      setDb((prev) => {
        const exists = prev.programs.some((p) => p.id === record.id);
        return {
          ...prev,
          programs: exists
            ? prev.programs.map((p) => (p.id === record.id ? record : p))
            : [record, ...prev.programs],
          auditLogs: appendAudit(
            prev,
            exists ? 'update' : 'create',
            'program',
            `${exists ? 'Updated' : 'Created'} program "${record.title}"`,
            record.id
          ),
        };
      });
      notify('Program saved', `"${record.title}" saved.`);
      return true;
    },
    [appendAudit, can, guardPermission, notify]
  );

  const deleteProgram = useCallback(
    (id: string) => {
      if (!guardPermission('delete_content', 'delete programs')) return false;
      setDb((prev) => {
        const target = prev.programs.find((p) => p.id === id);
        return {
          ...prev,
          programs: prev.programs.filter((p) => p.id !== id),
          auditLogs: appendAudit(prev, 'delete', 'program', `Deleted program "${target?.title ?? id}"`, id),
        };
      });
      notify('Program deleted', undefined, 'info');
      return true;
    },
    [appendAudit, guardPermission, notify]
  );

  const upsertNews = useCallback(
    (item: NewsArticle) => {
      if (!guardPermission('manage_content', 'edit news articles')) return false;
      if (item.featuredImage && !isSafeUrl(item.featuredImage)) {
        notify('Invalid image URL', 'Featured image URL must use https://, a root-relative path, or a raster image data URL.', 'error');
        return false;
      }
      const effectiveStatus =
        item.status === 'published' && !can('publish_content') ? 'in_review' : item.status;
      const record = { ...item, status: effectiveStatus, updatedAt: new Date().toISOString() };
      setDb((prev) => {
        const exists = prev.newsArticles.some((n) => n.id === record.id);
        return {
          ...prev,
          newsArticles: exists
            ? prev.newsArticles.map((n) => (n.id === record.id ? record : n))
            : [record, ...prev.newsArticles],
          auditLogs: appendAudit(
            prev,
            effectiveStatus === 'published' ? 'publish' : exists ? 'update' : 'create',
            'news_article',
            `${exists ? 'Updated' : 'Created'} article "${record.title}"`,
            record.id
          ),
        };
      });
      notify('Article saved', `"${record.title}" saved.`);
      return true;
    },
    [appendAudit, can, guardPermission, notify]
  );

  const deleteNews = useCallback(
    (id: string) => {
      if (!guardPermission('delete_content', 'delete news articles')) return false;
      setDb((prev) => {
        const target = prev.newsArticles.find((n) => n.id === id);
        return {
          ...prev,
          newsArticles: prev.newsArticles.filter((n) => n.id !== id),
          auditLogs: appendAudit(prev, 'delete', 'news_article', `Deleted article "${target?.title ?? id}"`, id),
        };
      });
      notify('Article deleted', undefined, 'info');
      return true;
    },
    [appendAudit, guardPermission, notify]
  );

  const upsertEvent = useCallback(
    (item: EventRecord) => {
      if (!guardPermission('manage_content', 'edit events')) return false;
      const effectivePublish =
        item.publishStatus === 'published' && !can('publish_content')
          ? 'in_review'
          : item.publishStatus;
      const record = { ...item, publishStatus: effectivePublish, updatedAt: new Date().toISOString() };
      setDb((prev) => {
        const exists = prev.events.some((e) => e.id === record.id);
        return {
          ...prev,
          events: exists
            ? prev.events.map((e) => (e.id === record.id ? record : e))
            : [record, ...prev.events],
          auditLogs: appendAudit(
            prev,
            effectivePublish === 'published' ? 'publish' : exists ? 'update' : 'create',
            'event',
            `${exists ? 'Updated' : 'Created'} event "${record.title}" (${effectivePublish})`,
            record.id
          ),
        };
      });
      notify('Event saved', `"${record.title}" saved as ${effectivePublish.replace(/_/g, ' ')}.`);
      return true;
    },
    [appendAudit, can, guardPermission, notify]
  );

  const deleteEvent = useCallback(
    (id: string) => {
      if (!guardPermission('delete_content', 'delete events')) return false;
      setDb((prev) => {
        const target = prev.events.find((e) => e.id === id);
        return {
          ...prev,
          events: prev.events.filter((e) => e.id !== id),
          auditLogs: appendAudit(prev, 'delete', 'event', `Deleted event "${target?.title ?? id}"`, id),
        };
      });
      notify('Event deleted', undefined, 'info');
      return true;
    },
    [appendAudit, guardPermission, notify]
  );

  const upsertGalleryItem = useCallback(
    (item: GalleryItem) => {
      if (!guardPermission('manage_content', 'manage gallery items')) return false;
      if (!isSafeUrl(item.url)) {
        notify('Invalid media URL', 'Please provide a valid https://, root-relative, or image data URL.', 'error');
        return false;
      }
      const effectiveStatus =
        item.status === 'published' && !can('publish_content') ? 'in_review' : item.status;
      const record = { ...item, status: effectiveStatus };
      setDb((prev) => {
        const exists = prev.galleryItems.some((g) => g.id === record.id);
        return {
          ...prev,
          galleryItems: exists
            ? prev.galleryItems.map((g) => (g.id === record.id ? record : g))
            : [record, ...prev.galleryItems],
          auditLogs: appendAudit(
            prev,
            effectiveStatus === 'published' ? 'publish' : exists ? 'update' : 'create',
            'gallery_item',
            `${exists ? 'Updated' : 'Added'} gallery item "${record.title}" (${effectiveStatus})`,
            record.id
          ),
        };
      });
      notify('Gallery updated', `"${record.title}" saved as ${effectiveStatus.replace(/_/g, ' ')}.`);
      return true;
    },
    [appendAudit, can, guardPermission, notify]
  );

  const deleteGalleryItem = useCallback(
    (id: string) => {
      if (!guardPermission('delete_content', 'delete gallery items')) return false;
      setDb((prev) => ({
        ...prev,
        galleryItems: prev.galleryItems.filter((g) => g.id !== id),
        auditLogs: appendAudit(prev, 'delete', 'gallery_item', `Removed gallery item ${id}`, id),
      }));
      notify('Gallery item removed', undefined, 'info');
      return true;
    },
    [appendAudit, guardPermission, notify]
  );

  const upsertTeamMember = useCallback(
    (item: TeamMember) => {
      if (!guardPermission('manage_content', 'manage team profiles')) return false;
      if (item.photoUrl && !isSafeUrl(item.photoUrl)) {
        notify('Invalid photo URL', 'Profile photo URL must use https://, a root-relative path, or a raster image data URL.', 'error');
        return false;
      }
      const effectiveStatus =
        item.status === 'published' && !can('publish_content') ? 'in_review' : item.status;
      const record = { ...item, status: effectiveStatus, updatedAt: new Date().toISOString() };
      setDb((prev) => {
        const exists = prev.teamMembers.some((t) => t.id === record.id);
        return {
          ...prev,
          teamMembers: exists
            ? prev.teamMembers.map((t) => (t.id === record.id ? record : t))
            : [...prev.teamMembers, record],
          auditLogs: appendAudit(
            prev,
            exists ? 'update' : 'create',
            'team_member',
            `${exists ? 'Updated' : 'Added'} team profile "${record.name}"`,
            record.id
          ),
        };
      });
      notify('Team profile saved', `"${record.name}" updated.`);
      return true;
    },
    [appendAudit, can, guardPermission, notify]
  );

  const deleteTeamMember = useCallback(
    (id: string) => {
      if (!guardPermission('delete_content', 'delete team profiles')) return false;
      setDb((prev) => ({
        ...prev,
        teamMembers: prev.teamMembers.filter((t) => t.id !== id),
        auditLogs: appendAudit(prev, 'delete', 'team_member', `Deleted team profile ${id}`, id),
      }));
      notify('Team profile deleted', undefined, 'info');
      return true;
    },
    [appendAudit, guardPermission, notify]
  );

  const addMediaAsset = useCallback(
    (asset: MediaAsset) => {
      if (!guardPermission('manage_content', 'upload media')) return false;
      if (!isSafeUrl(asset.url)) {
        notify('Invalid media URL', 'Media asset URL must use https://, a root-relative path, or an allowed image/PDF data URL.', 'error');
        return false;
      }
      setDb((prev) => ({
        ...prev,
        mediaAssets: [asset, ...prev.mediaAssets],
        auditLogs: appendAudit(
          prev,
          'create',
          'media_asset',
          `Uploaded media asset "${asset.fileName}"`,
          asset.id
        ),
      }));
      notify('Media uploaded', `"${asset.title}" added to the library.`);
      return true;
    },
    [appendAudit, guardPermission, notify]
  );

  const updateMediaAsset = useCallback(
    (asset: MediaAsset) => {
      if (!guardPermission('manage_content', 'update media metadata')) return false;
      if (!isSafeUrl(asset.url)) {
        notify('Invalid media URL', 'Media asset URL must use https://, a root-relative path, or an allowed image/PDF data URL.', 'error');
        return false;
      }
      setDb((prev) => ({
        ...prev,
        mediaAssets: prev.mediaAssets.map((m) => (m.id === asset.id ? asset : m)),
        auditLogs: appendAudit(prev, 'update', 'media_asset', `Updated metadata for "${asset.fileName}"`, asset.id),
      }));
      notify('Media updated', `"${asset.title}" metadata saved.`);
      return true;
    },
    [appendAudit, guardPermission, notify]
  );

  const deleteMediaAsset = useCallback(
    (id: string) => {
      if (!guardPermission('delete_content', 'delete media')) return false;
      setDb((prev) => {
        const target = prev.mediaAssets.find((m) => m.id === id);
        return {
          ...prev,
          mediaAssets: prev.mediaAssets.filter((m) => m.id !== id),
          auditLogs: appendAudit(
            prev,
            'delete',
            'media_asset',
            `Deleted media asset "${target?.fileName ?? id}"`,
            id
          ),
        };
      });
      notify('Media deleted', undefined, 'info');
      return true;
    },
    [appendAudit, guardPermission, notify]
  );

  const updateContactMessage = useCallback(
    (id: string, patch: Partial<ContactMessage>) => {
      if (!guardPermission('manage_inquiries', 'update contact messages')) return false;
      setDb((prev) => ({
        ...prev,
        contactMessages: prev.contactMessages.map((m) =>
          m.id === id
            ? {
                ...m,
                ...(typeof patch.read === 'boolean' ? { read: patch.read } : {}),
                ...(typeof patch.archived === 'boolean' ? { archived: patch.archived } : {}),
              }
            : m
        ),
        auditLogs: appendAudit(prev, 'update', 'contact_message', `Updated message ${id}`, id),
      }));
      return true;
    },
    [appendAudit, guardPermission]
  );

  const deleteContactMessage = useCallback(
    (id: string) => {
      if (
        !guardPermission('manage_inquiries', 'delete contact messages') ||
        !guardPermission('delete_content', 'delete contact messages')
      ) {
        return false;
      }
      setDb((prev) => ({
        ...prev,
        contactMessages: prev.contactMessages.filter((m) => m.id !== id),
        auditLogs: appendAudit(prev, 'delete', 'contact_message', `Deleted message ${id}`, id),
      }));
      notify('Message deleted', undefined, 'info');
      return true;
    },
    [appendAudit, guardPermission, notify]
  );

  const updateInquiry = useCallback(
    (id: string, patch: Partial<PartnershipInquiry>) => {
      if (!guardPermission('manage_inquiries', 'manage partnership inquiries')) return false;
      const allowedStatuses: Array<PartnershipInquiry['status']> = [
        'new',
        'in_review',
        'responded',
        'archived',
      ];
      setDb((prev) => ({
        ...prev,
        partnershipInquiries: prev.partnershipInquiries.map((i) =>
          i.id === id
            ? {
                ...i,
                ...(patch.status && allowedStatuses.includes(patch.status)
                  ? { status: patch.status }
                  : {}),
                ...(typeof patch.internalNotes === 'string'
                  ? { internalNotes: patch.internalNotes.slice(0, 5000) }
                  : {}),
              }
            : i
        ),
        auditLogs: appendAudit(prev, 'update', 'partnership_inquiry', `Updated inquiry ${id}`, id),
      }));
      notify('Inquiry updated');
      return true;
    },
    [appendAudit, guardPermission, notify]
  );

  const deleteInquiry = useCallback(
    (id: string) => {
      if (
        !guardPermission('manage_inquiries', 'delete partnership inquiries') ||
        !guardPermission('delete_content', 'delete partnership inquiries')
      ) {
        return false;
      }
      setDb((prev) => ({
        ...prev,
        partnershipInquiries: prev.partnershipInquiries.filter((i) => i.id !== id),
        auditLogs: appendAudit(prev, 'delete', 'partnership_inquiry', `Deleted inquiry ${id}`, id),
      }));
      notify('Inquiry deleted', undefined, 'info');
      return true;
    },
    [appendAudit, guardPermission, notify]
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
      return { ok: true };
    },
    [notify]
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
      })();
      return true;
    },
    [notify]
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
        {
          method: 'POST',
          body: { dataUrl },
        }
      );
      if (!res.ok || !res.data?.siteSettings) {
        const msg = res.error ?? 'Failed to upload institutional logo.';
        notify('Logo upload failed', msg, 'error');
        return { ok: false, error: msg };
      }
      applyServerSiteSettings(res.data.siteSettings);
      notify('Logo saved', res.data.message);
      return {
        ok: true,
        siteSettings: res.data.siteSettings,
        message: res.data.message,
      };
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
    return {
      ok: true,
      siteSettings: res.data.siteSettings,
      message: res.data.message,
    };
  }, [applyServerSiteSettings, guardPermission, notify]);

  const resetDemoContent = useCallback(() => {
    if (!guardPermission('manage_settings', 'reset content')) return;
    setDb((prev) => ({
      ...INITIAL_DATABASE,
      profiles: prev.profiles,
      siteSettings: prev.siteSettings,
      auditLogs: appendAudit(prev, 'update', 'database', 'Reset content collections to institutional baseline'),
    }));
    notify('Baseline restored', 'Staff accounts and institutional site settings were preserved.', 'info');
  }, [appendAudit, guardPermission, notify]);

  const value: PlatformContextValue = useMemo(
    () => ({
      db,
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
      resetDemoContent,
    }),
    [
      db,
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
