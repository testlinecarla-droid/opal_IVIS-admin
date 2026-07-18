'use client';

import { RefreshCw } from 'lucide-react';
import type { ApiSyncRun } from '@/features/sync/types';
import { formatDateShort } from '@/utils/format';

function formatDate(value?: string | null): string {
  if (!value) return 'Never';
  return formatDateShort(value);
}

const STATUS_DOT: Record<ApiSyncRun['status'], string> = {
  SUCCESS: 'bg-emerald-400 ring-emerald-100',
  PARTIAL: 'bg-amber-400 ring-amber-100',
  FAILED: 'bg-rose-400 ring-rose-100',
  IN_PROGRESS: 'bg-slate-300 ring-slate-100',
};

const STATUS_BADGE: Record<ApiSyncRun['status'], string> = {
  SUCCESS: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  PARTIAL: 'bg-amber-50 text-amber-700 border-amber-200',
  FAILED: 'bg-rose-50 text-rose-700 border-rose-200',
  IN_PROGRESS: 'bg-slate-100 text-slate-500 border-slate-200',
};

function rowCount(counts: Record<string, number>): number {
  return Object.values(counts).reduce((sum, n) => sum + n, 0);
}

export type ConnectionStepStatus = 'pending' | 'active' | 'done' | 'failed';

export interface ConnectionStep {
  label: string;
  status: ConnectionStepStatus;
}

function stepCircleClasses(status: ConnectionStepStatus): string {
  if (status === 'done') return 'bg-emerald-600 text-white shadow-sm ring-2 ring-emerald-600';
  if (status === 'failed') return 'bg-rose-600 text-white shadow-sm ring-2 ring-rose-600';
  if (status === 'active') return 'bg-slate-900 text-white shadow-sm ring-2 ring-slate-900';
  return 'bg-slate-200 text-slate-500 ring-2 ring-slate-200';
}

function stepLabelClasses(status: ConnectionStepStatus): string {
  if (status === 'done') return 'text-emerald-700 font-bold';
  if (status === 'failed') return 'text-rose-700 font-bold';
  if (status === 'active') return 'text-slate-800 font-bold';
  return 'text-slate-400 font-semibold';
}

/** Vertical numbered-step tracker — same circle/line language as the
 * Walk-in wizard's step bar, adapted to a vertical checklist. */
function ConnectionStepTracker({ steps }: { steps: ConnectionStep[] }) {
  return (
    <div className="relative flex flex-col gap-5">
      <div className="absolute left-3.5 top-3.5 bottom-3.5 w-0.5 bg-slate-200" aria-hidden />
      {steps.map((step, i) => (
        <div key={step.label} className="relative flex items-center gap-3 animate-fadeInSubmenu">
          <div
            className={`w-7 h-7 shrink-0 rounded-full flex items-center justify-center text-[11px] font-bold transition-all duration-300 relative z-10 border-2 border-white ${stepCircleClasses(step.status)}`}
          >
            {step.status === 'done' ? (
              '✓'
            ) : step.status === 'failed' ? (
              '✕'
            ) : step.status === 'active' ? (
              <span className="inline-block w-2.5 h-2.5 rounded-full border-2 border-white/40 border-t-white animate-spin" />
            ) : (
              i + 1
            )}
          </div>
          <span className={`text-[13px] transition-colors duration-300 ${stepLabelClasses(step.status)}`}>
            {step.label}
          </span>
        </div>
      ))}
    </div>
  );
}

interface SyncNowCardProps {
  syncing: boolean;
  disabled: boolean;
  onSyncNow: () => void;
  connectionSteps?: ConnectionStep[];
}

/** Left-hand card: manual "Sync Now" trigger, and — while a run is in
 * flight — a vertical numbered-step tracker for the connection handshake,
 * matching the app's wizard step-bar language. */
export function SyncNowCard({ syncing, disabled, onSyncNow, connectionSteps }: SyncNowCardProps) {
  return (
    <div className="border border-neutral-200 rounded-xl bg-white shadow-sm overflow-hidden">
      <div className="p-5 flex flex-col gap-4">
        <div>
          <h3 className="text-[15px] font-semibold text-slate-800">Manual Sync</h3>
          <p className="text-[12.5px] text-slate-500 mt-0.5">Push and pull this centre's data on demand</p>
        </div>

        <button
          onClick={onSyncNow}
          disabled={disabled || syncing}
          className="w-full flex items-center justify-center gap-2 px-6 py-2.5 bg-slate-900 text-white rounded-lg text-[13px] font-semibold hover:bg-slate-800 transition-all shadow-sm disabled:opacity-50 disabled:cursor-not-allowed"
        >
          <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
          {syncing ? 'Syncing…' : 'Sync Now'}
        </button>
      </div>

      {connectionSteps && connectionSteps.length > 0 && (
        <div className="px-5 pb-5 pt-2 border-t border-neutral-100">
          <ConnectionStepTracker steps={connectionSteps} />
        </div>
      )}
    </div>
  );
}

interface SyncRunHistoryCardProps {
  runs: ApiSyncRun[];
}

/**
 * Right-hand card: persisted run history (GET /sync/runs, backed by
 * sync_run_log — survives page refresh, unlike the old client-side-only
 * rolling buffer). See Database_sync_arch_replan.md §10/§11.
 */
export function SyncRunHistoryCard({ runs }: SyncRunHistoryCardProps) {
  return (
    <div className="border border-neutral-200 rounded-xl bg-white shadow-sm p-5">
      <div className="mb-4">
        <h3 className="text-[15px] font-semibold text-slate-800">Run History</h3>
        <p className="text-[12.5px] text-slate-500 mt-0.5">Past sync runs for this centre</p>
      </div>

      {runs.length === 0 ? (
        <p className="text-[12.5px] text-slate-400">No sync runs yet.</p>
      ) : (
        <div className="relative flex flex-col gap-4 max-h-[36rem] overflow-y-auto pr-1">
          <div className="absolute left-1.25 top-1 bottom-1 w-px bg-neutral-200" aria-hidden />
          {runs.map((run) => (
            <div key={run.id} className="relative flex gap-3 pl-0.5">
              <span
                className={`mt-1.5 w-2.5 h-2.5 rounded-full ring-4 shrink-0 z-10 ${STATUS_DOT[run.status]}`}
                aria-hidden
              />
              <div className="flex-1 min-w-0 flex items-center justify-between gap-3 pb-4 border-b border-neutral-100 last:border-b-0 last:pb-0">
                <div className="flex items-center gap-3 min-w-0">
                  <span
                    className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-bold shrink-0 ${STATUS_BADGE[run.status]}`}
                  >
                    {run.status}
                  </span>
                  <span className="text-[12.5px] font-semibold text-slate-600 truncate">
                    {rowCount(run.pushed)} pushed · {rowCount(run.pulled)} pulled
                    {run.error ? ` · ${run.error}` : ''}
                  </span>
                </div>
                <span className="text-[11.5px] font-medium text-slate-400 shrink-0">
                  {formatDate(run.started_at)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
