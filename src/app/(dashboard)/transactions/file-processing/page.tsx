"use client";

import PermissionRoute from '@/features/auth/components/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import FileProcessingPage from '@/features/file-processing/components/FileProcessingPage';

export default function FileProcessingRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.FILE_PROCESSING_VIEW}>
      <FileProcessingPage />
    </PermissionRoute>
  );
}
