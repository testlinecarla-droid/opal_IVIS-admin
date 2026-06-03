"use client";

import PermissionRoute from '@/features/auth/components/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import VehicleRecordsPage from '@/features/anpr/components/VehicleRecordsPage';

export default function VehicleRecordsRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.VEHICLE_RECORDS_VIEW}>
      <VehicleRecordsPage />
    </PermissionRoute>
  );
}
