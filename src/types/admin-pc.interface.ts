import type { ApiCentre } from './center.interface';

export interface ApiAdminPc {
  id: string;
  admin_pc_id: number;
  name: string;
  code: string;
  ip_address: string;
  in_file_path?: string;
  out_file_path?: string;
  line_ids?: string[];
  lines?: Array<{
    id: string;
    line_id: number;
    name: string;
    code: string;
    centre?: { id: string; centre_name: string; code: string };
  }>;
  description?: string;
  center_id?: string;
  centre?: ApiCentre;
  status: 'Active' | 'Inactive';
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface CreateAdminPcPayload {
  name: string;
  code?: string;
  ip_address: string;
  in_file_path?: string;
  out_file_path?: string;
  line_ids: string[];
  description?: string;
  center_id?: string;
  status?: 'Active' | 'Inactive';
}

export interface UpdateAdminPcPayload {
  name?: string;
  code?: string;
  ip_address?: string;
  in_file_path?: string;
  out_file_path?: string;
  line_ids?: string[];
  description?: string;
  center_id?: string;
  status?: 'Active' | 'Inactive';
}

export interface AdminPcListParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
  line_id?: string;
  center_id?: string;
}
