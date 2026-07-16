import type { ApiRopVerification } from '@/types/rop-verification.interface';

export interface RopVerificationListItem {
  id: string;
  owner: string;
  make: string;
  model: string;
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
