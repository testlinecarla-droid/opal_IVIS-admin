"use client";

import PermissionRoute from '@/features/auth/components/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import UsersPage from '@/features/users/components/UsersPage';

export default function UsersRolesRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.PERMISSIONS_VIEW}>
      <UsersPage />
    </PermissionRoute>
  );
}
