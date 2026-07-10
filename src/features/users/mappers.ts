import type { ApiUser, CreateUserPayload, UpdateUserPayload } from '@/types/user.interface';
import type { ApiRole, CreateRolePayload, UpdateRolePayload } from '@/types/role.interface';
import { formatDateOnly } from '@/utils/format';
import type { UserFormData, UserListItem, RoleListItem, RoleFormData } from './types';
import {
  createEmptyRoleAccessMatrix,
  resolveFlatPermissionsFromMatrix,
} from '@/constants/roleAccessMatrix';
import type { CreatePermissionProfilePayload, UpdatePermissionProfilePayload } from '@/types/permission-profile.interface';
import { normalizeUserCode } from '@/utils/format';

function resolveRoleName(user: ApiUser): string {
  return user.role?.role_name ?? user.roleAccess?.role_name ?? '—';
}

export function toUserListItem(user: ApiUser): UserListItem {
  const created = user.created_at
    ? formatDateOnly(user.created_at)
    : '—';
  const roleName = resolveRoleName(user);
  const primaryLine = user.lines?.[0];
  const lineNames = user.lines?.map((l) => l.name).filter(Boolean) ?? [];

  return {
    id: user.id,
    userId: user.user_id,
    userCode: user.user_code,
    name: user.user_name,
    email: user.email,
    role: roleName,
    roleAccessScope: user.role?.access_scope,
    roleIsCenterAdmin: user.role?.is_center_admin ?? false,
    center: user.assignedCentre?.name ?? '—',
    centreId: user.assignedCentre?.id ?? user.center_id ?? '',
    line: lineNames.length ? lineNames.join(', ') : '—',
    lineId: primaryLine?.id ?? user.line_ids?.[0] ?? '',
    lineIds: user.line_ids ?? [],
    lineNames,
    status: 'Active',
    created,
  };
}

const EMPTY_ACCESS_MATRIX = createEmptyRoleAccessMatrix();

export function toRoleListItem(role: ApiRole): RoleListItem {
  const created = role.created_at
    ? formatDateOnly(role.created_at)
    : '—';
  const access = role.permission?.access ?? EMPTY_ACCESS_MATRIX;
  const permissions = resolveFlatPermissionsFromMatrix(access);

  return {
    id: role.id,
    permissionId: role.permission_id,
    name: role.role_name,
    accessScope: role.access_scope ?? 'centre',
    isCenterAdmin: role.is_center_admin ?? false,
    centres: role.centres ?? [],
    created,
    permissions,
    access,
  };
}

export function toCreatePermissionProfilePayload(form: RoleFormData): CreatePermissionProfilePayload {
  return {
    name: `${form.role_name.trim()} Access`,
    access: form.access,
  };
}

export function toUpdatePermissionProfilePayload(form: RoleFormData): UpdatePermissionProfilePayload {
  return {
    name: `${form.role_name.trim()} Access`,
    access: form.access,
  };
}

export function toCreateRolePayload(
  form: RoleFormData,
  permissionId: string,
): CreateRolePayload {
  return {
    role_name: form.role_name.trim(),
    permission_id: permissionId,
    access_scope: form.access_scope,
    is_center_admin: form.access_scope === 'centre' ? form.is_center_admin : false,
    // Only meaningful for a Super Admin creating a centre role; backend forces
    // the centre for centre-scoped actors and ignores it for global roles.
    center_ids: form.access_scope === 'centre' ? form.center_ids : undefined,
  };
}

export function toUpdateRolePayload(form: RoleFormData): UpdateRolePayload {
  return {
    role_name: form.role_name.trim(),
    access_scope: form.access_scope,
    is_center_admin: form.access_scope === 'centre' ? form.is_center_admin : false,
    // Global role → no centres; centre role → the picked centres. Backend
    // ignores this for centre-scoped actors (locked to their own centre).
    center_ids: form.access_scope === 'centre' ? form.center_ids : [],
  };
}

export function toCreatePayload(form: UserFormData, roleId: string): CreateUserPayload {
  return {
    user_code: normalizeUserCode(form.user_code),
    user_name: form.name.trim(),
    email: form.email.trim().toLowerCase(),
    role_id: roleId,
    password: form.password,
    center_id: form.center || undefined,
    line_ids: form.lineIds.length ? form.lineIds : undefined,
  };
}

export function toUpdatePayload(form: UserFormData, roleId?: string): UpdateUserPayload {
  return {
    user_name: form.name.trim(),
    email: form.email.trim().toLowerCase(),
    user_code: normalizeUserCode(form.user_code),
    ...(roleId ? { role_id: roleId } : {}),
    center_id: form.center || null,
    line_ids: form.lineIds,
  };
}

export function userFormFromListItem(user: UserListItem): UserFormData {
  return {
    user_code: user.userCode,
    name: user.name,
    email: user.email,
    role: user.role,
    center: user.centreId || '',
    lineIds: user.lineIds ?? [],
    password: '',
    confirmPassword: '',
  };
}
