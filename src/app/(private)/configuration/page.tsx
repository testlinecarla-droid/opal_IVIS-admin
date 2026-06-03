"use client";

import PermissionRoute from '@/router/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import ConfigurationPage from '@/views/configuration/ConfigurationPage';

export default function ConfigurationRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.CONFIGURATION_VIEW}>
      <ConfigurationPage />
    </PermissionRoute>
  );
}
