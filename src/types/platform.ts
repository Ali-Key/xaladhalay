export type UserRole = 'super_admin' | 'admin' | 'editor' | 'contributor' | 'user';

export type PublishStatus = 'draft' | 'in_review' | 'published' | 'archived';

export type ResearchStatus = 'ongoing' | 'completed';

export type PublicationCategorySlug =
  | 'research-papers'
  | 'reports'
  | 'policy-briefs'
  | 'academic-articles'
  | 'educational-resources';

export type WorkAreaSlug =
  | 'peacebuilding'
  | 'conflict-resolution'
  | 'reconciliation'
  | 'social-cohesion'
  | 'community-dialogue'
  | 'peace-education';

export interface Profile {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  title: string;
  active: boolean;
  passwordHash: string;
  passwordSalt: string;
  createdAt: string;
  lastLoginAt?: string;
}

export interface SafeUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  title: string;
  active: boolean;
  createdAt: string;
  lastLoginAt?: string;
}

export interface PageRecord {
  id: string;
  title: string;
  slug: string;
  shortDescription: string;
  content: string;
  featuredImage?: string;
  seoTitle: string;
  metaDescription: string;
  status: PublishStatus;
  updatedAt: string;
  updatedBy: string;
}

export interface ResearchCategory {
  id: string;
  name: string;
  slug: string;
}

export interface ResearchProject {
  id: string;
  title: string;
  slug: string;
  categoryId: string;
  categoryName: string;
  projectStatus: ResearchStatus;
  publishStatus: PublishStatus;
  region: string;
  phaseLabel: string;
  summary: string;
  description: string;
  objectives: string[];
  methodology: string;
  leadUnit: string;
  startYear: string;
  imageUrl?: string;
  imageAlt?: string;
  documentUrl?: string;
  documentName?: string;
  featured: boolean;
  createdAt: string;
  updatedAt: string;
  authorId?: string;
}

export interface PublicationCategory {
  id: string;
  name: string;
  slug: PublicationCategorySlug;
}

export interface Publication {
  id: string;
  title: string;
  slug: string;
  author: string;
  abstract: string;
  publicationDate: string;
  year: string;
  categorySlug: PublicationCategorySlug;
  categoryName: string;
  coverImage?: string;
  pdfUrl?: string;
  pdfFileName?: string;
  pages?: number;
  status: PublishStatus;
  featured: boolean;
  createdAt: string;
  updatedAt: string;
  authorId?: string;
}

export interface ProgramRecord {
  id: string;
  title: string;
  slug: string;
  summary: string;
  description: string;
  objectives: string[];
  activities: string[];
  imageUrl?: string;
  imageAlt?: string;
  startDate?: string;
  endDate?: string;
  programStatus: 'active' | 'planned' | 'completed';
  publishStatus: PublishStatus;
  featured: boolean;
  updatedAt: string;
}

export interface NewsArticle {
  id: string;
  title: string;
  slug: string;
  summary: string;
  content: string;
  featuredImage?: string;
  featuredImageAlt?: string;
  author: string;
  category: string;
  tags: string[];
  publicationDate: string;
  status: PublishStatus;
  seoTitle: string;
  metaDescription: string;
  createdAt: string;
  updatedAt: string;
  authorId?: string;
}

export interface EventRecord {
  id: string;
  title: string;
  slug: string;
  description: string;
  venue: string;
  date: string;
  time: string;
  featuredImage?: string;
  registrationInfo: string;
  eventStatus: 'upcoming' | 'past' | 'cancelled';
  publishStatus: PublishStatus;
  createdAt: string;
  updatedAt: string;
}

export interface GalleryItem {
  id: string;
  title: string;
  mediaType: 'image' | 'video';
  url: string;
  caption: string;
  altText: string;
  category: string;
  sortOrder: number;
  status: PublishStatus;
  createdAt: string;
}

export interface TeamMember {
  id: string;
  name: string;
  slug: string;
  position: string;
  unit: string;
  biography: string;
  photoUrl?: string;
  profileNotes: string;
  displayOrder: number;
  status: PublishStatus;
  updatedAt: string;
}

export interface MediaAsset {
  id: string;
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  url: string;
  category: string;
  altText: string;
  caption: string;
  uploadedAt: string;
  uploadedBy: string;
}

export interface ContactMessage {
  id: string;
  senderName: string;
  email: string;
  subject: string;
  message: string;
  read: boolean;
  archived: boolean;
  submittedAt: string;
}

export interface PartnershipInquiry {
  id: string;
  organization: string;
  contactPerson: string;
  email: string;
  inquiryType:
    | 'Academic Partnership'
    | 'Policy Collaboration'
    | 'Community Dialogue'
    | 'Research Grant'
    | 'Media & Press';
  message: string;
  submittedAt: string;
  status: 'new' | 'in_review' | 'responded' | 'archived';
  internalNotes: string;
}

export interface SiteSettings {
  institutionName: string;
  shortName: string;
  tagline: string;
  logoUrl: string;
  location: string;
  email: string;
  phone: string;
  website: string;
  footerDescription: string;
  defaultSeoTitle: string;
  defaultMetaDescription: string;
  socialLinks: {
    twitter: string;
    linkedin: string;
    facebook: string;
    youtube: string;
  };
  updatedAt: string;
}

export interface AuditLog {
  id: string;
  timestamp: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole;
  action: 'create' | 'update' | 'publish' | 'unpublish' | 'delete' | 'login' | 'logout' | 'role_change' | 'settings_update';
  entityType: string;
  entityId?: string;
  summary: string;
}

export interface WorkAreaInfo {
  slug: WorkAreaSlug | (string & {});
  title: string;
  tagline: string;
  overview: string;
  mandatePoints: string[];
  relatedResearchCategory: string;
  iconName?: string;
  displayOrder?: number;
  status?: PublishStatus;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  category: string;
  sortOrder: number;
  status: PublishStatus;
  createdAt: string;
  updatedAt: string;
}

export interface NavigationItem {
  id: string;
  menuLocation: 'header' | 'footer_institution' | 'footer_research';
  parentId: string | null;
  label: string;
  toPath: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationRecord {
  id: string;
  title: string;
  body: string;
  type: 'info' | 'submission' | 'system' | 'security';
  entityType: string;
  entityId?: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface PlatformDatabase {
  profiles: Profile[];
  pages: PageRecord[];
  workAreas: WorkAreaInfo[];
  faqs: FaqItem[];
  navigation: NavigationItem[];
  researchCategories: ResearchCategory[];
  researchProjects: ResearchProject[];
  publicationCategories: PublicationCategory[];
  publications: Publication[];
  programs: ProgramRecord[];
  newsArticles: NewsArticle[];
  events: EventRecord[];
  galleryItems: GalleryItem[];
  teamMembers: TeamMember[];
  mediaAssets: MediaAsset[];
  contactMessages: ContactMessage[];
  partnershipInquiries: PartnershipInquiry[];
  notifications: NotificationRecord[];
  siteSettings: SiteSettings;
  auditLogs: AuditLog[];
}
