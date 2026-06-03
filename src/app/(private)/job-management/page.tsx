"use client";

import PermissionRoute from '@/router/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import JobManagementPage from '@/views/job-management/JobManagementPage';

export default function JobManagementRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.JOBS_VIEW}>
      <JobManagementPage />
    </PermissionRoute>
  );
}
