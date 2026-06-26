import type { ApiTransactionCustomer } from '@/types/customer-transaction.interface';
import type { CustomerListItem } from './types';

export function toCustomerListItem(row: ApiTransactionCustomer): CustomerListItem {
  const vr = row.vehicleRecord;
  return {
    id: row.id,
    name: row.customer_name,
    phone: row.phone,
    idNumber: row.id_number ?? '—',
    plate: vr?.plate_number ?? row.chassis_no ?? '—',
    chassis: vr?.chassis_no ?? row.chassis_no ?? '—',
    vehicle: vr?.vehicle_type ?? '—',
    raw: row,
  };
}
