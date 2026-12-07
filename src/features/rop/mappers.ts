import { formatDateTime } from '@/utils/format';
import type { ApiRopVerification } from '@/types/rop-verification.interface';
import type { RopVerificationListItem } from './types';

/**
 * The API sort field behind each sortable column of the ROP list, keyed by
 * the column's accessorKey. Must stay within the backend DAO's
 * allowedSortFields — anything else is rejected with a 400.
 */
export const ROP_VERIFICATION_SORT_FIELDS: Record<string, string> = {
  regNo: 'reg_no',
  owner: 'owner_name',
  makeModel: 'vehicle_make',
  fetchedAt: 'fetched_at',
  fetchStatus: 'fetch_status',
};

export function toRopVerificationListItem(row: ApiRopVerification): RopVerificationListItem {
  return {
    id: row.id,
    owner: row.owner_name ?? '—',
    ownerPhone: row.owner_phone ?? '—',
    mulkiyaId: row.mulkiya_id ?? '—',
    make: row.vehicle_make ?? '—',
    model: row.vehicle_model ?? '—',
    makeModel:
      [row.vehicle_make, row.vehicle_model].filter(Boolean).join(' ') || '—',
    regNo: row.reg_no ?? row.anpr_capture?.plate_number ?? '—',
    plateColor: row.anpr_capture?.plate_color ?? '—',
    chassisNo: row.chassis_no ?? '—',
    insurance: row.insurance ?? '—',
    regExpiry: row.reg_expiry ? String(row.reg_expiry).slice(0, 10) : '—',
    fetchStatus: row.fetch_status,
    fetchedAt: row.fetched_at ? formatDateTime(row.fetched_at) : '—',
    rawResponse: row.raw_response ?? null,
    raw: row,
  };
}
