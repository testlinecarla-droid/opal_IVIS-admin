"use client";

import PermissionRoute from '@/router/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import DashboardPage from '@/views/dashboard/DashboardPage';

export default function DashboardRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.DASHBOARD_VIEW}>
      <DashboardPage />
    </PermissionRoute>
  );
}
