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
  centre?: { id: string; name: string; code?: string };
  line?: { id: string; name: string; code?: string };
  customer?: {
    id: string;
    customer_name?: string;
    phone?: string;
    owner_name?: string;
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
  vehicleRecord?: {
    id: string;
    plate_number?: string;
    chassis_no?: string;
    vehicle_type?: string;
    make?: string;
    model?: string;
    vehicleMaster?: { id: string; vehicle_type?: string; charge_category_id?: string };
  };
}

export interface CreateAppointmentPayload {
  customer_name: string;
  customer_phone: string;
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
  amount?: number;
}

export type UpdateAppointmentPayload = Partial<CreateAppointmentPayload>;

export type AppointmentListParams = TransactionListParams;

/** Result of GET /appointments/plate-lookup — known details resolved by plate. */
export interface PlateLookupResult {
  plate_number: string;
  owner_name: string | null;
  customer_name: string | null;
  customer_phone: string | null;
  id_number: string | null;
  plate_color: string | null;
  vehicle_type: string | null;
  chassis_no: string | null;
  charge_category_id: string | null;
}

export interface WalkInFormState {
  id?: string;
  customerName: string;
  phoneNumber: string;
  plate: string;
  ownerName: string;
  plateColour: string;
  /** Vehicle body type (auto-filled from the vehicle record when the plate matches). */
  type: string;
  /** charge_categories master id (auto-filled from the vehicle record when the plate matches). */
  vehicleCategory: string;
  chassisNo: string;
  mulkiyaId: string;
  day: string;
}

export interface WalkInPaymentState {
  phone: string;
  amount: string;
  type: 'Paid' | 'FOC';
  mode: 'Cash' | 'UPI' | 'Card' | 'External API';
}

export interface WalkInEntryDrawerProps {
  open: boolean;
  currentMonth: string;
  currentYear: string;
  daysInMonth: number;
  form: WalkInFormState;
  centreName?: string;
  lineName?: string;
  onOpenChange: (open: boolean) => void;
  onSubmit: (e: React.FormEvent) => void;
  onConvertToJob: () => void;
  onFormChange: <K extends keyof WalkInFormState>(key: K, value: WalkInFormState[K]) => void;
}

export interface AppointmentsListViewProps {
  rows: AppointmentListRow[];
  searchQuery: string;
  isLoading?: boolean;
  onView: (row: AppointmentListRow) => void;
  onEdit: (row: AppointmentListRow) => void;
  onDelete: (row: AppointmentListRow) => void;
}