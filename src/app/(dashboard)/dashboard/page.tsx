"use client";

import PermissionRoute from '@/features/auth/components/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import DashboardPage from '@/features/dashboard/components/DashboardPage';

export default function DashboardRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.DASHBOARD_VIEW}>
      <DashboardPage />
    </PermissionRoute>
  );
}
