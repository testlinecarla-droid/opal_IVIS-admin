'use client';

import React from 'react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatDateTime, formatEnumLabel } from '@/utils/format';
import { toStatusLabel } from '../mappers';
import type { OnlineAppointmentListItem } from '../types';

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <span className="text-xs font-medium text-gray-500">{label}</span>
      {/* A div, not a span: values may be badges or other block elements, which
          would not lay out correctly inside an inline parent. */}
      <div className="flex min-h-5 items-center text-sm text-gray-900">
        {value ?? '—'}
      </div>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3">
      <h3 className="text-sm font-semibold text-gray-900">{title}</h3>
      <div className="grid grid-cols-2 gap-4">{children}</div>
    </section>
  );
}

export const OnlineAppointmentDetail: React.FC<{
  item: OnlineAppointmentListItem;
}> = ({ item }) => {
  const { raw } = item;

  return (
    <div className="space-y-6">
      <Section title="Appointment">
        {/* Status is a field of the appointment, not a floating banner — it
            reads as unlabelled decoration when detached from the section. */}
        <Field
          label="Status"
          value={<StatusBadge status={toStatusLabel(item.status)} />}
        />
        <Field
          label="Booking type"
          value={
            item.isReinspection ? (
              <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-medium text-emerald-700">
                Free re-inspection
              </span>
            ) : (
              'Standard'
            )
          }
        />
        <Field label="Booking ID" value={item.bookingId} />
        <Field label="Slot" value={item.slot} />
        <Field label="Assigned lane" value={item.assignedLane} />
        {/* checked_in_at is a UTC instant, unlike the Oman-local slot above, so
            it goes through the timezone-converting formatter. */}
        <Field
          label="Checked in"
          value={raw.checked_in_at ? formatDateTime(raw.checked_in_at) : '—'}
        />
      </Section>

      <Section title="Vehicle">
        <Field label="Plate number" value={item.plateNumber} />
        <Field label="Plate type" value={item.plateType} />
        <Field label="Category" value={item.category} />
        <Field label="Make / model" value={item.vehicle} />
        <Field label="VIN" value={raw.vehicle.vin ?? '—'} />
        <Field label="Chassis" value={raw.vehicle.chassis_number ?? '—'} />
        <Field label="Colour" value={raw.vehicle.color ?? '—'} />
        <Field label="Year" value={raw.vehicle.year ?? '—'} />
      </Section>

      <Section title="Customer">
        <Field label="Name" value={item.customerName} />
        <Field label="Phone" value={item.customerPhone} />
        <Field label="Email" value={raw.customer?.email || '—'} />
      </Section>

      <Section title="Payment">
        <Field label="Status" value={item.paymentStatus} />
        <Field label="Fee" value={item.fee} />
        <Field label="Method" value={formatEnumLabel(raw.payment_method) || '—'} />
        <Field label="Reference" value={raw.payment_reference ?? '—'} />
      </Section>
    </div>
  );
};
