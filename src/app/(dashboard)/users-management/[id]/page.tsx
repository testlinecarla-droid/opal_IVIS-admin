"use client";

import PermissionRoute from '@/features/auth/components/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import UserDetailPage from '@/features/users/components/UserDetailPage';

export default function UserDetailRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.USER_VIEW}>
      <UserDetailPage />
    </PermissionRoute>
  );
}
