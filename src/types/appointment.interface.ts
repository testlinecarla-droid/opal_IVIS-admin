import { AppointmentListRow } from '@/features/appointments/types';
import type { TransactionListParams } from './transaction-list.interface';

export interface ApiAppointment {
  id: string;
  appointment_id: number;
  anpr_capture_id?: string | null;
  customer_id?: string | null;
  vehicle_record_id?: string | null;
  centre_id?: string | null;
  line_id?: string | null;
  plate_number?: string;
  customer_name?: string;
  customer_phone?: string;
  id_number?: string;
  mulkiya_id?: string;
  owner_name?: string;
  plate_color?: string;
  chassis_no?: string;
  appointment_at: string;
  status: string;
  notes?: string;
  amount?: number;
  payment_mode?: string;
  type?: string;
  booking_type?: 'Walk-in' | 'Online';
  vehicle_type?: string;
  charge_category_id?: string | null;
  chargeCategory?: { id: string; vehicle_weight: string; engine_capacity: string };
  created_at: string;
  updated_at?: string;
  centre?: { id: string; centre_name: string; code?: string };
  line?: { id: string; name: string; code?: string };
  customer?: {
    id: string;
    owner_name?: string;
    owner_phone_number?: string;
    driver_name?: string;
    driver_phone_number?: string;
    plate_number?: string;
    id_number?: string;
    mulkiya_id?: string;
    chassis_no?: string;
  };
  anprCapture?: {
    id: string;
    /**
     * The lane the camera that made this read is mapped to. The capture is the
     * proof of where the vehicle physically arrived, so it settles the line
     * when the appointment itself was raised without one.
     */
    line_id?: string | null;
    plate_number?: string;
    plate_color?: string;
    vehicle_type?: string;
    vehicle_color?: string;
    /** When the lane camera read the plate — drives the same-day checks. */
    capture_time?: string;
  };
  /**
   * Why an unattended conversion last refused this booking, or null when
   * nothing is blocking it. Written by the capture pipeline the operator never
   * sees, and cleared the moment the appointment converts.
   */
  auto_convert_blocked_reason?: string | null;
  /**
   * Set when the camera's vehicle class and ROP's disagree. Derived
   * server-side from the linked capture and verification; a warning, not a
   * blocker — the vehicle can still be converted.
   */
  vehicle_type_mismatch?: { camera: string; rop: string } | null;
  /** Money taken for this visit — written at reception or by provider ingest. */
  payments?: {
    id: string;
    payment_id: number;
    status?: string;
    grand_total?: number | string;
  }[];
  /**
   * Derived server-side, never stored: a Queued appointment expires once its
   * own Oman day has passed. An expired row is dead — it is never revived or
   * reused, and the vehicle gets a new appointment instead.
   */
  is_expired?: boolean;
  expired_since?: string | null;
  /* What the appointment provider says about an online booking. Absent on
     walk-ins, which have no upstream payment. */
  provider_booking_id?: string | null;
  provider_status?: string | null;
  provider_payment_status?: string | null;
  provider_fee_amount?: string | null;
  provider_payment_method?: string | null;
  is_reinspection?: boolean;

  /** Present once ROP has been looked up for this appointment's capture. */
  ropVerification?: {
    id: string;
    fetch_status?: 'Pending' | 'Fetched' | 'Failed' | 'Skipped';
    fetched_at?: string | null;
    created_at?: string;
    /* ROP is where make/model originate — neither the ANPR capture nor the
       walk-in form carries them, so this is the authoritative pair. */
    vehicle_make?: string | null;
    vehicle_model?: string | null;
    /**
     * The registered owner and vehicle, as ROP holds them. These outrank
     * anything typed at reception: the operator was working from the customer's
     * word, ROP is working from the register.
     *
     * There is deliberately no driver here — ROP records who owns the vehicle,
     * not who is driving it today.
     */
    owner_name?: string | null;
    owner_phone?: string | null;
    mulkiya_id?: string | null;
    chassis_no?: string | null;
  } | null;

  vehicleRecord?: {
    id: string;
    plate_number?: string;
    chassis_no?: string;
    vehicle_type?: string;
    /* Named to match what is actually on the wire. These were declared as
       `make`/`model`, which type-checked everywhere and silently read
       undefined, because the API never sends keys by those names. */
    vehicle_make?: string | null;
    vehicle_model?: string | null;
    vehicleMaster?: { id: string; vehicle_type?: string; charge_category_id?: string };
  };
}

/**
 * Whether reception may register a plate. `anpr_today` is the preferred case
 * (the vehicle is at the centre now); an older capture for the same vehicle
 * still passes, which is why `eligible` can be true with `anpr_today` false.
 */
export interface PlateEligibility {
  plate: string;
  anpr_found: boolean;
  anpr_today: boolean;
  anpr_capture_id: string | null;
  anpr_capture_time: string | null;
  rop_found: boolean;
  rop_status: string | null;
  rop_verified: boolean;
  eligible: boolean;
  reason: string | null;
  rop_verification_id: string | null;
  /** What the camera and ROP already recorded for this plate, if anything. */
  known: PlateKnownDetails | null;
}

export interface PlateKnownDetails {
  owner_name: string | null;
  owner_phone: string | null;
  mulkiya_id: string | null;
  chassis_no: string | null;
  vehicle_make: string | null;
  vehicle_model: string | null;
  vehicle_type: string | null;
  vehicle_color: string | null;
  plate_color: string | null;
  plate_image_url: string | null;
  scene_image_url: string | null;
  /** The lane the camera read this vehicle on. */
  line_id: string | null;
}

export interface CreateAppointmentPayload {
  customer_name?: string;
  customer_phone?: string;
  appointment_at: string;
  anpr_capture_id?: string;
  customer_id?: string;
  vehicle_record_id?: string;
  centre_id?: string;
  line_id?: string;
  plate_number?: string;
  id_number?: string;
  mulkiya_id?: string;
  owner_name?: string;
  owner_phone?: string;
  driver_name?: string;
  driver_phone?: string;
  plate_color?: string;
  chassis_no?: string;
  status?: string;
  sync_customer?: boolean;
  notes?: string;
  payment_mode?: string;
  /** Payment mode master ID. Omitted for FOC, which has no mode. */
  payment_type_id?: string;
  type?: string;
  booking_type?: 'Walk-in' | 'Online';
  vehicle_type?: string;
  charge_category_id?: string;
  vehicle_color?: string;
  vehicle_make?: string;
  vehicle_model?: string;
  camera_id?: string;
  amount?: number;
}

export type UpdateAppointmentPayload = Partial<CreateAppointmentPayload>;

export interface PlateLookupResult {
  plate_number: string;
  owner_name: string | null;
  owner_phone: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  mulkiya_id: string | null;
  id_number: string | null;
  plate_color: string | null;
  vehicle_color: string | null;
  vehicle_type: string | null;
  chassis_no: string | null;
  charge_category_id: string | null;
}

export type AppointmentListParams = TransactionListParams;

export interface AppointmentsListViewProps {
  rows: AppointmentListRow[];
  searchQuery: string;
  isLoading?: boolean;
  onCancel: (row: AppointmentListRow) => void;
  onView: (row: AppointmentListRow) => void;
  onDelete: (row: AppointmentListRow) => void;
  onEditCustomer: (row: AppointmentListRow) => void;
  onConvert: (row: AppointmentListRow) => void;
}