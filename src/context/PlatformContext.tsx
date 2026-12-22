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
  Profile,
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
  generateSalt,
  hashPassword,
  verifyPassword,
} from '../utils/security';

const DB_STORAGE_KEY = 'xaladhalay_enterprise_db_v2';

export interface ToastItem {
  id: string;
  title: string;
  description?: string;
  tone: 'success' | 'error' | 'info';
}

function toSafeUser(profile: Profile): SafeUser {
  const { passwordHash: _ph, passwordSalt: _ps, ...safe } = profile;
  return safe;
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
  editor: [
    'publish_content',
    'delete_content',
    'manage_inquiries',
    'manage_content',
  ],
  contributor: ['manage_content'],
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

  updateSiteSettings: (settings: SiteSettings) => boolean;
  resetDemoContent: () => void;
}

const PlatformContext = createContext<PlatformContextValue | null>(null);

export function PlatformProvider({ children }: { children: React.ReactNode }) {
  const [db, setDb] = useState<PlatformDatabase>(loadDatabase);
  const [currentUser, setCurrentUser] = useState<SafeUser | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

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
      if (!currentUser || !currentUser.active) return false;
      return ROLE_PERMISSIONS[currentUser.role].includes(permission);
    },
    [currentUser]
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

  const needsAdminSetup = useMemo(
    () => !db.profiles.some((p) => p.role === 'super_admin'),
    [db.profiles]
  );

  const setupSuperAdmin = useCallback(
    async (fullName: string, email: string, password: string) => {
      if (!needsAdminSetup) {
        return { ok: false, error: 'An administrator account has already been configured.' };
      }
      const normalizedEmail = email.trim().toLowerCase();
      if (password.length < 8) {
        return { ok: false, error: 'Password must be at least 8 characters long.' };
      }
      const salt = generateSalt();
      const hash = await hashPassword(password, salt);
      const now = new Date().toISOString();
      const profile: Profile = {
        id: generateId('usr'),
        email: normalizedEmail,
        fullName: fullName.trim(),
        role: 'super_admin',
        title: 'Super Administrator',
        active: true,
        passwordSalt: salt,
        passwordHash: hash,
        createdAt: now,
        lastLoginAt: now,
      };
      const safe = toSafeUser(profile);
      setDb((prev) => ({
        ...prev,
        profiles: [profile, ...prev.profiles],
        auditLogs: appendAudit(
          prev,
          'create',
          'user',
          `Initial Super Admin account claimed by ${safe.email}`,
          safe.id,
          safe
        ),
      }));
      setCurrentUser(safe);
      notify('Admin account created', `Signed in as ${safe.fullName}.`);
      return { ok: true };
    },
    [appendAudit, needsAdminSetup, notify]
  );

  const login = useCallback(
    async (email: string, password: string) => {
      const normalizedEmail = email.trim().toLowerCase();
      const found = db.profiles.find((p) => p.email.toLowerCase() === normalizedEmail);
      if (!found) {
        return { ok: false, error: 'Invalid email address or password.' };
      }
      if (!found.active) {
        return { ok: false, error: 'This administrator account has been deactivated.' };
      }
      const valid = await verifyPassword(password, found.passwordSalt, found.passwordHash);
      if (!valid) {
        return { ok: false, error: 'Invalid email address or password.' };
      }
      const now = new Date().toISOString();
      const updatedProfile = { ...found, lastLoginAt: now };
      const safe = toSafeUser(updatedProfile);
      setDb((prev) => ({
        ...prev,
        profiles: prev.profiles.map((p) => (p.id === found.id ? updatedProfile : p)),
        auditLogs: appendAudit(prev, 'login', 'auth', `Signed in: ${safe.email}`, safe.id, safe),
      }));
      setCurrentUser(safe);
      notify('Welcome back', `Signed in as ${safe.fullName}.`);
      return { ok: true };
    },
    [appendAudit, db.profiles, notify]
  );

  const logout = useCallback(() => {
    if (currentUser) {
      setDb((prev) => ({
        ...prev,
        auditLogs: appendAudit(
          prev,
          'logout',
          'auth',
          `Signed out: ${currentUser.email}`,
          currentUser.id
        ),
      }));
    }
    setCurrentUser(null);
    notify('Signed out', 'Your administrative session has ended.', 'info');
  }, [appendAudit, currentUser, notify]);

  const submitContactMessage = useCallback(
    (msg: Omit<ContactMessage, 'id' | 'read' | 'archived' | 'submittedAt'>) => {
      const entry: ContactMessage = {
        ...msg,
        id: generateId('msg'),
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
      const entry: PartnershipInquiry = {
        ...inq,
        id: generateId('inq'),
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
      notify('Page saved', `"${record.title}" saved as ${effectiveStatus.replace('_', ' ')}.`);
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
      const record = { ...item, updatedAt: new Date().toISOString() };
      setDb((prev) => {
        const exists = prev.events.some((e) => e.id === record.id);
        return {
          ...prev,
          events: exists
            ? prev.events.map((e) => (e.id === record.id ? record : e))
            : [record, ...prev.events],
          auditLogs: appendAudit(
            prev,
            exists ? 'update' : 'create',
            'event',
            `${exists ? 'Updated' : 'Created'} event "${record.title}"`,
            record.id
          ),
        };
      });
      notify('Event saved', `"${record.title}" saved.`);
      return true;
    },
    [appendAudit, guardPermission, notify]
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
      setDb((prev) => {
        const exists = prev.galleryItems.some((g) => g.id === item.id);
        return {
          ...prev,
          galleryItems: exists
            ? prev.galleryItems.map((g) => (g.id === item.id ? item : g))
            : [item, ...prev.galleryItems],
          auditLogs: appendAudit(
            prev,
            exists ? 'update' : 'create',
            'gallery_item',
            `${exists ? 'Updated' : 'Added'} gallery item "${item.title}"`,
            item.id
          ),
        };
      });
      notify('Gallery updated', `"${item.title}" saved.`);
      return true;
    },
    [appendAudit, guardPermission, notify]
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
          m.id === id ? { ...m, ...patch } : m
        ),
        auditLogs: appendAudit(prev, 'update', 'contact_message', `Updated message ${id}`, id),
      }));
      return true;
    },
    [appendAudit, guardPermission]
  );

  const deleteContactMessage = useCallback(
    (id: string) => {
      if (!guardPermission('manage_inquiries', 'delete contact messages')) return false;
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
      setDb((prev) => ({
        ...prev,
        partnershipInquiries: prev.partnershipInquiries.map((i) =>
          i.id === id ? { ...i, ...patch } : i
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
      if (!guardPermission('manage_inquiries', 'delete partnership inquiries')) return false;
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
      if (!guardPermission('manage_users', 'create staff accounts')) {
        return { ok: false, error: 'Insufficient permissions.' };
      }
      const email = input.email.trim().toLowerCase();
      if (db.profiles.some((p) => p.email.toLowerCase() === email)) {
        return { ok: false, error: 'An account with this email already exists.' };
      }
      if (input.password.length < 8) {
        return { ok: false, error: 'Password must be at least 8 characters.' };
      }
      const salt = generateSalt();
      const hash = await hashPassword(input.password, salt);
      const profile: Profile = {
        id: generateId('usr'),
        fullName: input.fullName.trim(),
        email,
        title: input.title.trim() || input.role.replace('_', ' '),
        role: input.role,
        active: true,
        passwordSalt: salt,
        passwordHash: hash,
        createdAt: new Date().toISOString(),
      };
      setDb((prev) => ({
        ...prev,
        profiles: [...prev.profiles, profile],
        auditLogs: appendAudit(
          prev,
          'create',
          'user',
          `Added ${profile.role} user ${profile.email}`,
          profile.id
        ),
      }));
      notify('User added', `${profile.fullName} added as ${profile.role.replace('_', ' ')}.`);
      return { ok: true };
    },
    [appendAudit, db.profiles, guardPermission, notify]
  );

  const updateUserRole = useCallback(
    (id: string, role: UserRole, active: boolean) => {
      if (!guardPermission('manage_users', 'modify user roles')) return false;
      setDb((prev) => ({
        ...prev,
        profiles: prev.profiles.map((p) => (p.id === id ? { ...p, role, active } : p)),
        auditLogs: appendAudit(
          prev,
          'role_change',
          'user',
          `Updated permissions for user ${id} → ${role} (${active ? 'active' : 'inactive'})`,
          id
        ),
      }));
      notify('Permissions updated');
      return true;
    },
    [appendAudit, guardPermission, notify]
  );

  const updateSiteSettings = useCallback(
    (settings: SiteSettings) => {
      if (!guardPermission('manage_settings', 'update site settings')) return false;
      setDb((prev) => ({
        ...prev,
        siteSettings: { ...settings, updatedAt: new Date().toISOString() },
        auditLogs: appendAudit(prev, 'settings_update', 'site_settings', 'Updated institutional site settings'),
      }));
      notify('Settings saved', 'Public website branding and contact details updated.');
      return true;
    },
    [appendAudit, guardPermission, notify]
  );

  const resetDemoContent = useCallback(() => {
    if (!guardPermission('manage_settings', 'reset content')) return;
    setDb((prev) => ({
      ...INITIAL_DATABASE,
      profiles: prev.profiles,
      auditLogs: appendAudit(prev, 'update', 'database', 'Reset content collections to institutional baseline'),
    }));
    notify('Baseline restored', 'Staff accounts were preserved.', 'info');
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
      updateSiteSettings,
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
      updateSiteSettings,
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
                ? 'border-brand-blue/30 text-brand-navy'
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
