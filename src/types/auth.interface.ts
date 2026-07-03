import type { AccessScope } from './role.interface';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface AuthUser {
  id: string;
  user_id: number;
  user_code: string;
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
  lines?: { id: string; line_id: number; name: string; code: string }[];
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  expiresAt: string;
  user: AuthUser;
  permissions: string[];
}
