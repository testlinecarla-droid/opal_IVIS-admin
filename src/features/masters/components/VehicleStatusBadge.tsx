import React from 'react';
import type { VehicleMasterStatus } from '@/types/vehicle.interface';
import { StatusBadge } from '@/components/ui/StatusBadge';

interface VehicleStatusBadgeProps {
  status: VehicleMasterStatus;
}

export const VehicleStatusBadge: React.FC<VehicleStatusBadgeProps> = ({ status }) => {
  return <StatusBadge status={status} />;
};
