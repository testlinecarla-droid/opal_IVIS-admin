"use client";

import PermissionRoute from '@/router/PermissionRoute';
import { PERMISSIONS } from '@/constants/permissions';
import VehicleRecordsPage from '@/views/vehicle-records/VehicleRecordsPage';

export default function VehicleRecordsRoutePage() {
  return (
    <PermissionRoute required={PERMISSIONS.VEHICLE_RECORDS_VIEW}>
      <VehicleRecordsPage />
    </PermissionRoute>
  );
}
