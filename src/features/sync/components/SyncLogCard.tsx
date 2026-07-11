'use client';

import { RefreshCw } from 'lucide-react';
import type { ApiSyncRun } from '@/features/sync/types';

interface SyncLogCardProps {
  runs: ApiSyncRun[];
  syncing: boolean;
  disabled: boolean;
  onSyncNow: () => void;
}

function formatDate(value?: string | null): string {
  if (!value) return 'Never';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return 'Never';
  return date.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

const STATUS_DOT: Record<ApiSyncRun['status'], string> = {
  SUCCESS: 'bg-emerald-400 ring-emerald-100',
  PARTIAL: 'bg-amber-400 ring-amber-100',
  FAILED: 'bg-rose-400 ring-rose-100',
  IN_PROGRESS: 'bg-slate-300 ring-slate-100',
};

function rowCount(counts: Record<string, number>): number {
  return Object.values(counts).reduce((sum, n) => sum + n, 0);
}

/**
 * Right-sidebar card on the Sync Log tab: Sync Now action + persisted run
 * history (GET /sync/runs, backed by sync_run_log — survives page refresh,
 * unlike the old client-side-only rolling buffer). See
 * Database_sync_arch_replan.md §10/§11.
 */
export function SyncLogCard({ runs, syncing, disabled, onSyncNow }: SyncLogCardProps) {
  const latest = runs[0];

  return (
    <div className="border border-neutral-200 rounded-xl bg-white shadow-sm flex flex-col overflow-hidden">
      <div className="p-5 flex flex-col gap-3 border-b border-neutral-100">
        <span className="text-[12.5px] text-slate-500">
          Last synced:{' '}
          <span className="font-semibold text-slate-700">{formatDate(latest?.started_at)}</span>
          {latest?.status ? (
            <>
              {' · '}
              <span className="font-semibold text-slate-700">{latest.status}</span>
            </>
          ) : null}
        </span>
        <button
          onClick={onSyncNow}
          disabled={disabled || syncing}
          className="w-full flex items-center justify-center gap-2 px-6 py-2.5 bg-slate-900 text-white rounded-lg text-[13px] font-semibold hover:bg-slate-800 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? 'Syncing…' : 'Sync Now'}
        </button>
      </div>

      <div className="p-5">
        <h4 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 mb-3">
          Run history
        </h4>

        {runs.length === 0 ? (
          <p className="text-[12.5px] text-slate-400">No sync runs yet.</p>
        ) : (
          <div className="relative flex flex-col gap-4 max-h-[420px] overflow-y-auto pr-1">
            <div className="absolute left-[5px] top-1 bottom-1 w-px bg-neutral-200" aria-hidden />
            {runs.map((run) => (
              <div key={run.id} className="relative flex gap-3 pl-0.5">
                <span
                  className={`mt-1 w-2.5 h-2.5 rounded-full ring-4 shrink-0 z-10 ${STATUS_DOT[run.status]}`}
                  aria-hidden
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-[13px] font-bold text-slate-800 truncate">{run.status}</span>
                    <span className="text-[11px] font-medium text-slate-400 shrink-0">
                      {formatDate(run.started_at)}
                    </span>
                  </div>
                  <span className="inline-block mt-1 text-[11px] font-semibold text-slate-600 bg-neutral-100 rounded px-2 py-0.5 truncate max-w-full">
                    {rowCount(run.pushed)} pushed · {rowCount(run.pulled)} pulled
                    {run.error ? ` · ${run.error}` : ''}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
