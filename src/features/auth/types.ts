import type { Permission } from '@/constants/permissions';
import type { StoredAuthUser } from '@/utils/storage';

export type AuthStatus = 'loading' | 'authenticated' | 'unauthenticated';

export interface AuthContextValue {
  status: AuthStatus;
  user: StoredAuthUser | null;
  permissions: Permission[];
  bootstrap: () => Promise<void>;
  /** Re-read tokens from storage after login (same tab). */
  refreshSession: () => void;
  logout: () => Promise<void>;
}
