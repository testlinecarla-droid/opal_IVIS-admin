import React, { useMemo } from 'react';
import { Trash2, UserPen } from 'lucide-react';

const ConvertToJobIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg className={className} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path
      d="M12 16L16 12M16 12L12 8M16 12H8M22 12C22 17.5228 17.5228 22 12 22C6.47715 22 2 17.5228 2 12C2 6.47715 6.47715 2 12 2C17.5228 2 22 6.47715 22 12Z"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

import { DataTable } from '@/components/ui/DataTable';
import { RowActions } from '@/components/ui/RowActions';
import { StatusBadge } from '@/components/ui/StatusBadge';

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
      cell: ({ value }) => <span className="text-gray-500">{value}</span>,
      enableSorting: false,
    },
    {
      header: 'Status',
      accessorKey: 'status',
      cell: ({ value }) => <StatusBadge status={String(value ?? '—')} coloredText />,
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
        // The vehicle hasn't physically arrived (no ANPR capture linked) yet —
        // Convert to Job must wait until the car is actually seen on-site.
        const hasArrived = !!row.raw.anpr_capture_id;

        const actions = [];
        // Step 1 — required details missing: nudge the operator to fill them.
        if (needsDetails) {
          actions.push({
            id: 'edit-customer',
            label: 'Add Customer Details',
            icon: <UserPen className="w-4 h-4 animate-shake" />,
            onClick: () => onEditCustomer(row),
          });
        } else if (!isConverted && !hasArrived) {
          actions.push({
            id: 'convert',
            label: 'Waiting for vehicle to arrive',
            icon: <ConvertToJobIcon className="w-4 h-4 text-slate-400" />,
            onClick: () => onConvert(row),
            disabled: true,
          });
        } else if (!isConverted) {
          // Step 2 — details complete, vehicle arrived, not yet converted: nudge convert-to-job.
          actions.push({
            id: 'convert',
            label: 'Convert to Job',
            icon: <ConvertToJobIcon className="w-4 h-4 text-emerald-600 animate-shake" />,
            onClick: () => onConvert(row),
          });
        }
        // Step 3 — converted: only delete remains.
        actions.push({
          id: 'delete',
          label: 'Delete Appointment',
          icon: <Trash2 className="w-4 h-4 text-rose-500" />,
          onClick: () => onDelete(row),
          variant: 'danger' as const,
        });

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
