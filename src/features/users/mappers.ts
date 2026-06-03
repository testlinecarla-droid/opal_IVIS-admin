import type { ApiUser, CreateUserPayload, UpdateUserPayload } from '../../interfaces/user.interface';
import type { ApiRole } from '../../interfaces/role.interface';
import type { UserFormData, UserListItem, RoleListItem, RoleFormData } from './types';
import {
  matrixFromFlatPermissions,
  resolveFlatPermissionsFromMatrix,
} from '../../constants/roleAccessMatrix';
import type { CreatePermissionProfilePayload, UpdatePermissionProfilePayload } from '../../interfaces/permission-profile.interface';

function resolveRoleName(user: ApiUser): string {
  return user.role?.role_name ?? user.roleAccess?.role_name ?? '—';
}

export function toUserListItem(user: ApiUser): UserListItem {
  const created = user.created_at
    ? new Date(user.created_at).toISOString().split('T')[0]
    : '—';
  const roleName = resolveRoleName(user);
  const primaryLine = user.lines?.[0];
  const lineNames = user.lines?.map((l) => l.name).filter(Boolean).join(', ') ?? '—';

  return {
    id: user.id,
    userId: user.user_id,
    userCode: user.user_code,
    name: user.user_name,
    email: user.email,
    role: roleName,
    centre: user.assignedCentre?.name ?? '—',
    centreId: user.assignedCentre?.id ?? user.center_id ?? '',
    line: lineNames,
    lineId: primaryLine?.id ?? user.line_ids?.[0] ?? '',
    lineIds: user.line_ids ?? [],
    status: 'Active',
    created,
  };
}

const EMPTY_ACCESS_MATRIX = matrixFromFlatPermissions([]);

export function toRoleListItem(role: ApiRole): RoleListItem {
  const created = role.created_at
    ? new Date(role.created_at).toISOString().split('T')[0]
    : '—';
  const access = role.permission?.access ?? EMPTY_ACCESS_MATRIX;
  const permissions = resolveFlatPermissionsFromMatrix(access);

  return {
    id: role.id,
    permissionId: role.permission_id,
    name: role.role_name,
    created,
    permissions,
    access,
  };
}

export function toCreatePermissionProfilePayload(form: RoleFormData): CreatePermissionProfilePayload {
  return {
    name: `${form.role_name.trim()} Access`,
    access: matrixFromFlatPermissions(form.permissions),
  };
}

export function toUpdatePermissionProfilePayload(form: RoleFormData): UpdatePermissionProfilePayload {
  return {
    name: `${form.role_name.trim()} Access`,
    access: matrixFromFlatPermissions(form.permissions),
  };
}

export function toCreateRolePayload(
  form: RoleFormData,
  permissionId: string,
): { role_name: string; permission_id: string } {
  return {
    role_name: form.role_name.trim(),
    permission_id: permissionId,
  };
}

export function toUpdateRolePayload(form: RoleFormData): { role_name: string } {
  return {
    role_name: form.role_name.trim(),
  };
}

export function toCreatePayload(form: UserFormData, roleId: string): CreateUserPayload {
  return {
    user_code: form.user_code.trim().toUpperCase(),
    user_name: form.name.trim(),
    email: form.email.trim().toLowerCase(),
    role_id: roleId,
    password: form.password,
    center_id: form.centre || undefined,
    line_ids: form.line ? [form.line] : undefined,
  };
}

export function toUpdatePayload(form: UserFormData, roleId?: string): UpdateUserPayload {
  return {
    user_name: form.name.trim(),
    email: form.email.trim().toLowerCase(),
    user_code: form.user_code.trim().toUpperCase(),
    ...(roleId ? { role_id: roleId } : {}),
    center_id: form.centre || null,
    line_ids: form.line ? [form.line] : [],
  };
}

export function userFormFromListItem(user: UserListItem): UserFormData {
  return {
    user_code: user.userCode,
    name: user.name,
    email: user.email,
    role: user.role,
    centre: user.centreId || '',
    line: user.lineId || user.lineIds[0] || '',
    password: '',
    confirmPassword: '',
  };
}
