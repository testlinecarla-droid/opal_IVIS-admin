"use client";

import PermissionRoute from '@/features/auth/components/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import ReportsPage from '@/features/reports/components/ReportsPage';

export default function ReportsRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.REPORTS_VIEW}>
      <ReportsPage />
    </PermissionRoute>
  );
}
