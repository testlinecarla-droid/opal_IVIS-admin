"use client";

import PermissionRoute from '@/features/auth/components/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import AdminDashboardPage from '@/features/dashboard/components/AdminDashboardPage';

export default function AdminDashboardRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.DASHBOARD_VIEW}>
      <AdminDashboardPage />
    </PermissionRoute>
  );
}
