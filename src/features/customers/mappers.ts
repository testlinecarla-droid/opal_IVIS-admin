import type { ApiTransactionCustomer } from '@/types/customer-transaction.interface';
import { formatVehicleType } from '@/utils/format';
import type { CustomerListItem } from './types';

export function toCustomerListItem(row: ApiTransactionCustomer): CustomerListItem {
  const vr = row.vehicleRecord;
  return {
    id: row.id,
    name: row.owner_name,
    phone: row.owner_phone_number,
    idNumber: row.id_number ?? '—',
    plate: vr?.plate_number ?? row.plate_number ?? '—',
    chassis: vr?.chassis_no ?? row.chassis_no ?? '—',
    vehicle: formatVehicleType(vr?.vehicle_type) || '—',
    raw: row,
  };
}
