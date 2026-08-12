'use client';

import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { RefreshCw, TriangleAlert } from 'lucide-react';
import { shouldShowApiErrorToast } from '@/lib/apiResponse';
import { DataTable } from '@/components/ui/DataTable';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { DateRangePicker } from '@/components/ui/DateRangePicker';
import type { ColumnDef } from '@/types/ui.interfaces';
import { useOnlineAppointments } from '../hooks/useOnlineAppointments';
import { toStatusLabel } from '../mappers';
import type { OnlineAppointmentListItem } from '../types';
import { OnlineAppointmentDetail } from './OnlineAppointmentDetail';

const OnlineAppointmentsPage: React.FC = () => {
  const online = useOnlineAppointments();
  const [selected, setSelected] = useState<OnlineAppointmentListItem | null>(
    null,
  );

  useEffect(() => {
    if (shouldShowApiErrorToast(online.error)) {
      toast.error(online.error!);
    }
  }, [online.error]);

  const columns: ColumnDef<OnlineAppointmentListItem>[] = [
    {
      id: 'bookingId',
      header: 'Booking ID',
      accessorKey: 'bookingId',
      cell: ({ value }) => (
        <span className="font-medium text-gray-900">{String(value)}</span>
      ),
      enableSorting: true,
      enableHiding: false,
    },
    {
      id: 'slot',
      header: 'Booking Date',
      accessorKey: 'slot',
      cell: ({ value }) => (
        <span className="text-gray-500 font-medium">{String(value)}</span>
      ),
      enableSorting: true,
    },
    {
      id: 'plateNumber',
      header: 'Plate',
      accessorKey: 'plateNumber',
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="font-medium text-gray-900">{row.plateNumber}</span>
          <span className="text-[11px] text-gray-400">{row.plateType}</span>
        </div>
      ),
      enableSorting: true,
    },
    {
      id: 'vehicle',
      header: 'Vehicle',
      accessorKey: 'vehicle',
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="text-gray-500 font-medium">{row.vehicle}</span>
          <span className="text-[11px] text-gray-400">{row.category}</span>
        </div>
      ),
    },
    {
      id: 'customerName',
      header: 'Customer',
      accessorKey: 'customerName',
      cell: ({ row }) => (
        <div className="flex flex-col">
          <span className="text-gray-500 font-medium">{row.customerName}</span>
          <span className="text-[11px] text-gray-400">
            {row.customerPhone}
          </span>
        </div>
      ),
      enableSorting: true,
    },
    {
      id: 'assignedLane',
      header: 'Lane',
      accessorKey: 'assignedLane',
      cell: ({ value }) => (
        <span className="text-gray-500 font-medium">{String(value)}</span>
      ),
    },
    {
      id: 'fee',
      header: 'Fee',
      accessorKey: 'fee',
      cell: ({ row }) => (
        <span
          className={
            row.isReinspection
              ? 'font-medium text-emerald-600'
              : 'text-gray-500 font-medium'
          }
        >
          {row.fee}
        </span>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      accessorKey: 'status',
      cell: ({ value }) => <StatusBadge status={toStatusLabel(String(value))} />,
      enableSorting: true,
    },
  ];

  const centreOptions = online.centres.map((centre) => ({
    label: centre.centre_name,
    value: centre.id,
  }));


  return (
    <div className="w-full flex flex-col relative">
      {online.isUnlinked && (
        <div className="mb-4 flex items-start gap-3 rounded-[10px] border border-amber-200 bg-amber-50 p-4">
          <TriangleAlert size={18} className="mt-0.5 shrink-0 text-amber-600" />
          <div className="text-[13px]">
            <p className="font-medium text-amber-900">
              This centre is not linked to an appointment branch yet
            </p>
            <p className="mt-0.5 text-amber-700">
              Online bookings cannot be read until a branch is selected for it.
            </p>
          </div>
        </div>
      )}

      {!online.isUnlinked && (online.branchStatus?.drift?.length ?? 0) > 0 && (
        <div className="mb-4 flex items-start gap-3 rounded-[10px] border border-amber-200 bg-amber-50 p-4">
          <TriangleAlert size={18} className="mt-0.5 shrink-0 text-amber-600" />
          <div className="text-[13px]">
            <p className="font-medium text-amber-900">
              Lane mapping needs attention
            </p>
            <ul className="mt-1 list-inside list-disc text-amber-700">
              {online.branchStatus?.drift.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      <DataTable
        data={online.items}
        columns={columns}
        loading={online.isLoading}
        showControls
        showColumnVisibility={false}
        serverSidePagination
        currentPage={online.page}
        onPageChange={online.setPage}
        totalRows={online.total}
        totalPages={online.totalPages}
        searchPlaceholder="Search by"
        animatedSearchHints={['Booking ID', 'Plate', 'Customer', 'Vehicle']}
        searchValue={online.search}
        onSearchChange={online.setSearch}
        onRowClick={(row) => setSelected(row)}
        rightElement={
          <div className="flex items-center gap-2 flex-wrap">
            {/* Only a super admin picks a centre; everyone else is scoped to
                their assigned centre, which also fixes the provider branch. */}
            {online.isSuperAdmin && (
              <div className="w-56">
                <CustomSelect
                  label={online.selectedCentreLabel}
                  options={centreOptions}
                  value={online.centreId}
                  onChange={online.setCentreId}
                />
              </div>
            )}
            <DateRangePicker
              from={online.dateFrom}
              to={online.dateTo}
              onChange={online.setDateRange}
              defaultFrom={online.today}
              defaultTo={online.today}
              disabled={!online.centreId}
            />
            <button
              type="button"
              onClick={() => void online.refetch()}
              disabled={!online.centreId || online.isFetching}
              className="flex h-9 items-center gap-2 rounded-lg border border-[#d0d5dd] px-3 text-[13px] font-medium text-neutral-700 shadow-sm hover:bg-neutral-50 disabled:opacity-50"
            >
              <RefreshCw
                size={14}
                className={online.isFetching ? 'animate-spin' : ''}
              />
              Refresh
            </button>
          </div>
        }
      />

      <SideDrawer
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open) setSelected(null);
        }}
        title="Booking details"
        description={selected?.bookingId}
        size="md"
      >
        {selected && <OnlineAppointmentDetail item={selected} />}
      </SideDrawer>

    </div>
  );
};

export default OnlineAppointmentsPage;
