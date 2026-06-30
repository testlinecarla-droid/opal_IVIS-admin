"use client";

import PermissionRoute from '@/features/auth/components/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import AppointmentsPage from '@/features/appointments/components/AppointmentsPage';

export default function WalkInAppointmentsRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.APPOINTMENTS_VIEW}>
      <AppointmentsPage lockedBookingType="Walk-in" />
    </PermissionRoute>
  );
}
