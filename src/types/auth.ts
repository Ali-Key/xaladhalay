export type AppRole = 'super_admin' | 'admin' | 'editor' | 'contributor' | 'user';
export type AccountStatus = 'active' | 'suspended' | 'deactivated';

export interface AppUser {
  id: string;
  email: string;
  username: string;
  role: AppRole;
  roleName: string;
  isAdminTier: boolean;
  status: AccountStatus;
  active: boolean;
  emailVerified: boolean;
  pendingEmail: string | null;
  createdAt: string;
  updatedAt: string;
  lastLoginAt: string | null;
  fullName: string;
  phone: string;
  country: string;
  city: string;
  organization: string;
  position: string;
  title: string;
  bio: string;
  avatarUrl: string | null;
  profileUpdatedAt: string;
  permissions: string[];
}

export interface DirectoryResponse {
  items: AppUser[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface RoleDefinition {
  slug: AppRole;
  name: string;
  description: string;
  isAdminTier: boolean;
  permissions: string[];
  userCount: number;
}

export interface PermissionDefinition {
  slug: string;
  label: string;
  category: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actor_user_id: string | null;
  actor_name: string;
  actor_role: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  summary: string;
  ip_address: string;
}

export interface SessionEntry {
  id: string;
  ipAddress: string;
  userAgent: string;
  createdAt: string;
  expiresAt: string;
  isCurrent: boolean;
}

export interface UserActivityEntry {
  id: string;
  timestamp: string;
  action: string;
  entity_type: string;
  summary: string;
  ip_address: string;
}

export interface AdminDashboardResponse {
  stats: {
    totalUsers: number;
    activeUsers: number;
    suspendedUsers: number;
    deactivatedUsers: number;
    adminAccounts: number;
    memberAccounts: number;
    activeSessions: number;
  };
  recentLogs: Array<{
    id: string;
    timestamp: string;
    actor_name: string;
    actor_role: string;
    action: string;
    entity_type: string;
    summary: string;
  }>;
}

export interface AdminReportsResponse {
  byRole: Array<{ slug: AppRole; name: string; count: number }>;
  byStatus: Array<{ status: AccountStatus; count: number }>;
  recentRegistrations: Array<{ day: string; count: number }>;
  verification: { verified: number; unverified: number };
}
