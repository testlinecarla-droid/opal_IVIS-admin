import type { ApiAnprCapture } from '@/types/anpr-capture.interface';

export interface AnprCaptureListItem {
  id: string;
  plate: string;
  plateColor?: string;
  plateSize?: string;
  captureTime: string;
  capturedAt: string;
  lastUpdated: string;
  cameraId: string;
  vehicleType?: string;
  vehicleColour?: string;
  integration?: string;
  imageUrl?: string;
  confidence: string;
  confidenceValue?: number;
  status: 'Validated' | 'Pending' | 'Rejected';
  raw: ApiAnprCapture;
}
