import type { ApiRopVerification } from '@/types/rop-verification.interface';

export interface RopVerificationListItem {
  id: string;
  owner: string;
  ownerPhone: string;
  mulkiyaId: string;
  make: string;
  model: string;
  /** "Kia Sportage" — the table shows one column, the drawer shows both. */
  makeModel: string;
  regNo: string;
  plateColor: string;
  chassisNo: string;
  insurance: string;
  regExpiry: string;
  fetchStatus: string;
  fetchedAt: string;
  rawResponse: Record<string, unknown> | null;
  raw: ApiRopVerification;
}
