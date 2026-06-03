"use client";

import PermissionRoute from '@/router/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import JobDetailPage from '@/views/job-management/JobDetailPage';

export default function JobDetailRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.JOBS_VIEW}>
      <JobDetailPage />
    </PermissionRoute>
  );
}
