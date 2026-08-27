import React from 'react';
import { AlertTriangle } from 'lucide-react';
import { CopyButton } from '@/components/ui/CopyButton';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { formatDateTime, formatVehicleType } from '@/utils/format';
import type { ApiAppointment } from '@/types/appointment.interface';
import {
  isCustomerFieldMissing,
  missingRequiredCustomerFields,
  type RequiredCustomerFieldKey,
} from '@/features/appointments/requiredCustomerFields';

interface AppointmentViewDrawerProps {
  open: boolean;
  appointment: ApiAppointment | null;
  onOpenChange: (open: boolean) => void;
  onConvert?: (appointment: ApiAppointment) => void;
}

const Row: React.FC<{ label: string; value?: string | null; warn?: boolean }> = ({
  label,
  value,
  warn,
}) => (
  <div className="flex items-start justify-between gap-4 py-2.5 border-b border-neutral-100 last:border-b-0">
    <span className="text-[13px] text-neutral-500">{label}</span>
    <span className="flex items-center gap-1.5 text-right">
      {warn && (
        <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0" aria-label="Required — missing" />
      )}
      <span className={`text-[13.5px] font-semibold ${warn ? 'text-amber-600' : 'text-[#101828]'}`}>
        {value || (warn ? 'Missing' : '—')}
      </span>
      <CopyButton value={value} label={label} />
    </span>
  </div>
);

export const AppointmentViewDrawer: React.FC<AppointmentViewDrawerProps> = ({
  open,
  appointment,
  onOpenChange,
  onConvert,
}) => {
  const a = appointment;
  const plate = a?.vehicleRecord?.plate_number ?? a?.anprCapture?.plate_number;
  const customer = a?.customer;
  const miss = (key: RequiredCustomerFieldKey) => isCustomerFieldMissing(customer, key);
  const missingCount = a ? missingRequiredCustomerFields(customer).length : 0;
  // The vehicle hasn't physically arrived (no ANPR capture linked) yet —
  // Convert to Job must wait until the car is actually seen on-site.
  const hasArrived = !!a?.anpr_capture_id;
  const canConvert = a && a.status !== 'Converted' && a.status !== 'Cancelled';

  return (
    <SideDrawer
      open={open}
      onOpenChange={onOpenChange}
      size="sm"
      title="Appointment Details"
      description={plate ? `Plate ${plate}` : undefined}
      footer={
        canConvert ? (
          hasArrived ? (
            <button
              type="button"
              onClick={() => onConvert?.(a)}
              className="px-5 py-2.5 bg-[#1c1c1e] hover:bg-black font-semibold text-[13.5px] text-white rounded-lg transition-all cursor-pointer shadow-sm w-full sm:w-auto text-center"
            >
              Convert to Job
            </button>
          ) : (
            <button
              type="button"
              disabled
              title="Waiting for the vehicle to arrive"
              className="px-5 py-2.5 bg-neutral-100 font-semibold text-[13.5px] text-neutral-400 rounded-lg cursor-not-allowed w-full sm:w-auto text-center"
            >
              Waiting for vehicle to arrive
            </button>
          )
        ) : undefined
      }
    >
      {a ? (
        <div className="flex flex-col pt-2 text-left">
          {missingCount > 0 && (
            <div className="flex items-center gap-2 mb-2 rounded-lg bg-amber-50 border border-amber-200 px-3 py-2 text-[12.5px] font-medium text-amber-700">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              {missingCount} required customer field{missingCount > 1 ? 's are' : ' is'} missing — add
              them in Customer Details.
            </div>
          )}
          <Row label="Status" value={a.status} />
          <Row label="Booking Type" value={a.booking_type} />
          <Row label="Owner / Customer Name" value={customer?.owner_name} warn={miss('owner_name')} />
          <Row
            label="Owner / Customer Phone"
            value={customer?.owner_phone_number}
            warn={miss('owner_phone_number')}
          />
          <Row label="Driver Name" value={customer?.driver_name} warn={miss('driver_name')} />
          <Row
            label="Driver Phone"
            value={customer?.driver_phone_number}
            warn={miss('driver_phone_number')}
          />
          <Row label="Mulkiya Id" value={customer?.mulkiya_id} warn={miss('mulkiya_id')} />
          <Row label="Plate Number" value={plate} />
          <Row label="Plate Colour" value={a.anprCapture?.plate_color} />
          <Row label="Vehicle Type" value={formatVehicleType(a.vehicleRecord?.vehicle_type ?? a.anprCapture?.vehicle_type)} />
          <Row label="Chassis / VIN No" value={a.vehicleRecord?.chassis_no ?? a.customer?.chassis_no} />
          <Row label="Centre" value={a.centre?.centre_name} />
          <Row label="Line" value={a.line?.name} />
          <Row label="Appointment Date" value={a.appointment_at ? formatDateTime(a.appointment_at) : undefined} />
          <Row label="Created" value={a.created_at ? formatDateTime(a.created_at) : undefined} />
        </div>
      ) : null}
    </SideDrawer>
  );
};
