"use client";

import PermissionRoute from '@/router/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import AppointmentsPage from '@/views/appointments/AppointmentsPage';

export default function AppointmentsRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.APPOINTMENTS_VIEW}>
      <AppointmentsPage />
    </PermissionRoute>
  );
}
