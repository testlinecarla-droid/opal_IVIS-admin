"use client";

import PermissionRoute from '@/features/auth/components/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import RopManagementPage from '@/features/rop/components/RopManagementPage';

export default function RopManagementRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.ROP_VIEW}>
      <RopManagementPage />
    </PermissionRoute>
  );
}
