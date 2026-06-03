"use client";

import PermissionRoute from '@/router/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import FileProcessingPage from '@/views/file-processing/FileProcessingPage';

export default function FileProcessingRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.FILE_PROCESSING_VIEW}>
      <FileProcessingPage />
    </PermissionRoute>
  );
}
