import type { CreateAnprCapturePayload } from '@/types/anpr-capture.interface';
import { omanInputToISO } from '@/utils/format';

export interface AnprCaptureFormState {
  plateNumber: string;
  cameraId: string;
  captureTime: string;
  plateConfidence: string;
  lineId: string;
  direction: string;
  plateColor: string;
  vehicleType: string;
  vehicleColor: string;
  vehicleBrand: string;
  plateSize: string;
  plateType: string;
  category: string;
  status: string;
}

export const emptyAnprCaptureForm = (): AnprCaptureFormState => ({
  plateNumber: '',
  cameraId: '',
  captureTime: '',
  plateConfidence: '',
  lineId: '',
  direction: '',
  plateColor: '',
  vehicleType: '',
  vehicleColor: '',
  vehicleBrand: '',
  plateSize: '',
  plateType: '',
  category: '',
  status: 'Pending',
});

export function buildAnprCapturePayload(form: AnprCaptureFormState): CreateAnprCapturePayload {
  const normalized = form.plateNumber.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const captureTime = form.captureTime
    ? omanInputToISO(form.captureTime)
    : new Date().toISOString();

  return {
    plate_number: form.plateNumber.trim(),
    normalized_plate: normalized || undefined,
    capture_time: captureTime,
    camera_id: form.cameraId,
    plate_confidence: form.plateConfidence ? Number(form.plateConfidence) : undefined,
    line_id: form.lineId.trim() || undefined,
    direction: form.direction.trim() || undefined,
    plate_color: form.plateColor.trim() || undefined,
    vehicle_type: form.vehicleType.trim() || undefined,
    vehicle_color: form.vehicleColor.trim() || undefined,
    vehicle_brand: form.vehicleBrand.trim() || undefined,
    plate_size: form.plateSize.trim() || undefined,
    plate_type: form.plateType.trim() || undefined,
    category: form.category.trim() || undefined,
    status: form.status || undefined,
  };
}
