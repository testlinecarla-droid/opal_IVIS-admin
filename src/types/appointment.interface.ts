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
    plate_number?: string;
    plate_color?: string;
    vehicle_type?: string;
    vehicle_color?: string;
  };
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
    fetch_status?: 'Pending' | 'Fetched' | 'Failed';
    /* ROP is where make/model originate — neither the ANPR capture nor the
       walk-in form carries them, so this is the authoritative pair. */
    vehicle_make?: string | null;
    vehicle_model?: string | null;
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
  onView: (row: AppointmentListRow) => void;
  onDelete: (row: AppointmentListRow) => void;
  onEditCustomer: (row: AppointmentListRow) => void;
  onConvert: (row: AppointmentListRow) => void;
}