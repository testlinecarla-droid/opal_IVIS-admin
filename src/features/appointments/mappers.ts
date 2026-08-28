import type { ApiAppointment } from '@/types/appointment.interface';
import { formatDateShort, formatTime12h } from '@/utils/format';
import type { AppointmentCalendarItem, AppointmentListRow } from './types';

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function toAppointmentCalendarItem(row: ApiAppointment): AppointmentCalendarItem {
  const d = new Date(row.appointment_at);
  const isCancelled = row.status === 'Cancelled';
  return {
    id: row.id,
    plate: row.vehicleRecord?.plate_number ?? row.anprCapture?.plate_number ?? '—',
    type: row.booking_type ?? 'Walk-in',
    day: d.getDate(),
    month: MONTH_NAMES[d.getMonth()],
    year: String(d.getFullYear()),
    priority: isCancelled ? 'High' : 'Low',
    // Cancelled → orange; Queued / Scheduled / Converted → green.
    status: isCancelled ? 'red' : 'green',
    time: formatTime12h(row.appointment_at),
    stage: row.status,
    raw: row,
  };
}

export function toAppointmentListRow(row: ApiAppointment, index: number): AppointmentListRow {
  return {
    id: row.id,
    seq: String(index + 1).padStart(2, '0'),
    customer: row.customer?.owner_name ?? '—',
    vehicle: row.vehicleRecord?.plate_number ?? row.anprCapture?.plate_number ?? '—',
    vehicleType: row.vehicleRecord?.vehicle_type ?? row.anprCapture?.vehicle_type ?? '—',
    // The settled payment for this visit. Cancelled rows are skipped — that
    // money did not stay taken, so quoting its reference would be misleading.
    paymentId:
      row.payments
        ?.filter((p) => (p.status ?? '').toLowerCase() !== 'cancelled')
        .map((p) => `#P${String(p.payment_id).padStart(2, '0')}`)
        .join(', ') || '—',
    bookingType: row.booking_type ?? 'Walk-in',
    status: row.status ?? '—',
    center: row.centre?.centre_name ?? '—',
    line: row.line?.name ?? '—',
    created: formatDateShort(row.created_at),
    raw: row,
  };
}
