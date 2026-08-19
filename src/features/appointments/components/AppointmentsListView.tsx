import React, { useMemo } from 'react';
import { ArrowRight, Trash2, UserPen } from 'lucide-react';

import { DataTable } from '@/components/ui/DataTable';
import { RowActions } from '@/components/ui/RowActions';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatVehicleType } from '@/utils/format';

import type { ColumnDef } from '@/types/ui.interfaces';
import type { AppointmentListRow } from '@/features/appointments/types';
import { AppointmentsListViewProps } from '@/types/appointment.interface';
import { missingRequiredCustomerFields } from '@/features/appointments/requiredCustomerFields';

export const AppointmentsListView: React.FC<AppointmentsListViewProps> = ({
  rows,
  searchQuery,
  isLoading = false,
  onView,
  onDelete,
  onEditCustomer,
  onConvert,
}) => {
  const columns = useMemo<ColumnDef<AppointmentListRow>[]>(() => [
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
        <span className="text-gray-500">{formatVehicleType(value as string) || '—'}</span>
      ),
      enableSorting: false,
    },
    {
      header: 'Status',
      accessorKey: 'status',
      cell: ({ row }) => {
        const needsDetails =
          missingRequiredCustomerFields(row.raw.customer).length > 0;
        const isConverted = row.raw.status === 'Converted';
        const hasArrived = !!row.raw.anpr_capture_id;
        // ROP is a hard gate on job creation, so it has to be part of "ready"
        // here too. Without it the row invited a click that the convert step
        // then refused, which reads as a broken button rather than a vehicle
        // still being verified.
        const ropFetched = row.raw.ropVerification?.fetch_status === 'Fetched';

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
          <StatusBadge status={String(row.status ?? '—')} coloredText />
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
          actions.push({
            id: 'delete',
            label: 'Delete Appointment',
            icon: <Trash2 className="w-4 h-4 text-rose-500" />,
            onClick: () => onDelete(row),
            variant: 'danger' as const,
          });
        }

        return <RowActions actions={actions} />;
      },
    },
  ], [onDelete, onEditCustomer, onConvert]);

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
        item.created.toLowerCase().includes(query),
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
