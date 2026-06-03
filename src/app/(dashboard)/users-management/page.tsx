"use client";

import PermissionRoute from '@/features/auth/components/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import UsersPage from '@/features/users/components/UsersPage';

export default function UsersManagementRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.USER_VIEW}>
      <UsersPage />
    </PermissionRoute>
  );
}
