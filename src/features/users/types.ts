import type { RoleAccessMatrix } from '@/constants/roleAccessMatrix';
import { createEmptyRoleAccessMatrix } from '@/constants/roleAccessMatrix';
import type { AccessScope } from '@/types/role.interface';

export interface UserListItem {
  id: string;
  userId: number;
  userCode: string;
  name: string;
  email: string;
  role: string;
  roleAccessScope: AccessScope | undefined;
  roleIsCenterAdmin: boolean;
  center: string;
  centreId: string;
  line: string;
  lineId: string;
  lineIds: string[];
  lineNames: string[];
  status: 'Active';
  created: string;
}

export interface RoleListItem {
  id: string;
  permissionId: string;
  name: string;
  accessScope: AccessScope;
  isCenterAdmin: boolean;
  /** Centres this role is linked to (role↔centre is many-to-many). Empty → global role. */
  centres: { id: string; name: string }[];
  created: string;
  permissions: string[];
  access: RoleAccessMatrix;
}

export interface UserFormData {
  user_code: string;
  name: string;
  email: string;
  role: string;
  center: string;
  lineIds: string[];
  password: string;
  confirmPassword: string;
}

export interface RoleFormData {
  role_name: string;
  access_scope: AccessScope;
  is_center_admin: boolean;
  /** Linked centres (only used/shown for a Super Admin creating a centre-scoped role;
   *  a Centre Admin is implicitly scoped to their own single centre). */
  center_ids: string[];
  access: RoleAccessMatrix;
}

export const emptyUserForm = (): UserFormData => ({
  user_code: '',
  name: '',
  email: '',
  role: '',
  center: '',
  lineIds: [],
  password: '',
  confirmPassword: '',
});

export const emptyRoleForm = (): RoleFormData => ({
  role_name: '',
  access_scope: 'centre',
  is_center_admin: true,
  center_ids: [],
  access: createEmptyRoleAccessMatrix(),
});
