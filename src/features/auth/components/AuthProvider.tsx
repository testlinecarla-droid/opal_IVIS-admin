"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { authService } from '@/features/auth/api/auth.api';
import type { Permission } from '@/constants/permissions';
import { AUTH_SESSION_UPDATED_EVENT } from '@/utils/authSession';
import { shouldRefreshAccessToken } from '@/utils/accessToken';
import {
  isTabSessionSynced,
  markTabSessionSynced,
} from '@/utils/sessionSync';
import {
  clearAuth,
  getPermissions,
  getRefreshToken,
  getToken,
  getUser,
  type StoredAuthUser,
} from '@/utils/storage';
import type { AuthContextValue, AuthStatus } from '../types';

const AuthContext = createContext<AuthContextValue | null>(null);

function readSessionFromStorage(): {
  user: StoredAuthUser | null;
  permissions: Permission[];
} {
  return {
    user: getUser(),
    permissions: getPermissions(),
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AuthStatus>('loading');
  const [user, setUser] = useState<StoredAuthUser | null>(null);
  const [permissions, setPermissions] = useState<Permission[]>([]);

  const applyAuthenticated = useCallback(() => {
    const session = readSessionFromStorage();
    setUser(session.user);
    setPermissions(session.permissions);
    setStatus('authenticated');
  }, []);

  const applyUnauthenticated = useCallback(() => {
    setUser(null);
    setPermissions([]);
    setStatus('unauthenticated');
  }, []);

  const syncSessionWithServer = useCallback(async () => {
    await authService.restoreSession();
    markTabSessionSynced();
    applyAuthenticated();
  }, [applyAuthenticated]);

  const bootstrap = useCallback(async () => {
    const refreshToken = getRefreshToken();
    const accessToken = getToken();

    if (!refreshToken) {
      if (accessToken) {
        clearAuth();
      }
      applyUnauthenticated();
      return;
    }

    const needsServerSync =
      !accessToken ||
      shouldRefreshAccessToken() ||
      !isTabSessionSynced();

    if (!needsServerSync) {
      applyAuthenticated();
      return;
    }

    setStatus('loading');

    try {
      await syncSessionWithServer();
    } catch {
      clearAuth();
      applyUnauthenticated();
    }
  }, [applyAuthenticated, applyUnauthenticated, syncSessionWithServer]);

  const logout = useCallback(async () => {
    try {
      await authService.logout();
    } catch {
      clearAuth();
    }
    applyUnauthenticated();
  }, [applyUnauthenticated]);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  useEffect(() => {
    const onSessionUpdated = () => {
      if (getToken() && getRefreshToken()) {
        applyAuthenticated();
      } else {
        applyUnauthenticated();
      }
    };

    window.addEventListener(AUTH_SESSION_UPDATED_EVENT, onSessionUpdated);
    return () => window.removeEventListener(AUTH_SESSION_UPDATED_EVENT, onSessionUpdated);
  }, [applyAuthenticated, applyUnauthenticated]);

  const refreshSession = useCallback(() => {
    if (getToken() && getRefreshToken()) {
      markTabSessionSynced();
      applyAuthenticated();
    } else {
      applyUnauthenticated();
    }
  }, [applyAuthenticated, applyUnauthenticated]);

  const value = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      permissions,
      bootstrap,
      refreshSession,
      logout,
    }),
    [status, user, permissions, bootstrap, refreshSession, logout],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
