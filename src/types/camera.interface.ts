import type { ApiLine } from './line.interface';

export interface ApiCamera {
  id: string;
  camera_id: number;
  camera_name: string;
  code: string;
  line_id?: string;
  line_ids?: string[];
  line?: ApiLine;
  lines?: ApiLine[];
  ip_address: string;
  port: number;
  username?: string;
  password?: string;
  integration_method?: 'ftp' | 'http';
  ftp_directory?: string;
  is_online: boolean;
  /** False = ROP lookup skipped for vehicles this camera captures. */
  rop_enabled?: boolean;
  last_event_at?: string;
  last_health_check?: string;
  description?: string;
  status: 'Active' | 'Inactive';
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface CreateCameraPayload {
  camera_name: string;
  code: string;
  line_id?: string;
  line_ids?: string[];
  ip_address: string;
  port: number;
  username?: string;
  password?: string;
  integration_method?: 'ftp' | 'http';
  ftp_directory?: string;
  description?: string;
  status?: 'Active' | 'Inactive';
  rop_enabled?: boolean;
}

export interface UpdateCameraPayload {
  camera_name?: string;
  code?: string;
  line_id?: string;
  line_ids?: string[];
  ip_address?: string;
  port?: number;
  username?: string;
  password?: string;
  integration_method?: 'ftp' | 'http';
  ftp_directory?: string;
  description?: string;
  status?: 'Active' | 'Inactive';
  rop_enabled?: boolean;
}

export interface CameraListParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
}
