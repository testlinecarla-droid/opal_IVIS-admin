"use client";

import PermissionRoute from '@/features/auth/components/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import SyncLogPage from '@/features/sync/components/SyncLogPage';

export default function SyncLogRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.CONFIGURATION_VIEW}>
      <SyncLogPage />
    </PermissionRoute>
  );
}
