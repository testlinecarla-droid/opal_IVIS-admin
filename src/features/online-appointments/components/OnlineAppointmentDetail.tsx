'use client';

import React, { useEffect, useState } from 'react';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatDateTime, formatEnumLabel } from '@/utils/format';
import { toDisplayStatus } from '../mappers';
import ScanEye from '@animated-color-icons/lucide-react/ScanEye';
import { useBookingEvents } from '../hooks/useBookingEvents';
import { ProviderEventModal } from './ProviderEventModal';
import type { ApiProviderEvent, OnlineAppointmentListItem } from '../types';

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

/**
 * One line describing where a booking's whole event set stands.
 *
 * The drawer is a narrow column and every event carries two full JSON bodies,
 * so listing them card by card filled the panel with detail nobody reads at a
 * glance. What an operator actually wants here is one answer — did the filing
 * land — with the detail a click away.
 *
 * The worst outcome wins, deliberately: one rejected event among three
 * accepted ones is the case that needs a human, and a summary that reported
 * "Processed" because most of them were would bury exactly that.
 */
function summarise(events: ApiProviderEvent[]): {
  label: string;
  tone: 'ok' | 'bad' | 'pending';
} {
  const failed = events.some(
    (e) =>
      e.event_status === 'FAILED' ||
      e.delivery_status === 'Failed' ||
      e.delivery_status === 'Abandoned',
  );
  if (failed) return { label: 'Rejected', tone: 'bad' };

  const allProcessed =
    events.length > 0 && events.every((e) => e.event_status === 'PROCESSED');
  if (allProcessed) return { label: 'Processed', tone: 'ok' };

  const anyProcessed = events.some((e) => e.event_status === 'PROCESSED');
  return {
    label: anyProcessed ? 'Partly processed' : 'In progress',
    tone: 'pending',
  };
}

const TONE_CLASS: Record<'ok' | 'bad' | 'pending', string> = {
  ok: 'bg-emerald-50 text-emerald-700',
  bad: 'bg-rose-50 text-rose-700',
  pending: 'bg-amber-50 text-amber-700',
};

/**
 * The provider-filing summary for one booking, with the full raw exchange
 * behind the view icon. This is what answers "we submitted the result — did it
 * actually land?", which neither the booking status nor the job screen can say
 * on its own.
 */
function EventsSection({
  bookingId,
  onModalOpenChange,
}: {
  bookingId: string;
  onModalOpenChange?: (open: boolean) => void;
}) {
  const { events, isLoading, isError } = useBookingEvents(bookingId);
  // Index rather than the event itself, so the modal can page through the set.
  const [openIndex, setOpenIndex] = useState<number | null>(null);

  // The page needs to know, so it can refuse to close the drawer underneath an
  // open modal. The modal is portaled out of the drawer's DOM, and the drawer
  // treats anything outside itself as a dismissal — so without this, clicking
  // Next closed the drawer, which unmounted the modal with it.
  const setOpen = (next: number | null) => {
    setOpenIndex(next);
    onModalOpenChange?.(next !== null);
  };

  // Release the hold if this panel goes away with the modal still flagged open
  // — otherwise a stale "true" would leave the drawer permanently unclosable.
  useEffect(
    () => () => onModalOpenChange?.(false),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const summary = summarise(events);
  const latest = events[0];

  return (
    <section className="space-y-3">
      <h3 className="text-sm font-semibold text-gray-900">Provider events</h3>

      {isLoading ? (
        <p className="text-sm text-gray-500">Loading events…</p>
      ) : isError ? (
        <p className="text-sm text-rose-600">Could not load provider events.</p>
      ) : events.length === 0 ? (
        // Not an error state: events are raised by the JOB, so a booking whose
        // vehicle has not arrived has legitimately produced none yet.
        <p className="rounded-lg border border-dashed border-gray-200 bg-gray-50 px-4 py-5 text-center text-sm text-gray-500">
          Nothing pushed for this booking yet. Events are raised when the
          vehicle arrives and its job starts.
        </p>
      ) : (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-gray-200 px-3 py-2.5">
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-2">
              <span
                className={`rounded-full px-2 py-0.5 text-xs font-medium ${TONE_CLASS[summary.tone]}`}
              >
                {summary.label}
              </span>
              <span className="text-xs text-gray-500">
                {events.length} event{events.length === 1 ? '' : 's'}
              </span>
            </div>
            {latest ? (
              <p className="truncate text-[11px] text-gray-400">
                Last pushed {formatDateTime(latest.created_at)}
              </p>
            ) : null}
          </div>

          <button
            type="button"
            onClick={() => setOpen(0)}
            title="View the raw exchange for each event"
            aria-label="View provider events"
            className="flex-none rounded-lg p-1.5 text-gray-500 transition hover:bg-gray-100 hover:text-gray-900"
          >
            <ScanEye
              size={20}
              primaryColor="currentColor"
              className="pointer-events-none flex-none"
            />
          </button>
        </div>
      )}

      <ProviderEventModal
        events={events}
        index={openIndex}
        onIndexChange={setOpenIndex}
        onClose={() => setOpen(null)}
      />
    </section>
  );
}

export const OnlineAppointmentDetail: React.FC<{
  item: OnlineAppointmentListItem;
  /** Raised while the provider-event modal is up — see EventsSection. */
  onModalOpenChange?: (open: boolean) => void;
}> = ({ item, onModalOpenChange }) => {
  const { raw } = item;

  return (
    <div className="space-y-6">
      {/* The row is kept rather than deleted — an operator may already have
          acted on the appointment it was promoted into — so the reason it is
          still on screen is stated outright instead of leaving a dead booking
          looking live. */}
      {item.isWithdrawn ? (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3">
          <p className="text-sm font-medium text-rose-900">
            Cancelled at the provider
          </p>
          <p className="mt-1 text-sm text-rose-800">
            Tajdeed stopped returning this booking
            {raw.last_seen_at
              ? `, last seen ${formatDateTime(raw.last_seen_at)}`
              : ''}
            . It is kept here because work may already have started against it —
            the status below is what the provider last reported, not its current
            state.
          </p>
        </div>
      ) : null}

      <Section title="Appointment">
        {/* Status is a field of the appointment, not a floating banner — it
            reads as unlabelled decoration when detached from the section. */}
        <Field
          label="Status"
          value={<StatusBadge status={toDisplayStatus(item)} />}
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

      <EventsSection
        bookingId={item.bookingId}
        onModalOpenChange={onModalOpenChange}
      />
    </div>
  );
};
