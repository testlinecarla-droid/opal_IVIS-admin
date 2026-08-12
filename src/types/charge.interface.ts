export interface ApiCharge {
  id: string;
  charge_id: number;
  centre_id?: string;
  centre?: { id: string; centre_name: string; code: string };
  vehicle_type: string;
  charge_category_id?: string;
  chargeCategory?: { id: string; category_id: number; vehicle_weight: string; engine_capacity: string };
  category?: string;
  center_charges: number;
  rop_charges: number;
  category_charges: number;
  vat_percent: number;
  grand_total: number;
  validate_to: string;
  status: 'Active' | 'Inactive';
  is_enabled: boolean;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface CreateChargePayload {
  centre_id?: string;
  vehicle_type: string;
  charge_category_id: string;
  category?: string;
  center_charges: number;
  rop_charges: number;
  category_charges: number;
  vat_percent: number;
  validate_to: string;
  status?: 'Active' | 'Inactive';
  is_enabled?: boolean;
}

export interface UpdateChargePayload {
  centre_id?: string;
  vehicle_type?: string;
  charge_category_id?: string;
  category?: string;
  center_charges?: number;
  rop_charges?: number;
  category_charges?: number;
  vat_percent?: number;
  validate_to?: string;
  status?: 'Active' | 'Inactive';
  is_enabled?: boolean;
}

export interface ChargeListParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
  nonPaginated?: boolean;
}
