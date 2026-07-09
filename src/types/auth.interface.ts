import type { AccessScope } from './role.interface';

export interface LoginPayload {
  email: string;
  password: string;
  /** Second step of the Onboarding Sync confirmation handshake — resend the
   * same login request with this set to true after a CONFIRMATION_REQUIRED
   * response to actually run the centre-scoped data sync. */
  confirmOnboarding?: boolean;
  /** IDs (from CONFIRMATION_REQUIRED.centre.availableSuperAdmins) of the
   * Super Admin accounts to re-scope into this centre as part of setup.
   * Only meaningful alongside confirmOnboarding: true. */
  selectedSuperAdminIds?: string[];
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

export interface OnboardingSuperAdminOption {
  id: string;
  email: string;
  user_name: string;
}

export interface OnboardingCentreInfo {
  id: string;
  name: string;
  code: string;
  /** Whether this centre already has an is_center_admin role centrally —
   * Super Admin selection is only offered when true. */
  centreAdminRoleExists: boolean;
  /** Central Super Admin accounts eligible to be re-scoped into this centre
   * at setup time. Empty if centreAdminRoleExists is false or none exist. */
  availableSuperAdmins: OnboardingSuperAdminOption[];
}

/** Discriminated union for POST /auth/login — see Onboarding Sync plan. */
export type LoginResult =
  | ({ status: 'SUCCESS' } & LoginResponse)
  | { status: 'CONFIRMATION_REQUIRED'; centre: OnboardingCentreInfo }
  | { status: 'ONBOARDING_IN_PROGRESS' };
