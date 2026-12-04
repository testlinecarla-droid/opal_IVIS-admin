import React, { useMemo } from 'react';
import { AlertTriangle, ArrowRight, Ban, Trash2, UserPen } from 'lucide-react';

import { DataTable } from '@/components/ui/DataTable';
import { RowActions } from '@/components/ui/RowActions';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatVehicleType } from '@/utils/format';

import type { ColumnDef } from '@/types/ui.interfaces';
import type { AppointmentListRow } from '@/features/appointments/types';
import { AppointmentsListViewProps } from '@/types/appointment.interface';
import {
  REQUIRED_CUSTOMER_FIELDS,
  missingRequiredCustomerFields,
} from '@/features/appointments/requiredCustomerFields';
import { usePermissions } from '@/hooks/usePermissions';

export const AppointmentsListView: React.FC<AppointmentsListViewProps> = ({
  rows,
  searchQuery,
  isLoading = false,
  onView,
  onDelete,
  onCancel,
  onEditCustomer,
  onConvert,
}) => {
  // Cancelling reverses a payment and deleting removes the record, so both sit
  // behind APPOINTMENTS_DELETE rather than a role name. Driving it off the
  // permission is what makes the role matrix mean something: a centre admin
  // granted it sees them, and a super admin who has it revoked does not.
  const { canDeleteAppointments } = usePermissions();
  const columns = useMemo<ColumnDef<AppointmentListRow>[]>(
    () => [
      {
        header: 'Queue Sq',
        accessorKey: 'seq',
        cell: ({ value }) => (
          <span className="font-semibold text-gray-900 underline">{value}</span>
        ),
        enableHiding: false,
        enableSorting: true,
      },
      {
        header: 'Customer',
        accessorKey: 'customer',
        cell: ({ value }) => <span className="text-gray-500">{value}</span>,
        enableSorting: false,
      },
      {
        header: 'Vehicle',
        accessorKey: 'vehicle',
        cell: ({ value }) => <span className="font-semibold text-gray-900">{value}</span>,
        enableSorting: true,
      },
      {
        header: 'Vehicle Type',
        accessorKey: 'vehicleType',
        cell: ({ value }) => (
          <span className="text-gray-500">
            {formatVehicleType(value as string) || '—'}
          </span>
        ),
        enableSorting: false,
      },
      {
        header: 'Payment Id',
        accessorKey: 'paymentId',
        cell: ({ value }) => (
          <span className="text-gray-500 font-medium">{String(value ?? '—')}</span>
        ),
        enableSorting: false,
      },
      {
        header: 'Status',
        accessorKey: 'status',
        cell: ({ row }) => {
          const missingFields = missingRequiredCustomerFields(row.raw.customer);
          const needsDetails = missingFields.length > 0;
          const isConverted = row.raw.status === 'Converted';
          // Camera and ROP disagree about what kind of vehicle this is. It does
          // not stop the conversion — overlay OCR is lossy enough that refusing
          // would strand real cars — but it changes what the job is priced as
          // and what is filed back to ROP, so the operator has to see it.
          const typeMismatch = row.raw.vehicle_type_mismatch;
          const hasArrived = !!row.raw.anpr_capture_id;
          // ROP is a hard gate on job creation, so it has to be part of "ready"
          // here too. Without it the row invited a click that the convert step
          // then refused, which reads as a broken button rather than a vehicle
          // still being verified.
          // 'Skipped' = ROP turned off for the capturing camera — not a blocker.
          const ropFetched = ['Fetched', 'Skipped'].includes(
            row.raw.ropVerification?.fetch_status ?? '',
          );

          // An expired appointment is dead: the convert step refuses it outright
          // and the vehicle needs registering again. Say so rather than offering
          // a button the server would reject.
          if (!isConverted && row.raw.is_expired === true) {
            return (
              <span
                title="This appointment has expired. Register the vehicle again to create a new appointment for today."
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[12.5px] font-semibold text-amber-700"
              >
                <span className="inline-flex h-1.5 w-1.5 rounded-full bg-amber-500" />
                Expired
              </span>
            );
          }

          // The capture pipeline records why it refused to convert. Showing it
          // beats a row that is silently not "Ready" for a reason only the
          // backend log knows.
          const blockedReason = row.raw.auto_convert_blocked_reason?.trim();
          if (!isConverted && blockedReason) {
            return (
              <span
                title={blockedReason}
                className="inline-flex max-w-56 items-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-[12.5px] font-semibold text-amber-700"
              >
                <span className="inline-flex h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                <span className="truncate">{blockedReason}</span>
              </span>
            );
          }

          // The vehicle is here and verified, and the only thing left is data a
          // person has to type — ROP supplies a name and a chassis but never a
          // phone, a driver or a Mulkiya. The status stays the status; this is
          // only a marker that the row is waiting on the operator, and what
          // exactly is missing belongs in the tooltip rather than in the column.
          if (!isConverted && hasArrived && ropFetched && needsDetails) {
            const labels = REQUIRED_CUSTOMER_FIELDS.filter((f) =>
              missingFields.includes(f.key)
            ).map((f) => f.label);
            return (
              <span className="inline-flex items-center gap-1.5">
                <StatusBadge status={String(row.status ?? '—')} coloredText />
                {typeMismatch && (
                  <span
                    title={`Vehicle type disagreement — camera read "${typeMismatch.camera}", ROP holds "${typeMismatch.rop}". Check before converting.`}
                    className="inline-flex shrink-0 text-amber-500"
                  >
                    <AlertTriangle className="h-3.5 w-3.5" />
                  </span>
                )}
                <button
                  type="button"
                  title={`Missing: ${labels.join(', ')}`}
                  aria-label={`Missing: ${labels.join(', ')}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onEditCustomer(row);
                  }}
                  className="shrink-0 rounded p-0.5 text-amber-500 transition-colors cursor-pointer hover:bg-amber-50 hover:text-amber-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/60"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                </button>
              </span>
            );
          }

          // Once the details are complete and the vehicle is here AND verified,
          // the status itself becomes the call to action — the operator reads
          // "ready" and acts on it in one place, rather than reading a status
          // here and hunting for an icon at the far end of the row.
          if (!isConverted && !needsDetails && hasArrived && ropFetched) {
            return (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onConvert(row);
                }}
                className="group flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[12.5px] font-semibold text-emerald-700 transition-colors hover:border-emerald-300 hover:bg-emerald-100"
              >
                <span className="relative flex h-1.5 w-1.5">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-500" />
                </span>
                Ready to Convert
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
              </button>
            );
          }

          return (
            <span className="inline-flex items-center gap-1.5">
              <StatusBadge status={String(row.status ?? '—')} coloredText />
              {typeMismatch && (
                <span
                  title={`Vehicle type disagreement — camera read "${typeMismatch.camera}", ROP holds "${typeMismatch.rop}". Check before converting.`}
                  className="inline-flex shrink-0 text-amber-500"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                </span>
              )}
            </span>
          );
        },
        enableSorting: false,
      },
      {
        header: 'Center',
        accessorKey: 'center',
        cell: ({ value }) => <span className="text-gray-500">{value}</span>,
        enableSorting: false,
      },
      {
        header: 'Line',
        accessorKey: 'line',
        cell: ({ value }) => <span className="text-gray-500">{value}</span>,
        enableSorting: false,
      },
      {
        header: 'Created',
        accessorKey: 'created',
        cell: ({ value }) => <span className="text-gray-500">{value}</span>,
        enableSorting: true,
      },
      {
        header: 'Actions',
        enableSorting: false,
        enableHiding: false,
        cell: ({ row }) => {
          const isConverted = row.raw.status === 'Converted';
          // Required customer fields still missing (owner name/phone, driver
          // name/phone, mulkiya) — a ROP-prefilled customer can exist yet be
          // incomplete, so gate on completeness, not just customer_id presence.
          const needsDetails = missingRequiredCustomerFields(row.raw.customer).length > 0;
          const actions = [];

          // An expired appointment is dead — it cannot be converted, its details
          // are for a visit that did not happen, and cancelling something already
          // beyond use is noise. Nothing here applies to it.
          if (row.raw.is_expired === true) {
            return null;
          }

          // Customer details stay reachable until the appointment is converted:
          // they are entered before the car arrives, and an operator needs a way
          // back in to correct a phone number or a misheard name. The label
          // shifts from Add to Edit, and only the incomplete state shakes for
          // attention. Converting is not here — it lives on the Status cell.
          if (!isConverted) {
            actions.push({
              id: 'edit-customer',
              label: needsDetails ? 'Add Customer Details' : 'Edit Customer Details',
              icon: (
                <UserPen
                  className={`w-4 h-4 ${needsDetails ? 'animate-shake text-amber-600' : 'text-slate-500'}`}
                />
              ),
              onClick: () => onEditCustomer(row),
            });

            // A converted appointment owns a job — and, for an online booking,
            // the payment linked to it. Deleting it would hide the parent while
            // leaving that work intact, so once converted the row becomes a
            // historical record. Delete the job instead if it needs undoing.
            // Cancelling records that the visit is not happening — the customer
            // left, or never turned up — and reverses the payment the same way an
            // upstream withdrawal does. Distinct from Delete, which erases the
            // row as though it was never taken.
            if (canDeleteAppointments && row.raw.status !== 'Cancelled') {
              actions.push({
                id: 'cancel',
                label: 'Cancel Appointment',
                icon: <Ban className="w-4 h-4 text-amber-600" />,
                onClick: () => onCancel(row),
              });
            }

            if (canDeleteAppointments) {
              actions.push({
                id: 'delete',
                label: 'Delete Appointment',
                icon: <Trash2 className="w-4 h-4 text-rose-500" />,
                onClick: () => onDelete(row),
                variant: 'danger' as const,
              });
            }
          }

          return <RowActions actions={actions} />;
        },
      },
    ],
    [onDelete, onCancel, onEditCustomer, onConvert, canDeleteAppointments]
  );

  // Filter vehicles based on search query
  const filteredRows = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) return rows;

    return rows.filter(
      (item) =>
        item.seq.toLowerCase().includes(query) ||
        item.customer.toLowerCase().includes(query) ||
        item.vehicle.toLowerCase().includes(query) ||
        item.center.toLowerCase().includes(query) ||
        item.line.toLowerCase().includes(query) ||
        item.created.toLowerCase().includes(query)
    );
  }, [rows, searchQuery]);

  return (
    <div className="w-full flex flex-col">
      <DataTable
        data={filteredRows}
        columns={columns}
        loading={isLoading}
        showControls={false}
        showPagination={true}
        defaultPageSize={10}
        onRowClick={(row) => onView(row)}
      />
    </div>
  );
};
