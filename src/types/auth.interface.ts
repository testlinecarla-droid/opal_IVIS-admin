import type { AccessScope } from './role.interface';

export interface LoginPayload {
  email: string;
  password: string;
  /** Second step of the Onboarding Sync confirmation handshake — resend the
   * same login request with this set to true after a CONFIRMATION_REQUIRED
   * response to actually run the centre-scoped data sync. */
  confirmOnboarding?: boolean;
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

export interface OnboardingCentreInfo {
  id: string;
  name: string;
  code: string;
}

/** Discriminated union for POST /auth/login — see Onboarding Sync plan. */
export type LoginResult =
  | ({ status: 'SUCCESS' } & LoginResponse)
  | { status: 'CONFIRMATION_REQUIRED'; centre: OnboardingCentreInfo }
  | { status: 'ONBOARDING_IN_PROGRESS' };
