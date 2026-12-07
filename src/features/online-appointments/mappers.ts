import type { ApiOnlineBooking, OnlineAppointmentListItem } from './types';

/**
 * `appointment_date` and `appointment_time` arrive from the provider as Oman
 * LOCAL wall-clock strings, not UTC instants — so they are formatted directly
 * rather than passed through the utils/format helpers, which convert from UTC
 * and would shift them by four hours. (`checked_in_at` IS a UTC instant and
 * does go through those helpers wherever it is displayed.)
 */
/**
 * The API sort field behind each sortable column of the Online Appointments
 * list, keyed by the column's accessorKey. Must stay within the `sortable` map
 * of the backend's AppointmentBookingDao.findPaginatedForCentre — anything
 * else is silently ignored there and falls back to date order.
 */
export const ONLINE_APPOINTMENT_SORT_FIELDS: Record<string, string> = {
  bookingId: 'booking_id',
  // Booking date, then time (the backend always adds time as the next key).
  slot: 'booking_date',
  plateNumber: 'plate_number',
  customerName: 'customer_name',
  status: 'provider_status',
};

function formatOmanSlot(date: string, time: string): string {
  const [hourRaw, minute] = time.split(':');
  const hour = Number(hourRaw);
  if (Number.isNaN(hour)) return `${date} ${time}`;

  const period = hour >= 12 ? 'PM' : 'AM';
  const hour12 = hour % 12 === 0 ? 12 : hour % 12;
  return `${date} ${hour12}:${minute ?? '00'} ${period}`;
}

function vehicleLabel(booking: ApiOnlineBooking): string {
  const { make, model, year } = booking.vehicle;
  const parts = [make, model].filter(Boolean).join(' ');
  if (!parts) return '—';
  return year ? `${parts} (${year})` : parts;
}

/**
 * A free re-inspection carries payment_status FREE and a zero fee — showing
 * "FOC" rather than "0.000 OMR" matches how the rest of IVIS labels it.
 */
function feeLabel(booking: ApiOnlineBooking): string {
  if (booking.payment_status === 'FREE') return 'FOC';
  return `${booking.fee_amount} ${booking.currency}`;
}

export function toOnlineAppointmentListItem(
  booking: ApiOnlineBooking,
): OnlineAppointmentListItem {
  return {
    bookingId: booking.booking_id,
    status: booking.status,
    slot: formatOmanSlot(booking.appointment_date, booking.appointment_time),
    appointmentDate: booking.appointment_date,
    appointmentTime: booking.appointment_time,
    plateNumber: booking.vehicle.plate_number,
    plateType: booking.vehicle.plate_type,
    vehicle: vehicleLabel(booking),
    category: booking.vehicle.category,
    customerName: booking.customer?.name || '—',
    customerPhone: booking.customer?.phone || '—',
    assignedLane: booking.assigned_lane || '—',
    fee: feeLabel(booking),
    isReinspection: booking.is_reinspection,
    paymentStatus: booking.payment_status,
    isWithdrawn: booking.is_withdrawn ?? false,
    raw: booking,
  };
}

/**
 * The status to display for a booking.
 *
 * A withdrawn booking's `status` is frozen at whatever it was when the
 * provider last returned it — usually CONFIRMED — so showing it verbatim
 * presents a cancelled booking as a live one. The withdrawal outranks it.
 */
export function toDisplayStatus(item: {
  status: string;
  isWithdrawn: boolean;
}): string {
  return item.isWithdrawn ? 'Withdrawn' : toStatusLabel(item.status);
}

/** Provider status → the label set StatusBadge already styles. */
export function toStatusLabel(status: string): string {
  switch (status) {
    case 'CONFIRMED':
      return 'Confirmed';
    case 'CHECKED_IN':
      return 'Checked In';
    case 'IN_PROGRESS':
      return 'In Progress';
    case 'COMPLETED':
      return 'Completed';
    default:
      return status;
  }
}
