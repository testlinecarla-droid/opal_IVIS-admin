"use client";

import PermissionRoute from '@/features/auth/components/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import JobManagementPage from '@/features/jobs/components/JobManagementPage';

export default function JobManagementRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.JOBS_VIEW}>
      <JobManagementPage />
    </PermissionRoute>
  );
}
