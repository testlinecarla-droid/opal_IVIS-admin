import type { ApiPaymentTransaction } from '@/types/payment-transaction.interface';
import type { PaymentTransactionListItem } from './types';

function resolveDisplayType(row: ApiPaymentTransaction): string {
  if (row.status === 'Paid' && Number(row.grand_total) === 0) {
    return 'FOC';
  }
  return row.status;
}

export function toPaymentTransactionListItem(
  row: ApiPaymentTransaction,
): PaymentTransactionListItem {
  return {
    id: row.id,
    displayId: `#${row.payment_id}`,
    customer: row.customer?.owner_name ?? '—',
    vehicle: row.vehicleRecord?.plate_number ?? '—',
    jobDisplayId: row.job?.job_id != null ? `#J${String(row.job.job_id).padStart(2, '0')}` : '—',
    total: `OMR ${Number(row.grand_total).toFixed(2)}`,
    mode: row.paymentType?.name ?? '—',
    type: resolveDisplayType(row),
    raw: row,
  };
}
