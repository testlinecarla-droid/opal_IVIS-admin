export interface ApiChargeCategory {
  id: string;
  category_id: number;
  vehicle_weight: string;
  engine_capacity?: string;
  fees: number;
  status: 'Active' | 'Inactive';
  created_at: string;
  updated_at: string;
}

export interface CreateChargeCategoryPayload {
  vehicle_weight: string;
  engine_capacity?: string;
  fees: number;
  status?: 'Active' | 'Inactive';
}

export interface UpdateChargeCategoryPayload {
  vehicle_weight?: string;
  engine_capacity?: string;
  fees?: number;
  status?: 'Active' | 'Inactive';
}

export interface ChargeCategoryListParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
  nonPaginated?: boolean;
}
