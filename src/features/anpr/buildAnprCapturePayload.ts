import type { CreateAnprCapturePayload } from '@/types/anpr-capture.interface';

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
  status: 'Pending',
});

export function buildAnprCapturePayload(form: AnprCaptureFormState): CreateAnprCapturePayload {
  const normalized = form.plateNumber.replace(/[^a-zA-Z0-9]/g, '').toUpperCase();
  const captureTime = form.captureTime
    ? new Date(form.captureTime).toISOString()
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
    status: form.status || undefined,
  };
}
