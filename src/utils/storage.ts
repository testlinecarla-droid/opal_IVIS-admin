/**
 * localStorage helper utilities
 */
import type { Permission } from '../constants/permissions';
import type { AccessScope } from '../types/role.interface';
import { clearTabSessionSync } from './sessionSync';

export const AUTH_SESSION_UPDATED_EVENT = 'ivis-auth-session-updated';

const TOKEN_KEY = 'auth_token';
const REFRESH_TOKEN_KEY = 'auth_refresh_token';
const EXPIRES_AT_KEY = 'auth_expires_at';
const USER_KEY = 'auth_user';
const PERMISSIONS_KEY = 'auth_permissions';

/** Leftover keys from legacy apps on the same origin (e.g. localhost:3000). */
const LEGACY_AUTH_STORAGE_KEYS = [
  'accessToken',
  'refreshToken',
  'isAuthenticated',
  'auth-storage',
  'persist:auth',
  'candata_access_token',
  'candata_expires_at',
  'candata_user',
] as const;

export interface StoredAuthUser {
  id: string;
  user_id: number;
  user_code?: string;
  user_name: string;
  email: string;
  role: string;
  role_id?: string;
  /** @deprecated Alias of role_id from auth API */
  role_access_id?: string;
  /** Role data-access scope: 'global' (all centres) | 'centre' (single centre). */
  access_scope?: AccessScope;
  /** Whether the role is a Centre Admin (only meaningful for centre scope). */
  is_center_admin?: boolean;
  center?: string;
  line?: string;
  center_id?: string;
  line_ids?: string[];
}

function canUseStorage(): boolean {
  return typeof window !== 'undefined';
}

// --- Per-tab storage backend selection (Super Admin "Login as" new-tab flow) ---
// A tab opened via impersonation flags itself here (sessionStorage, so the
// flag never leaks to other tabs) — every auth getter/setter below then reads
// from/writes to sessionStorage instead of localStorage for that tab only,
// keeping it fully independent from whatever session is active elsewhere on
// this origin. Normal tabs (the common case) are untouched: no flag set →
// localStorage, exactly as before.
const IMPERSONATION_TAB_KEY = 'ivis_is_impersonation_tab';

export const markImpersonationTab = (): void => {
  if (!canUseStorage()) return;
  sessionStorage.setItem(IMPERSONATION_TAB_KEY, '1');
};

function authStorageBackend(): Storage {
  if (canUseStorage() && sessionStorage.getItem(IMPERSONATION_TAB_KEY) === '1') {
    return sessionStorage;
  }
  return localStorage;
}

export const getToken = (): string | null => {
  if (!canUseStorage()) return null;
  return authStorageBackend().getItem(TOKEN_KEY);
};

export const setToken = (token: string): void => {
  if (!canUseStorage()) return;
  authStorageBackend().setItem(TOKEN_KEY, token);
};

export const removeToken = (): void => {
  if (!canUseStorage()) return;
  authStorageBackend().removeItem(TOKEN_KEY);
};

export const getRefreshToken = (): string | null => {
  if (!canUseStorage()) return null;
  return authStorageBackend().getItem(REFRESH_TOKEN_KEY);
};

export const setRefreshToken = (token: string): void => {
  if (!canUseStorage()) return;
  authStorageBackend().setItem(REFRESH_TOKEN_KEY, token);
};

export const removeRefreshToken = (): void => {
  if (!canUseStorage()) return;
  authStorageBackend().removeItem(REFRESH_TOKEN_KEY);
};

export const getAccessExpiresAt = (): string | null => {
  if (!canUseStorage()) return null;
  return authStorageBackend().getItem(EXPIRES_AT_KEY);
};

export const setAccessExpiresAt = (iso: string): void => {
  if (!canUseStorage()) return;
  authStorageBackend().setItem(EXPIRES_AT_KEY, iso);
};

export const removeAccessExpiresAt = (): void => {
  if (!canUseStorage()) return;
  authStorageBackend().removeItem(EXPIRES_AT_KEY);
};

export const getUser = (): StoredAuthUser | null => {
  if (!canUseStorage()) return null;
  const user = authStorageBackend().getItem(USER_KEY);
  return user ? JSON.parse(user) : null;
};

export const setUser = (user: StoredAuthUser): void => {
  if (!canUseStorage()) return;
  authStorageBackend().setItem(USER_KEY, JSON.stringify(user));
};

export const removeUser = (): void => {
  if (!canUseStorage()) return;
  authStorageBackend().removeItem(USER_KEY);
};

export const getPermissions = (): Permission[] => {
  if (!canUseStorage()) return [];
  const raw = authStorageBackend().getItem(PERMISSIONS_KEY);
  return raw ? JSON.parse(raw) : [];
};

export const setPermissions = (permissions: Permission[]): void => {
  if (!canUseStorage()) return;
  authStorageBackend().setItem(PERMISSIONS_KEY, JSON.stringify(permissions));
};

export const removePermissions = (): void => {
  if (!canUseStorage()) return;
  authStorageBackend().removeItem(PERMISSIONS_KEY);
};

export const clearAuth = (): void => {
  if (!canUseStorage()) return;

  removeToken();
  removeRefreshToken();
  removeAccessExpiresAt();
  removeUser();
  removePermissions();

  for (const key of LEGACY_AUTH_STORAGE_KEYS) {
    localStorage.removeItem(key);
  }

  clearTabSessionSync();
  window.dispatchEvent(new Event(AUTH_SESSION_UPDATED_EVENT));
};
