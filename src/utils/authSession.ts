import type { Permission } from '../constants/permissions';
import { resolvePermissionsForRole } from '../constants/rolePermissions';
import type { LoginResponse } from '@/types/auth.interface';
import {
  AUTH_SESSION_UPDATED_EVENT,
  setAccessExpiresAt,
  setPermissions,
  setRefreshToken,
  setToken,
  setUser,
  type StoredAuthUser,
} from './storage';

export { AUTH_SESSION_UPDATED_EVENT } from './storage';

export function applyAuthSession(data: LoginResponse, skipEventDispatch = false): void {
  setToken(data.accessToken);
  setRefreshToken(data.refreshToken);
  if (data.expiresAt) {
    setAccessExpiresAt(data.expiresAt);
  }
  setUser(data.user as StoredAuthUser);

  const fromApi = (data.permissions ?? []).filter(
    (key): key is Permission => typeof key === 'string' && key.length > 0,
  );
  const permissions: Permission[] =
    fromApi.length > 0
      ? fromApi
      : resolvePermissionsForRole(data.user.role);

  setPermissions(permissions);
  if (!skipEventDispatch) {
    window.dispatchEvent(new Event(AUTH_SESSION_UPDATED_EVENT));
  }
}
