import type { TransactionListParams } from './transaction-list.interface';

export interface ApiTransactionCustomer {
  id: string;
  customer_id: number;
  id_number?: string;
  customer_name: string;
  customer_phone_number: string;
  owner_name?: string;
  owner_phone_number?: string;
  plate_number?: string;
  chassis_no?: string;
  mulkiya_id?: string;
  vehicle_record_id?: string | null;
  created_at: string;
  updated_at?: string;
  vehicleRecord?: {
    id: string;
    plate_number?: string;
    chassis_no?: string;
    vehicle_type?: string;
  };
}

export interface CreateTransactionCustomerPayload {
  customer_name: string;
  customer_phone_number: string;
  owner_name?: string;
  owner_phone_number?: string;
  id_number?: string;
  mulkiya_id?: string;
  vehicle_record_id?: string;
  plate_number?: string;
  plate_color?: string;
  chassis_no?: string;
}

export type UpdateTransactionCustomerPayload = Partial<CreateTransactionCustomerPayload>;

export type TransactionCustomerListParams = TransactionListParams;
