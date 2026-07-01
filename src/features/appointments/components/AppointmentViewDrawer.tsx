import React from 'react';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { formatDateTime } from '@/utils/format';
import type { ApiAppointment } from '@/types/appointment.interface';

interface AppointmentViewDrawerProps {
  open: boolean;
  appointment: ApiAppointment | null;
  onOpenChange: (open: boolean) => void;
}

const Row: React.FC<{ label: string; value?: string | null }> = ({ label, value }) => (
  <div className="flex items-start justify-between gap-4 py-2.5 border-b border-neutral-100 last:border-b-0">
    <span className="text-[13px] text-neutral-500">{label}</span>
    <span className="text-[13.5px] font-semibold text-[#101828] text-right">{value || '—'}</span>
  </div>
);

export const AppointmentViewDrawer: React.FC<AppointmentViewDrawerProps> = ({
  open,
  appointment,
  onOpenChange,
}) => {
  const a = appointment;
  const plate = a?.vehicleRecord?.plate_number ?? a?.anprCapture?.plate_number;

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title="Appointment Details"
      description={plate ? `Plate ${plate}` : undefined}
    >
      {a ? (
        <div className="flex flex-col pt-2 text-left">
          <Row label="Status" value={a.status} />
          <Row label="Booking Type" value={a.booking_type} />
          <Row label="Customer Name" value={a.customer?.customer_name} />
          <Row label="Phone Number" value={a.customer?.customer_phone_number} />
          <Row label="Owner Name" value={a.customer?.owner_name} />
          <Row label="Owner Phone" value={a.customer?.owner_phone_number} />
          <Row label="Mulkiya Id" value={a.customer?.mulkiya_id ?? a.customer?.id_number} />
          <Row label="Plate Number" value={plate} />
          <Row label="Plate Colour" value={a.anprCapture?.plate_color} />
          <Row label="Vehicle Type" value={a.vehicleRecord?.vehicle_type ?? a.anprCapture?.vehicle_type} />
          <Row label="Chassis / VIN No" value={a.vehicleRecord?.chassis_no ?? a.customer?.chassis_no} />
          <Row label="Centre" value={a.centre?.name} />
          <Row label="Line" value={a.line?.name} />
          <Row label="Appointment Date" value={a.appointment_at ? formatDateTime(a.appointment_at) : undefined} />
          <Row label="Created" value={a.created_at ? formatDateTime(a.created_at) : undefined} />
        </div>
      ) : null}
    </SideDrawer>
  );
};
