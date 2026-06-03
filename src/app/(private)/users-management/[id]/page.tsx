"use client";

import PermissionRoute from '@/router/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import UserDetailPage from '@/views/users/UserDetailPage';

export default function UserDetailRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.USER_VIEW}>
      <UserDetailPage />
    </PermissionRoute>
  );
}
