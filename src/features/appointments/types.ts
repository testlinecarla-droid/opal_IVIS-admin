import type { ApiAppointment } from '@/types/appointment.interface';

export interface AppointmentCalendarItem {
  id: string;
  plate: string;
  type: string;
  day: number;
  month: string;
  year: string;
  priority: 'High' | 'Low';
  status: 'green' | 'red';
  time: string;
  stage: string;
  raw: ApiAppointment;
}

export interface AppointmentListRow {
  seq: string;
  customer: string;
  vehicle: string;
  vehicleType: string;
  paymentId: string;
  bookingType: string;
  status: string;
  center: string;
  line: string;
  created: string;
  id: string;
  raw: ApiAppointment;
}

/** A user assignable to a line, from GET /masters/lines/:id/users. */
export interface ApiLineUser {
  id: string;
  user_id: number;
  user_code: string;
  user_name: string;
  email: string;
  role?: { id: string; role_name: string };
}
