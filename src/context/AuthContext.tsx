import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { apiRequest, setMemoryToken } from '../services/api';
import type { AppUser } from '../types/auth';

interface AuthContextValue {
  user: AppUser | null;
  loading: boolean;
  needsAdminSetup: boolean;
  isAdminTier: boolean;
  hasPermission: (permission: string) => boolean;
  refreshSession: () => Promise<AppUser | null>;
  refreshSetupStatus: () => Promise<boolean>;
  setUser: (user: AppUser | null) => void;
  login: (
    email: string,
    password: string,
    portal?: 'user' | 'admin'
  ) => Promise<{ ok: boolean; status: number; user?: AppUser; error?: string }>;
  setupSuperAdmin: (
    fullName: string,
    email: string,
    password: string
  ) => Promise<{ ok: boolean; user?: AppUser; error?: string }>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AppUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [needsAdminSetup, setNeedsAdminSetup] = useState(false);

  const refreshSetupStatus = useCallback(async () => {
    const res = await apiRequest<{ needsAdminSetup: boolean }>('/api/auth/setup-status');
    const needed = Boolean(res.ok && res.data?.needsAdminSetup);
    setNeedsAdminSetup(needed);
    return needed;
  }, []);

  const refreshSession = useCallback(async () => {
    const res = await apiRequest<{ authenticated: boolean; user: AppUser | null }>('/api/auth/session');
    if (res.ok && res.data?.authenticated && res.data.user) {
      setUser(res.data.user);
      return res.data.user;
    }
    setUser(null);
    if (res.ok || res.status === 401) {
      setMemoryToken(null);
    }
    return null;
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      await Promise.all([refreshSession(), refreshSetupStatus()]);
      if (active) setLoading(false);
    })();
    return () => {
      active = false;
    };
  }, [refreshSession, refreshSetupStatus]);

  const login = useCallback(
    async (email: string, password: string, portal: 'user' | 'admin' = 'user') => {
      const res = await apiRequest<{ user: AppUser; token?: string }>('/api/auth/login', {
        method: 'POST',
        body: { email, password, portal },
      });
      if (!res.ok || !res.data?.user) {
        return { ok: false, status: res.status, error: res.error ?? 'Sign-in failed.' };
      }
      if (res.data.token) setMemoryToken(res.data.token);
      setUser(res.data.user);
      return { ok: true, status: res.status, user: res.data.user };
    },
    []
  );

  const setupSuperAdmin = useCallback(
    async (fullName: string, email: string, password: string) => {
      const res = await apiRequest<{ user: AppUser; token?: string }>(
        '/api/auth/setup-super-admin',
        { method: 'POST', body: { fullName, email, password } }
      );
      if (!res.ok || !res.data?.user) {
        return { ok: false, error: res.error ?? 'Setup failed.' };
      }
      if (res.data.token) setMemoryToken(res.data.token);
      setUser(res.data.user);
      setNeedsAdminSetup(false);
      return { ok: true, user: res.data.user };
    },
    []
  );

  const logout = useCallback(async () => {
    await apiRequest('/api/auth/logout', { method: 'POST' });
    setMemoryToken(null);
    setUser(null);
  }, []);

  const hasPermission = useCallback(
    (permission: string) => {
      if (!user || user.status !== 'active') return false;
      if (user.role === 'super_admin') return true;
      return user.permissions.includes(permission);
    },
    [user]
  );

  const isAdminTier = Boolean(user && user.status === 'active' && user.isAdminTier);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      needsAdminSetup,
      isAdminTier,
      hasPermission,
      refreshSession,
      refreshSetupStatus,
      setUser,
      login,
      setupSuperAdmin,
      logout,
    }),
    [
      user,
      loading,
      needsAdminSetup,
      isAdminTier,
      hasPermission,
      refreshSession,
      refreshSetupStatus,
      login,
      setupSuperAdmin,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
