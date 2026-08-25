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
  /**
   * The provider stopped returning this booking — a cancellation upstream.
   *
   * Not a provider field: a withdrawal is the ABSENCE of the booking from
   * their day, which only our mirror can record. `status` therefore stays
   * frozen at whatever it was when last seen, so this flag is the only thing
   * that distinguishes a cancelled booking from a live one. Optional because
   * the single-booking and by-plate lookups are live pass-throughs with no
   * mirror row behind them.
   */
  is_withdrawn?: boolean;
  /** When the mirror last saw this booking at the provider. */
  last_seen_at?: string | null;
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

/**
 * One event IVIS pushed to the provider for a booking.
 *
 * Two status fields, deliberately kept apart: `delivery_status` is ours — did
 * the event reach them — and `event_status` is theirs — did their worker apply
 * it. A row can be Accepted and still FAILED, which is exactly the case an
 * operator needs to see, so the UI must never collapse the two into one badge.
 */
export interface ApiProviderEvent {
  id: string;
  transaction_id: string;
  event_type: 'INSPECTION_RESULT' | 'LANE_STATUS';
  branch_code: string;
  /** The envelope payload we sent, verbatim. */
  payload: Record<string, unknown>;
  delivery_status: 'Pending' | 'Accepted' | 'Processed' | 'Failed' | 'Abandoned';
  event_status:
    | 'RECEIVED'
    | 'PROCESSING'
    | 'PROCESSED'
    | 'FAILED'
    | 'NOT_FOUND'
    | null;
  attempt_count: number;
  next_attempt_at: string | null;
  last_error: string | null;
  /**
   * The provider's raw bodies. Null on rows pushed before these were recorded,
   * and on a transport failure that produced no body at all — so the UI must
   * render an explicit "nothing came back", not an empty code block.
   */
  last_push_response: Record<string, unknown> | null;
  last_status_response: Record<string, unknown> | null;
  accepted_at: string | null;
  processed_at: string | null;
  created_at: string;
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
  /** Cancelled upstream. The row is kept — see ApiOnlineBooking.is_withdrawn. */
  isWithdrawn: boolean;
  raw: ApiOnlineBooking;
}
