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
  centerId: string | null;
  centerName: string | null;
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
  /** Owning centre (only used by a Super Admin creating a centre-scoped role). */
  center_id: string;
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
  center_id: '',
  access: createEmptyRoleAccessMatrix(),
});
