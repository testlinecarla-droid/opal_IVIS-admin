"use client";

import PermissionRoute from '@/features/auth/components/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import JobDetailPage from '@/features/jobs/components/JobDetailPage';

export default function JobDetailRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.JOBS_VIEW}>
      <JobDetailPage />
    </PermissionRoute>
  );
}
