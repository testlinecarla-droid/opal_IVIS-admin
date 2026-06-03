"use client";

import PermissionRoute from '@/router/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import UsersPage from '@/views/users/UsersPage';

export default function UsersManagementRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.USER_VIEW}>
      <UsersPage />
    </PermissionRoute>
  );
}
