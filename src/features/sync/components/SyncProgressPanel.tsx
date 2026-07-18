'use client';

import { useMemo } from 'react';
import type { SyncActivityEvent } from '@/features/sync/types';

interface SyncProgressPanelProps {
  activity: SyncActivityEvent[];
}

function StatusIcon({ status }: { status: SyncActivityEvent['status'] }) {
  if (status === 'started') {
    return (
      <span
        className="inline-block w-3.5 h-3.5 rounded-full border-2 border-neutral-300 border-t-slate-700 animate-spin shrink-0"
        aria-hidden
      />
    );
  }
  if (status === 'completed') {
    return (
      <span className="flex items-center justify-center w-3.5 h-3.5 rounded-full bg-emerald-500 text-white text-[9px] font-bold shrink-0 animate-fadeInSubmenu">
        ✓
      </span>
    );
  }
  if (status === 'failed') {
    return (
      <span className="flex items-center justify-center w-3.5 h-3.5 rounded-full bg-rose-500 text-white text-[9px] font-bold shrink-0">
        ✕
      </span>
    );
  }
  return <span className="inline-block w-3.5 h-3.5 rounded-full bg-neutral-200 shrink-0" aria-hidden />;
}

const PHASE_LABEL: Record<SyncActivityEvent['phase'], string> = {
  push: 'Pushing local changes',
  pull: 'Pulling central updates',
};

/** Live per-entity checklist while a sync run is in flight — see DATABASE_SYNC_MAPPING_UI_PLAN.md §3. */
export function SyncProgressPanel({ activity }: SyncProgressPanelProps) {
  // One row per entity — the latest event for that entity/phase wins
  // (started → completed/failed/skipped), so the list never grows past the
  // real entity count even though every transition is a separate event.
  const rows = useMemo(() => {
    const byKey = new Map<string, SyncActivityEvent>();
    for (const event of activity) {
      byKey.set(`${event.phase}-${event.entityKey}`, event);
    }
    return Array.from(byKey.values());
  }, [activity]);

  const total = rows.length;
  const settled = rows.filter((r) => r.status !== 'started').length;
  const failedCount = rows.filter((r) => r.status === 'failed').length;
  const progressPct = total > 0 ? Math.round((settled / total) * 100) : 0;
  const isDone = total > 0 && settled === total;
  const currentPhase = [...rows].reverse().find((r) => r.status === 'started')?.phase
    ?? rows[rows.length - 1]?.phase
    ?? 'push';

  if (!activity.length) return null;

  return (
    <div className="border border-neutral-200 rounded-xl bg-white shadow-sm overflow-hidden">
      {/* Header: overall status + progress bar */}
      <div className="p-4 border-b border-neutral-100">
        <div className="flex items-center justify-between mb-2.5">
          <div className="flex items-center gap-2">
            {!isDone && (
              <span
                className="inline-block w-3.5 h-3.5 rounded-full border-2 border-neutral-300 border-t-slate-700 animate-spin shrink-0"
                aria-hidden
              />
            )}
            <span className="text-[13px] font-semibold text-slate-800">
              {isDone
                ? failedCount > 0
                  ? 'Sync finished with errors'
                  : 'Sync complete'
                : `${PHASE_LABEL[currentPhase]}…`}
            </span>
          </div>
          <span className="text-[11.5px] font-semibold text-slate-400 tabular-nums">
            {settled}/{total}
          </span>
        </div>
        <div className="h-1.5 w-full bg-neutral-100 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full transition-all duration-500 ease-out ${
              failedCount > 0 && isDone ? 'bg-rose-500' : 'bg-slate-900'
            }`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>

      {/* Per-entity checklist */}
      <div className="p-4 max-h-72 overflow-y-auto">
        <div className="flex flex-col gap-2">
          {rows.map((event) => (
            <div
              key={`${event.phase}-${event.entityKey}`}
              className="flex items-center gap-2.5 text-[12.5px] animate-fadeInSubmenu"
            >
              <StatusIcon status={event.status} />
              <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-neutral-100 text-slate-500 shrink-0">
                {event.phase}
              </span>
              <span className="font-semibold text-slate-700 shrink-0">{event.entityKey}</span>
              <span className="text-slate-400 shrink-0">—</span>
              <span className="text-slate-500 truncate">{event.message}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
