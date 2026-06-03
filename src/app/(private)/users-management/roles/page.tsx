"use client";

import PermissionRoute from '@/router/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import UsersPage from '@/views/users/UsersPage';

export default function UsersRolesRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.PERMISSIONS_VIEW}>
      <UsersPage />
    </PermissionRoute>
  );
}
