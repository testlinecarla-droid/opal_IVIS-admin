import React, { useMemo } from 'react';
import { DataTable } from '@/components/ui/DataTable';
import type { AppointmentListRow } from '@/features/appointments/types';
import type { ColumnDef } from '@/types/ui.interfaces';
import { RowActions } from '@/components/ui/RowActions';
import { Pencil, Trash2 } from 'lucide-react';

interface AppointmentsListViewProps {
  rows: AppointmentListRow[];
  searchQuery: string;
  isLoading?: boolean;
  onEdit: (row: AppointmentListRow) => void;
  onDelete: (row: AppointmentListRow) => void;
}

export const AppointmentsListView: React.FC<AppointmentsListViewProps> = ({
  rows,
  searchQuery,
  isLoading = false,
  onEdit,
  onDelete,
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
      header: 'Booking Type',
      accessorKey: 'bookingType',
      cell: ({ value }) => (
        <span
          className={
            value === 'Online'
              ? 'inline-flex rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-sky-700'
              : 'inline-flex rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-700'
          }
        >
          {value}
        </span>
      ),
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
      cell: ({ row }) => (
        <RowActions
          actions={[
            {
              id: 'edit',
              label: 'Edit Appointment',
              icon: <Pencil className="w-4 h-4 text-slate-500" />,
              onClick: () => onEdit(row),
            },
            {
              id: 'delete',
              label: 'Delete Appointment',
              icon: <Trash2 className="w-4 h-4 text-rose-500" />,
              onClick: () => onDelete(row),
              variant: 'danger' as const,
            },
          ]}
        />
      ),
    },
  ], [onEdit, onDelete]);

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
      />
    </div>
  );
};
