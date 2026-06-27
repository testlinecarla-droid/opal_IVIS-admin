import type { ApiAnprCapture } from '@/types/anpr-capture.interface';
import { formatDateTime } from '@/utils/format';
import type { AnprCaptureListItem } from './types';

export function toAnprCaptureListItem(row: ApiAnprCapture): AnprCaptureListItem {
  // The capture status is now persisted and only becomes "Validated" when an
  // operator validates it (which queues an appointment). A failed/absent ROP
  // fetch therefore leaves it "Pending".
  return {
    id: row.id,
    plate: row.plate_number,
    captureTime: formatDateTime(row.capture_time),
    cameraId: row.camera?.code ?? row.camera?.name ?? row.camera_id,
    confidence: row.plate_confidence != null ? `${row.plate_confidence}%` : '—',
    status: (row.status ?? 'Pending') as AnprCaptureListItem['status'],
    raw: row,
  };
}
