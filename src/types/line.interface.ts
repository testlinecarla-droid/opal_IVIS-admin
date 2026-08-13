import type { ApiCentre } from './center.interface';

export interface ApiLine {
  id: string;
  line_id: number;
  name: string;
  code: string;
  centre_id: string;
  centre?: ApiCentre;
  display_order: number;
  /** The appointment provider's lane id (L1, L2 …) — distinct from `code`. */
  provider_lane_id?: string | null;
  description?: string;
  in_file_path?: string | null;
  out_file_path?: string | null;
  status: 'Active' | 'Inactive';
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface CreateLinePayload {
  name: string;
  code: string;
  centre_id: string;
  display_order: number;
  provider_lane_id?: string | null;
  description?: string;
  status?: 'Active' | 'Inactive';
}

export interface UpdateLinePayload {
  name?: string;
  code?: string;
  centre_id?: string;
  display_order?: number;
  provider_lane_id?: string | null;
  description?: string;
  in_file_path?: string;
  out_file_path?: string;
  status?: 'Active' | 'Inactive';
}

export interface LineListParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
  nonPaginated?: boolean;
  centre_id?: string;
}

/** One selectable provider lane, annotated with what currently holds it. */
export interface ApiLaneOption {
  lane_id: string;
  name: string;
  held_by_line_code: string | null;
  held_by_line_id: string | null;
  /** True when the holding line has an active job, so it cannot be swapped. */
  locked: boolean;
  lock_reason: string | null;
}
