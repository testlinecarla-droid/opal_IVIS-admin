export interface UserLineSummary {
  id: string;
  line_id: number;
  name: string;
  code: string;
}

import type { AccessScope } from './role.interface';

export interface ApiUserRole {
  id: string;
  role_id?: number;
  role_name: string;
  permission_id?: string;
  access_scope?: AccessScope;
  is_center_admin?: boolean;
}

export interface ApiUser {
  id: string;
  user_id: number;
  user_code: string;
  user_name: string;
  email: string;
  role_id: string;
  role?: ApiUserRole;
  /** @deprecated Use role_id; may appear on older responses */
  role_access_id?: string;
  /** @deprecated Use role */
  roleAccess?: { id: string; role_name: string };
  center_id?: string | null;
  line_ids?: string[];
  lines?: UserLineSummary[];
  assignedCentre?: { id: string; centre_name: string; code: string };
  created_at: string;
  updated_at?: string;
  is_deleted?: boolean;
}

export interface CreateUserPayload {
  user_code: string;
  user_name: string;
  email: string;
  role_id: string;
  password?: string;
  center_id?: string;
  line_ids?: string[];
}

export interface UpdateUserPayload {
  user_name?: string;
  email?: string;
  role_id?: string;
  user_code?: string;
  center_id?: string | null;
  line_ids?: string[] | null;
}

export interface UserListParams {
  page?: number;
  limit?: number;
  search?: string;
}
