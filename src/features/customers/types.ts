import type { ApiTransactionCustomer } from '@/types/customer-transaction.interface';

export interface CustomerListItem {
  id: string;
  name: string;
  phone: string;
  idNumber: string;
  plate: string;
  chassis: string;
  vehicle: string;
  raw: ApiTransactionCustomer;
}

export interface CustomerFormState {
  owner_name: string;
  owner_phone_number: string;
  driver_name: string;
  driver_phone_number: string;
  mulkiya_id: string;
  chassis_no: string;
  plate_number: string;
  plate_color: string;
}

export const emptyCustomerForm = (): CustomerFormState => ({
  owner_name: '',
  owner_phone_number: '',
  driver_name: '',
  driver_phone_number: '',
  mulkiya_id: '',
  chassis_no: '',
  plate_number: '',
  plate_color: '',
});
