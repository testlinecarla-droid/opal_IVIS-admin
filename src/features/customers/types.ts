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
  customer_name: string;
  phone: string;
  alternate_phone: string;
  owner_name: string;
  owner_phone_number: string;
  id_number: string;
  mulkiya_id: string;
  chassis_no: string;
  plate_number: string;
  plate_color: string;
}

export const emptyCustomerForm = (): CustomerFormState => ({
  customer_name: '',
  phone: '',
  alternate_phone: '',
  owner_name: '',
  owner_phone_number: '',
  id_number: '',
  mulkiya_id: '',
  chassis_no: '',
  plate_number: '',
  plate_color: '',
});
