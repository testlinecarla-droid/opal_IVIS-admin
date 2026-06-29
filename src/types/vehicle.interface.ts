export const VEHICLE_MASTER_STATUSES = ['Active', 'Inactive', 'Suspended'] as const;

export type VehicleMasterStatus = (typeof VEHICLE_MASTER_STATUSES)[number];

/** Vehicle body type — fixed dropdown list (mirrors backend VEHICLE_TYPES). */
export const VEHICLE_TYPES = [
  'Sedan',
  'SUV',
  'Hatchback',
  'Van',
  'Pickup',
  'Truck',
  'Bus',
  'Tractor',
  'Two-Wheeler',
] as const;

export type VehicleType = (typeof VEHICLE_TYPES)[number];

export interface ApiVehicle {
  id: string;
  vehicle_id: number;
  name: string;
  code: string;
  vin_no?: string;
  vehicle_type?: string;
  charge_category_id?: string | null;
  chargeCategory?: { id: string; vehicle_weight: string; engine_capacity: string };
  description?: string;
  status: VehicleMasterStatus;
  created_by?: string;
  created_at: string;
  updated_at: string;
}

export interface CreateVehiclePayload {
  vehicle_id?: number;
  name: string;
  code: string;
  vin_no?: string;
  vehicle_type?: string;
  charge_category_id?: string;
  description?: string;
  status?: VehicleMasterStatus;
}

export interface UpdateVehiclePayload {
  name?: string;
  code?: string;
  vin_no?: string;
  vehicle_type?: string;
  charge_category_id?: string;
  description?: string;
  status?: VehicleMasterStatus;
}

export interface VehicleListParams {
  page?: number;
  limit?: number;
  search?: string;
  sortBy?: string;
  sortOrder?: 'ASC' | 'DESC';
  nonPaginated?: boolean;
}

export interface VehicleFormState {
  name: string;
  code: string;
  vin_no: string;
  vehicle_type: string;
  charge_category_id: string;
  description: string;
  status: VehicleMasterStatus;
}
