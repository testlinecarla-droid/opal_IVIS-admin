/**
 * Bookings held by the appointment provider (Tajdeed VIS), read live through
 * the backend. Nothing here is stored in IVIS — these are the provider's
 * shapes, passed straight through.
 */

export type OnlineBookingStatus =
  | 'CONFIRMED'
  | 'CHECKED_IN'
  | 'IN_PROGRESS'
  | 'COMPLETED';

export interface ApiOnlineVehicle {
  plate_number: string;
  plate_type: string;
  category: string;
  vin: string | null;
  chassis_number: string | null;
  make: string | null;
  model: string | null;
  year: number | null;
  color: string | null;
}

export interface ApiOnlineCustomer {
  name: string;
  phone: string;
  email: string;
}

export interface ApiOnlineBooking {
  booking_id: string;
  status: OnlineBookingStatus;
  appointment_date: string;
  appointment_time: string;
  checked_in_at: string | null;
  assigned_lane: string | null;
  is_reinspection: boolean;
  payment_status: 'PAID' | 'FREE';
  fee_amount: string;
  currency: string;
  payment_method: string | null;
  payment_reference: string | null;
  vehicle: ApiOnlineVehicle;
  customer: ApiOnlineCustomer;
}

export interface ApiOnlineAppointmentList {
  centre_id: string;
  centre_code: string;
  branch_code: string;
  date_from: string;
  date_to: string;
  appointments: ApiOnlineBooking[];
  /** Rows matching the filter, across all pages. */
  total: number;
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  };
}

export interface ApiBranchStatus {
  centre_id: string;
  centre_code: string;
  linked: boolean;
  provider_branch_code: string | null;
  drift: string[];
}

export interface ApiLaneMapping {
  lane_id: string;
  lane_name: string;
  line_id: string | null;
  line_code: string | null;
  matched: boolean;
}

export interface ApiBranchVerification {
  branch_code: string;
  name: string;
  timezone: string;
  lanes: { lane_id: string; name: string }[];
  lane_mappings: ApiLaneMapping[];
  unmatched_lines: { line_id: string; line_code: string }[];
}

export interface LinkBranchPayload {
  provider_branch_code: string;
}

/**
 * One entry in the branch picker. Unavailable branches come back annotated
 * rather than filtered out, so the operator sees WHY one cannot be chosen.
 */
export interface ApiBranchOption {
  branch_code: string;
  name: string;
  timezone: string;
  lane_count: number;
  taken_by_centre_code: string | null;
  selectable: boolean;
  unavailable_reason: string | null;
}

/** Row shape rendered by the list table. */
export interface OnlineAppointmentListItem {
  bookingId: string;
  status: OnlineBookingStatus;
  /** Oman-local slot, already combined and formatted for display. */
  slot: string;
  appointmentDate: string;
  appointmentTime: string;
  plateNumber: string;
  plateType: string;
  vehicle: string;
  category: string;
  customerName: string;
  customerPhone: string;
  assignedLane: string;
  /** "FOC" for a free re-inspection, otherwise the amount with its currency. */
  fee: string;
  isReinspection: boolean;
  paymentStatus: 'PAID' | 'FREE';
  raw: ApiOnlineBooking;
}
