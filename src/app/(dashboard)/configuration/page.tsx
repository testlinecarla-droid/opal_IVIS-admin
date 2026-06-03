"use client";

import PermissionRoute from '@/features/auth/components/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import ConfigurationPage from '@/features/configuration/components/ConfigurationPage';

export default function ConfigurationRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.CONFIGURATION_VIEW}>
      <ConfigurationPage />
    </PermissionRoute>
  );
}
