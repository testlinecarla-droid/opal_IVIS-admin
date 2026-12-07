'use client';

import React, { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Info, RefreshCw, TriangleAlert } from 'lucide-react';
import { cn } from '@/utils/cn';
import { getApiErrorMessage, shouldShowApiErrorToast } from '@/lib/apiResponse';
import { DataTable } from '@/components/ui/DataTable';
import { SideDrawer } from '@/components/ui/SideDrawer';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { CustomSelect } from '@/components/ui/CustomSelect';
import { DateRangePicker } from '@/components/ui/DateRangePicker';
import type { ColumnDef } from '@/types/ui.interfaces';
import { useOnlineAppointments } from '../hooks/useOnlineAppointments';
import { toDisplayStatus } from '../mappers';
import type { OnlineAppointmentListItem } from '../types';
import { OnlineAppointmentDetail } from './OnlineAppointmentDetail';

/**
 * One-line status strip above the table.
 *
 * Deliberately a single row rather than the stacked banner blocks this page
 * used to carry: the message explains why the list is empty, which takes one
 * sentence, and anything taller pushes the data off the screen.
 */
const StatusStrip: React.FC<{ tone: 'warn' | 'muted'; message: string }> = ({
  tone,
  message,
}) => (
  <div
    className={cn(
      'mb-3 flex items-center gap-2 rounded-lg border px-3 py-2 text-[13px]',
      tone === 'warn'
        ? 'border-amber-200 bg-amber-50 text-amber-800'
        : 'border-neutral-200 bg-neutral-50 text-slate-600',
    )}
  >
    {tone === 'warn' ? (
      <TriangleAlert size={14} className="shrink-0" />
    ) : (
      <Info size={14} className="shrink-0" />
    )}
    <span>{message}</span>
  </div>
);

const OnlineAppointmentsPage: React.FC = () => {
  const online = useOnlineAppointments();
  const [selected, setSelected] = useState<OnlineAppointmentListItem | null>(
    null,
  );
  /** True while the provider-event modal is open over the drawer. */
  const [eventModalOpen, setEventModalOpen] = useState(false);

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
      // Read off the row, not the cell value: a withdrawn booking's status is
      // frozen at whatever the provider last returned, so the raw value alone
      // would render a cancelled booking as a live one.
      cell: ({ row }) => <StatusBadge status={toDisplayStatus(row)} />,
      enableSorting: true,
    },
  ];

  const centreOptions = online.centres.map((centre) => ({
    label: centre.centre_name,
    value: centre.id,
  }));

  /**
   * Refresh pulls the provider before re-reading, so it can fail on their side.
   * Only confirm once it actually succeeded — a toast on a failed refresh would
   * tell the operator the list is current when it is not.
   */
  const handleRefresh = async () => {
    try {
      await online.refetch();
      toast.success('Online appointments refreshed successfully');
    } catch (err) {
      toast.error(
        getApiErrorMessage(err, 'Failed to refresh online appointments'),
      );
    }
  };


  return (
    <div className="w-full flex flex-col relative">
      {!online.centreId ? (
        <StatusStrip
          tone="muted"
          message="Select a centre to load its online appointments."
        />
      ) : online.isUnlinked ? (
        <StatusStrip
          tone="warn"
          message="This centre is not mapped to a branch, so there are no online appointments to show."
        />
      ) : null}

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
        pageSize={online.pageSize}
        onPageSizeChange={online.setPageSize}
        sortValue={online.sort}
        onSortChange={online.setSort}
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
            {/* No range selected means no date is sent at all and the backend
                serves the current day — so the button reads "Today" rather than
                "Pick a date", which would suggest nothing is loaded. */}
            <DateRangePicker
              from={online.dateFrom}
              to={online.dateTo}
              onChange={online.setDateRange}
              defaultFrom={online.defaultFrom}
              defaultTo={online.defaultTo}
              placeholder="Today"
              disabled={!online.centreId}
            />
            <button
              type="button"
              onClick={() => void handleRefresh()}
              disabled={!online.centreId || online.isFetching}
              className="group flex h-9 items-center gap-2 rounded-lg border border-[#d0d5dd] bg-white px-3 text-[13px] font-semibold text-[#344054] shadow-[0_1px_2px_rgba(16,24,40,0.05)] transition-all hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {/* Spins while fetching, rotates on hover — the same refresh
                  affordance used on the job detail screen. */}
              <RefreshCw
                size={14}
                className={`text-slate-500 transition-transform duration-500 ease-out ${
                  online.isFetching ? 'animate-spin' : 'group-hover:rotate-180'
                }`}
              />
              Refresh
            </button>
          </div>
        }
      />

      <SideDrawer
        open={selected !== null}
        onOpenChange={(open) => {
          // The provider-event modal is portaled onto the body so it can centre
          // on the page, which puts it outside the drawer's DOM — so the drawer
          // reads every click in it, Next included, as an interaction outside
          // and asks to close. Closing would unmount the modal along with it,
          // which is why one Next click dismissed both. While that modal is up,
          // the only thing that may close this drawer is the modal closing
          // first.
          if (!open && eventModalOpen) return;
          if (!open) setSelected(null);
        }}
        title="Booking details"
        description={selected?.bookingId}
        size="md"
      >
        {selected && (
          <OnlineAppointmentDetail
            item={selected}
            onModalOpenChange={setEventModalOpen}
          />
        )}
      </SideDrawer>

    </div>
  );
};

export default OnlineAppointmentsPage;
