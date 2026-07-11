'use client';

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
    return <span className="text-emerald-600 shrink-0">✓</span>;
  }
  if (status === 'failed') {
    return <span className="text-rose-600 shrink-0">✕</span>;
  }
  return <span className="text-slate-300 shrink-0">–</span>;
}

/** Live per-entity checklist while a sync run is in flight — see DATABASE_SYNC_MAPPING_UI_PLAN.md §3. */
export function SyncProgressPanel({ activity }: SyncProgressPanelProps) {
  if (!activity.length) {
    return (
      <div className="border border-neutral-200 rounded-xl bg-white p-5 text-[12.5px] text-slate-400">
        Waiting for sync to start…
      </div>
    );
  }

  return (
    <div className="border border-neutral-200 rounded-xl bg-white shadow-sm p-4 max-h-72 overflow-y-auto">
      <div className="flex flex-col gap-2">
        {activity.map((event, i) => (
          <div key={`${event.entityKey}-${event.phase}-${i}`} className="flex items-center gap-2.5 text-[12.5px]">
            <StatusIcon status={event.status} />
            <span className="font-semibold text-slate-700">{event.entityKey}</span>
            <span className="text-slate-400">—</span>
            <span className="text-slate-500">{event.message}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
