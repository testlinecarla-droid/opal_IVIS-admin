"use client";

import PermissionRoute from '@/router/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import ReportsPage from '@/views/reports/ReportsPage';

export default function ReportsRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.REPORTS_VIEW}>
      <ReportsPage />
    </PermissionRoute>
  );
}
