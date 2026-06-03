"use client";

import PermissionRoute from '@/router/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import RopManagementPage from '@/views/rop-management/RopManagementPage';

export default function RopManagementRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.ROP_VIEW}>
      <RopManagementPage />
    </PermissionRoute>
  );
}
