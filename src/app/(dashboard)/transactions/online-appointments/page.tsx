"use client";

import PermissionRoute from '@/features/auth/components/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import OnlineAppointmentsPage from '@/features/online-appointments/components/OnlineAppointmentsPage';

export default function OnlineAppointmentsRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.APPOINTMENTS_VIEW}>
      <OnlineAppointmentsPage />
    </PermissionRoute>
  );
}
