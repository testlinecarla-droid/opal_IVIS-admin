import type { TransactionListParams } from './transaction-list.interface';

export interface ApiRopVerification {
  id: string;
  rop_verification_id: number;
  anpr_capture_id: string;
  owner_name?: string;
  /**
   * ROP registers a vehicle and its owner. There is deliberately no driver
   * here — whoever is driving today is not on that record, so it is collected
   * from the customer instead.
   */
  owner_phone?: string;
  mulkiya_id?: string;
  vehicle_make?: string;
  vehicle_model?: string;
  /**
   * ROP's own reading of the vehicle, kept separate from what the camera saw.
   * The entity has carried these three since the orchestration path started
   * writing them; only this type had not caught up.
   */
  vehicle_type?: string;
  vehicle_color?: string;
  plate_color?: string;
  reg_no?: string;
  chassis_no?: string;
  insurance?: string;
  reg_expiry?: string;
  fetch_status: string;
  raw_response?: Record<string, unknown> | null;
  fetched_at?: string | null;
  created_at: string;
  updated_at?: string;
  /**
   * The capture this lookup was made for. `vehicle_brand` is what the camera
   * read off the car — independent of ROP, so the two can be compared.
   */
  anpr_capture?: {
    id: string;
    plate_number?: string;
    plate_color?: string;
    vehicle_brand?: string | null;
  };
}

export interface CreateRopVerificationPayload {
  anpr_capture_id: string;
  owner_name?: string;
  owner_phone?: string;
  mulkiya_id?: string;
  vehicle_make?: string;
  vehicle_model?: string;
  reg_no?: string;
  chassis_no?: string;
  insurance?: string;
  reg_expiry?: string;
  fetch_status?: string;
}

export type UpdateRopVerificationPayload = Partial<
  Omit<CreateRopVerificationPayload, 'anpr_capture_id'>
>;

export type RopVerificationListParams = TransactionListParams;
