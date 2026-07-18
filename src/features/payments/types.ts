import type { ApiPaymentTransaction } from '@/types/payment-transaction.interface';

export interface PaymentTransactionListItem {
  id: string;
  displayId: string;
  customer: string;
  vehicle: string;
  jobDisplayId: string;
  total: string;
  mode: string;
  type: string;
  raw: ApiPaymentTransaction;
}
export type PaymentFormType = 'Paid' | 'FOC';

export interface PaymentFormState {
  jobId: string;
  customerName: string;
  vehicleNumber: string;
  vehicleType: string;
  vehicleCategory: string;
  amount: string;
  paymentType: PaymentFormType;
  paymentMode: string;
  customerId?: string;
  vehicleRecordId?: string;
}

export const emptyPaymentForm = (): PaymentFormState => ({
  jobId: '',
  customerName: '',
  vehicleNumber: '',
  vehicleType: '',
  vehicleCategory: '',
  amount: '',
  paymentType: 'Paid',
  paymentMode: 'Cash',
  customerId: undefined,
  vehicleRecordId: undefined,
});
