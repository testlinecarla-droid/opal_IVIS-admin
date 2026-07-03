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
  access: createEmptyRoleAccessMatrix(),
});
