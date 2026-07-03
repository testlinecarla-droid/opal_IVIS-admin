import type { ApiCentre } from '@/types/center.interface';

/** `CM` + zero-padded centre id (e.g. 1 → "CM001"). Mirrors the backend util. */
export function formatCentreCode(centreId: number): string {
  return `CM${String(centreId).padStart(3, '0')}`;
}

/**
 * Best-effort preview of the next auto-generated centre code, from the loaded
 * centres list. The backend is authoritative (it uses the real sequence).
 */
export function nextCentreCodePreview(centres: ApiCentre[]): string {
  const maxId = centres.reduce((max, c) => Math.max(max, c.centre_id ?? 0), 0);
  return formatCentreCode(maxId + 1);
}
