'use client';

import React from 'react';
import { Eye } from 'lucide-react';

import { DataTable } from '@/components/ui/DataTable';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatDateTime, formatEnumLabel } from '@/utils/format';
import type { ColumnDef } from '@/types/ui.interfaces';
import type { ApiSyncRun } from '@/features/sync/types';

interface SyncRunHistoryTableProps {
  runs: ApiSyncRun[];
  onView: (run: ApiSyncRun) => void;
}

function total(counts: Record<string, number>): number {
  return Object.values(counts).reduce((sum, n) => sum + n, 0);
}

/**
 * Run history as a table rather than the previous timeline.
 *
 * The timeline could only show a run's totals, and crammed any error onto the
 * same line where it truncated. A table gives each run a row that reads at a
 * glance and pushes the per-entity breakdown into a detail view, which is
 * where an operator diagnosing a PARTIAL run actually needs to end up.
 */
export const SyncRunHistoryTable: React.FC<SyncRunHistoryTableProps> = ({
  runs,
  onView,
}) => {
  const columns: ColumnDef<ApiSyncRun>[] = [
    {
      id: 'started_at',
      header: 'Started',
      accessorKey: 'started_at',
      cell: ({ row }) => (
        <span className="text-[13px] font-medium text-slate-700">
          {formatDateTime(row.started_at)}
        </span>
      ),
      enableSorting: true,
    },
    {
      id: 'status',
      header: 'Status',
      accessorKey: 'status',
      cell: ({ row }) => <StatusBadge status={formatEnumLabel(row.status)} />,
      enableSorting: true,
    },
    {
      id: 'pushed',
      header: 'Pushed',
      accessorKey: 'pushed',
      cell: ({ row }) => (
        <span className="text-[13px] text-slate-600">{total(row.pushed)}</span>
      ),
      enableSorting: false,
    },
    {
      id: 'pulled',
      header: 'Pulled',
      accessorKey: 'pulled',
      cell: ({ row }) => (
        <span className="text-[13px] text-slate-600">{total(row.pulled)}</span>
      ),
      enableSorting: false,
    },
    {
      id: 'error',
      header: 'Detail',
      accessorKey: 'error',
      cell: ({ row }) => (
        <span
          className={`block max-w-xs truncate text-[12.5px] ${
            row.error ? 'text-rose-600' : 'text-slate-400'
          }`}
          title={row.error ?? undefined}
        >
          {row.error ?? '—'}
        </span>
      ),
      enableSorting: false,
    },
    {
      id: 'actions',
      header: 'Actions',
      enableSorting: false,
      enableHiding: false,
      cell: ({ row }) => (
        <button
          type="button"
          title="View full history"
          onClick={(e) => {
            e.stopPropagation();
            onView(row);
          }}
          className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-neutral-100 hover:text-slate-800"
        >
          <Eye className="h-4 w-4" />
        </button>
      ),
    },
  ];

  return (
    <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-sm">
      <div className="border-b border-neutral-200 px-5 py-4">
        <h3 className="text-[15px] font-semibold text-slate-800">Run History</h3>
        <p className="mt-0.5 text-[12.5px] text-slate-500">
          Past sync runs for this centre — open a row for its per-entity
          breakdown
        </p>
      </div>
      <DataTable
        data={runs}
        columns={columns}
        showControls={false}
        showColumnVisibility={false}
        onRowClick={(row) => onView(row)}
      />
    </div>
  );
};

export default SyncRunHistoryTable;
