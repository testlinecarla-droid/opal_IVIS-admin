import type { ApiTransactionCustomer } from '@/types/customer-transaction.interface';
import type { CustomerListItem } from './types';

export function toCustomerListItem(row: ApiTransactionCustomer): CustomerListItem {
  const vr = row.vehicleRecord;
  return {
    id: row.id,
    name: row.customer_name,
    phone: row.customer_phone_number,
    idNumber: row.id_number ?? '—',
    plate: vr?.plate_number ?? row.plate_number ?? '—',
    chassis: vr?.chassis_no ?? row.chassis_no ?? '—',
    vehicle: vr?.vehicle_type ?? '—',
    raw: row,
  };
}
