import type { ApiAnprCapture } from '@/types/anpr-capture.interface';
import { formatDateTime } from '@/utils/format';
import type { AnprCaptureListItem } from './types';

export function toAnprCaptureListItem(row: ApiAnprCapture): AnprCaptureListItem {
  // ANPR captures have no status of their own — it reflects the linked ROP
  // verification: once ROP is fetched/verified the capture is "Validated".
  const ropVerified = row.rop_verifications?.some((r) => r.fetch_status === 'Fetched') ?? false;

  return {
    id: row.id,
    plate: row.plate_number,
    captureTime: formatDateTime(row.capture_time),
    cameraId: row.camera?.code ?? row.camera?.name ?? row.camera_id,
    confidence: row.plate_confidence != null ? `${row.plate_confidence}%` : '—',
    status: ropVerified ? 'Validated' : 'Pending',
    raw: row,
  };
}
