'use client';

import React from 'react';

import { SideDrawer } from '@/components/ui/SideDrawer';
import { StatusBadge } from '@/components/ui/StatusBadge';
import { formatDateTime, formatEnumLabel } from '@/utils/format';
import type { ApiSyncRun } from '@/features/sync/types';
import { CopyButton } from '@/components/ui/CopyButton';

interface SyncRunDetailDrawerProps {
  run: ApiSyncRun | null;
  onClose: () => void;
}

function total(counts: Record<string, number>): number {
  return Object.values(counts).reduce((sum, n) => sum + n, 0);
}

function duration(run: ApiSyncRun): string {
  if (!run.finished_at) return 'Still running';
  const ms =
    new Date(run.finished_at).getTime() - new Date(run.started_at).getTime();
  if (ms < 1000) return `${ms} ms`;
  if (ms < 60_000) return `${(ms / 1000).toFixed(1)} s`;
  return `${Math.floor(ms / 60_000)}m ${Math.round((ms % 60_000) / 1000)}s`;
}

const Row: React.FC<{ label: string; value: React.ReactNode }> = ({
  label,
  value,
}) => (
  <div className="flex items-start justify-between gap-4 py-2 border-b border-neutral-100 last:border-b-0">
    <span className="text-[12.5px] text-slate-500">{label}</span>
    <span className="flex items-center gap-1.5 text-[13px] font-medium text-slate-900 text-right">
      {value}
      {/* Only a plain string is worth copying — a rendered badge or chip has
          no single value the clipboard could carry. */}
      {typeof value === 'string' && <CopyButton value={value} label={label} />}
    </span>
  </div>
);

/**
 * Per-entity breakdown of one run.
 *
 * The list only ever showed totals, which is enough to see that a run went
 * PARTIAL but not enough to act on it — the useful question is which entity
 * failed, and a run's `pushed`/`pulled` maps already carry that per key.
 */
export const SyncRunDetailDrawer: React.FC<SyncRunDetailDrawerProps> = ({
  run,
  onClose,
}) => {
  const entityKeys = run
    ? [
      ...new Set([...Object.keys(run.pushed), ...Object.keys(run.pulled)]),
    ].sort()
    : [];

  return (
    <SideDrawer
      open={run !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      title="Sync run details"
      description={run ? formatDateTime(run.started_at) : undefined}
      size="md"
    >
      {run && (
        <div className="flex flex-col gap-5">
          <div className="rounded-xl border border-neutral-200 bg-[#F9FAFB] px-4 py-2">
            <Row
              label="Status"
              value={<StatusBadge status={formatEnumLabel(run.status)} />}
            />
            <Row label="Started" value={formatDateTime(run.started_at)} />
            <Row
              label="Finished"
              value={
                run.finished_at ? formatDateTime(run.finished_at) : '—'
              }
            />
            <Row label="Duration" value={duration(run)} />
            <Row label="Rows pushed" value={total(run.pushed)} />
            <Row label="Rows pulled" value={total(run.pulled)} />
          </div>

          {run.error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5">
              <p className="text-[12px] font-bold uppercase tracking-wider text-rose-700">
                Error
              </p>
              <p className="mt-1 text-[12.5px] leading-relaxed text-rose-700 wrap-break-word">
                {run.error}
              </p>
            </div>
          )}

          <div>
            <p className="mb-2 text-[12px] font-bold uppercase tracking-wider text-slate-400">
              Per entity
            </p>
            {entityKeys.length === 0 ? (
              <p className="text-[12.5px] text-slate-400">
                No rows moved in this run.
              </p>
            ) : (
              <div className="overflow-hidden rounded-xl border border-neutral-200">
                <table className="w-full text-left">
                  <thead className="bg-[#F9FAFB]">
                    <tr>
                      <th className="px-3.5 py-2 text-[11.5px] font-bold uppercase tracking-wider text-slate-500">
                        Entity
                      </th>
                      <th className="px-3.5 py-2 text-right text-[11.5px] font-bold uppercase tracking-wider text-slate-500">
                        Pushed
                      </th>
                      <th className="px-3.5 py-2 text-right text-[11.5px] font-bold uppercase tracking-wider text-slate-500">
                        Pulled
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {entityKeys.map((key) => (
                      <tr key={key} className="border-t border-neutral-100">
                        <td className="px-3.5 py-2 text-[12.5px] font-medium text-slate-700">
                          {key}
                        </td>
                        <td className="px-3.5 py-2 text-right text-[12.5px] text-slate-600">
                          {run.pushed[key] ?? 0}
                        </td>
                        <td className="px-3.5 py-2 text-right text-[12.5px] text-slate-600">
                          {run.pulled[key] ?? 0}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}
    </SideDrawer>
  );
};

export default SyncRunDetailDrawer;
