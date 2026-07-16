import type { RoleAccessMatrix } from '../constants/roleAccessMatrix';
import type { RoleAccessMatrix } from '../constants/roleAccessMatrix';
import type { ApiPermissionProfile } from './permission-profile.interface';

/** Data-access scope of a role: all centres vs a single centre. */
export type AccessScope = 'global' | 'centre';

export interface RoleCentreOption {
  id: string;
  name: string;
}

export interface ApiRole {
  id: string;
  role_id: number;
  role_name: string;
  permission_id: string;
  description?: string;
  access_scope: AccessScope;
  is_center_admin: boolean;
  /** Centres this role is linked to (role↔centre is many-to-many). Empty → global role.
   *  For a centre-scoped viewer, redacted to at most their own centre by the backend. */
  centres: RoleCentreOption[];
  created_by?: string;
  created_at: string;
  updated_at: string;
  permission?: ApiPermissionProfile;
}

export interface CreateRolePayload {
  role_name: string;
  permission_id: string;
  description?: string;
  access_scope?: AccessScope;
  is_center_admin?: boolean;
  center_ids?: string[];
  created_by?: string;
}

export interface UpdateRolePayload {
  role_name?: string;
  permission_id?: string;
  description?: string;
  access_scope?: AccessScope;
  is_center_admin?: boolean;
  center_ids?: string[];
  created_by?: string;
  /** Permission grid; backend updates the linked profile and records it on the Role audit log. */
  access?: RoleAccessMatrix;
}

export interface RoleListParams {
  page?: number;
  limit?: number;
  search?: string;
}

/** @deprecated Use ApiRole */
export type ApiRoleAccess = ApiRole & { access?: RoleAccessMatrix; role_name: string };

/** @deprecated Legacy combined role+matrix payload */
export interface CreateRoleAccessPayload {
  role_name: string;
  access: RoleAccessMatrix;
  created_by?: string;
}

/** @deprecated Legacy combined role+matrix payload */
export interface UpdateRoleAccessPayload {
  role_name?: string;
  access?: RoleAccessMatrix;
  created_by?: string;
}

/** @deprecated Use RoleListParams */
export type RoleAccessListParams = RoleListParams;
