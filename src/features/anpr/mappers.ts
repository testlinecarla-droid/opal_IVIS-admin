import type { ApiAnprCapture } from '@/types/anpr-capture.interface';
import { formatDateTime } from '@/utils/format';
import { formatConfidence } from '@/lib/confidence';
import type { AnprCaptureListItem } from './types';

/**
 * The API sort field behind each sortable column of the ANPR list, keyed by
 * the column's accessorKey. Must stay within the backend DAO's
 * allowedSortFields — anything else is rejected with a 400.
 */
export const ANPR_CAPTURE_SORT_FIELDS: Record<string, string> = {
  plate: 'plate_number',
  vehicleType: 'vehicle_type',
  vehicleColour: 'vehicle_color',
  plateColor: 'plate_color',
  confidenceValue: 'plate_confidence',
  integration: 'camera.integration_method',
  status: 'status',
  capturedAt: 'capture_time',
};

export function toAnprCaptureListItem(row: ApiAnprCapture): AnprCaptureListItem {
  // The capture status is now persisted and only becomes "Validated" when an
  // operator validates it (which queues an appointment). A failed/absent ROP
  // fetch therefore leaves it "Pending".
  return {
    id: row.id,
    plate: row.plate_number,
    plateColor: row.plate_color,
    plateSize: row.plate_size,
    captureTime: formatDateTime(row.capture_time),
    capturedAt: formatDateTime(row.capture_time),
    lastUpdated: formatDateTime(row.updated_at ?? row.created_at),
    cameraId: row.camera?.code ?? row.camera?.name ?? row.camera_id,
    vehicleType: row.vehicle_type,
    vehicleColour: row.vehicle_color,
    integration: row.camera?.integration_method?.toUpperCase(),
    imageUrl: row.image_url,
    confidence: formatConfidence(row.plate_confidence),
    confidenceValue: row.plate_confidence,
    status: (row.status ?? 'Pending') as AnprCaptureListItem['status'],
    raw: row,
  };
}
