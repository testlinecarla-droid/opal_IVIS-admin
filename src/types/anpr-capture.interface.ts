import type { TransactionListParams } from './transaction-list.interface';

export interface ApiAnprCapture {
  id: string;
  anpr_capture_id: number;
  plate_number: string;
  normalized_plate?: string;
  plate_confidence?: number;
  capture_time: string;
  camera_id: string;
  line_id?: string;
  direction?: string;
  plate_color?: string;
  vehicle_type?: string;
  vehicle_color?: string;
  vehicle_brand?: string;
  plate_size?: string;
  plate_type?: string;
  category?: string;
  image_url?: string;
  scene_image_url?: string;
  status?: string;
  created_at: string;
  updated_at?: string;
  camera?: {
    id: string;
    name?: string;
    code?: string;
    integration_method?: string;
    ip_address?: string;
    line?: {
      id: string;
      name?: string;
      code?: string;
      centre?: { id: string; name?: string; code?: string };
    };
  };
  rop_verifications?: { id: string; fetch_status: string }[];
}

export interface CreateAnprCapturePayload {
  plate_number: string;
  capture_time: string;
  camera_id: string;
  normalized_plate?: string;
  plate_confidence?: number;
  line_id?: string;
  direction?: string;
  plate_color?: string;
  vehicle_type?: string;
  vehicle_color?: string;
  vehicle_brand?: string;
  plate_size?: string;
  plate_type?: string;
  category?: string;
  image_url?: string;
  status?: string;
}

export type UpdateAnprCapturePayload = Partial<CreateAnprCapturePayload>;

export type AnprCaptureListParams = TransactionListParams;
