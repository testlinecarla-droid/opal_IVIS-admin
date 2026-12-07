import type { ApiPaymentTransaction } from '@/types/payment-transaction.interface';
import type { PaymentTransactionListItem } from './types';

/**
 * The API sort field behind each sortable column of the Payments list, keyed
 * by the column's accessorKey. Must stay within the backend DAO's
 * allowedSortFields — anything else is rejected with a 400.
 */
export const PAYMENT_SORT_FIELDS: Record<string, string> = {
  displayId: 'payment_id',
  customer: 'customer.owner_name',
  vehicle: 'vehicleRecord.plate_number',
  jobDisplayId: 'job.job_id',
  total: 'grand_total',
  mode: 'paymentType.name',
  // FOC is derived (Paid with a zero total), so it sorts among Paid.
  type: 'status',
};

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
