import type { RoleAccessMatrix } from '../constants/roleAccessMatrix';

export interface ApiPermissionProfile {
  id: string;
  name: string;
  description?: string;
  access: RoleAccessMatrix;
  is_active: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface CreatePermissionProfilePayload {
  name: string;
  description?: string;
  access: RoleAccessMatrix;
  is_active?: boolean;
  created_by?: string;
}

export interface UpdatePermissionProfilePayload {
  name?: string;
  description?: string;
  access?: RoleAccessMatrix;
  is_active?: boolean;
  created_by?: string;
}

export interface PermissionProfileListParams {
  page?: number;
  limit?: number;
  search?: string;
}
