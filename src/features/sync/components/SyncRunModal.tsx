'use client';

import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Check, TriangleAlert, X, XCircle } from 'lucide-react';

import { TetrominoLoader } from '@/components/ui/TetrominoLoader';
import { SuccessPanel } from '@/components/ui/SuccessPanel';
import type {
  ApiSyncRun,
  SyncActivityEvent,
  SyncMode,
} from '@/features/sync/types';

export type SyncRunPhase = 'running' | 'done';

interface SyncRunModalProps {
  open: boolean;
  phase: SyncRunPhase;
  activity: SyncActivityEvent[];
  result: ApiSyncRun | null;
  /** Which half is running, so the copy names the real direction. */
  mode: SyncMode;
  onClose: () => void;
}

/**
 * Shown in order while nothing more specific is known.
 *
 * A run's real per-entity events only start arriving once the handshake and
 * both connections are up, which on a sleeping central server can be tens of
 * seconds. Without these the modal would sit on a single frozen sentence for
 * the whole wake-up and read as hung.
 */
const SHARED_OPENING = [
  'Connecting to the central database…',
  'Verifying this centre’s credentials…',
  'Checking schema versions match…',
];

/**
 * Copy per direction. The opening three are shared because they describe the
 * handshake, which happens either way; only the working lines differ.
 */
const STAGE_MESSAGES: Record<SyncMode, string[]> = {
  push: [
    ...SHARED_OPENING,
    'Reading this centre’s new records…',
    'Sending jobs, payments and appointments up…',
    'Still working — a busy day takes a moment…',
  ],
  pull: [
    ...SHARED_OPENING,
    'Requesting the latest master data…',
    'Applying centres, lines, users and charges…',
    'Still working — large tables take a moment…',
  ],
  full: [
    ...SHARED_OPENING,
    'Sending this centre’s changes up…',
    'Pulling updates from central…',
    'Still working — large tables take a moment…',
  ],
};

/** Matches the button that started the run, so the modal confirms the choice. */
const TITLE: Record<SyncMode, string> = {
  push: 'Pushing data to central',
  pull: 'Syncing masters from central',
  full: 'Syncing with the central database',
};

/** How long a stage reads as "in progress" before it ticks. */
const STAGE_INTERVAL_MS = 2000;

/** How long its green tick stays up before the next stage takes over. */
const TICK_HOLD_MS = 750;

function totalOf(counts: Record<string, number> | undefined): number {
  return Object.values(counts ?? {}).reduce((sum, n) => sum + n, 0);
}

/**
 * Leading mark for the current stage line: a ring while the step is running,
 * a filled green tick once it completes, red on a real failure.
 *
 * Fixed 18px whatever the state, so the text beside it never shifts sideways
 * as the mark swaps — the line should read as one step changing state, not as
 * a new line arriving.
 */
const StageIndicator: React.FC<{ state: 'active' | 'done' | 'failed' }> = ({
  state,
}) => (
  <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center">
    {state === 'active' ? (
      <span
        className="h-3.75 w-3.75 animate-spin rounded-full border-2 border-neutral-200 border-t-slate-600"
        aria-hidden
      />
    ) : (
      <motion.span
        initial={{ scale: 0 }}
        animate={{ scale: 1 }}
        transition={{ type: 'spring', stiffness: 420, damping: 16 }}
        className={`flex h-4.5 w-4.5 items-center justify-center rounded-full ${
          state === 'done' ? 'bg-emerald-500' : 'bg-rose-500'
        }`}
      >
        {state === 'done' ? (
          <Check className="h-3 w-3 text-white" strokeWidth={3.5} />
        ) : (
          <X className="h-3 w-3 text-white" strokeWidth={3.5} />
        )}
      </motion.span>
    )}
  </span>
);

const closeButton =
  'rounded-xl bg-slate-900 px-6 py-2.5 text-[15px] font-semibold text-white transition-opacity hover:opacity-90';

export const SyncRunModal: React.FC<SyncRunModalProps> = ({
  open,
  phase,
  activity,
  result,
  mode,
  onClose,
}) => {
  const [stage, setStage] = useState(0);
  const [stageDone, setStageDone] = useState(false);
  const running = phase === 'running';

  /*
   * Each stage runs, ticks, then hands over to the next.
   *
   * Two timers rather than one interval: the first marks the current line
   * complete, the second holds that tick on screen long enough to be read
   * before advancing. Without the hold the tick would render and vanish in the
   * same frame as the text swap, so a step would never visibly finish.
   *
   * The final line has no timer at all — it stays active until the run itself
   * resolves. Ticking it would claim the sync had finished while it is still
   * working, and looping back to "Connecting…" would suggest a restart.
   */
  useEffect(() => {
    if (!open || !running) {
      setStage(0);
      setStageDone(false);
      return;
    }
    if (stage >= STAGE_MESSAGES[mode].length - 1) return;

    const tickAt = window.setTimeout(
      () => setStageDone(true),
      STAGE_INTERVAL_MS,
    );
    const advanceAt = window.setTimeout(() => {
      setStageDone(false);
      setStage((s) => Math.min(s + 1, STAGE_MESSAGES[mode].length - 1));
    }, STAGE_INTERVAL_MS + TICK_HOLD_MS);

    return () => {
      window.clearTimeout(tickAt);
      window.clearTimeout(advanceAt);
    };
  }, [open, running, stage, mode]);

  if (!open) return null;

  // Real activity outranks the script the moment any arrives: it names the
  // actual entity being moved, which the generic copy cannot. Its own status
  // then drives the indicator, so a real failure shows as one instead of being
  // ticked off by the scripted timer.
  const live = activity.length ? activity[activity.length - 1] : null;
  const statusLine = live?.message ?? STAGE_MESSAGES[mode][stage];
  const lineState: 'active' | 'done' | 'failed' = live
    ? live.status === 'completed'
      ? 'done'
      : live.status === 'failed'
        ? 'failed'
        : 'active'
    : stageDone
      ? 'done'
      : 'active';

  const failed = result?.status === 'FAILED';
  const partial = result?.status === 'PARTIAL';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 backdrop-blur-[2px] p-4">
      <div className="w-full max-w-lg rounded-2xl border border-neutral-200 bg-white p-10 shadow-2xl animate-fadeInSubmenu">
        {running ? (
          <div className="flex flex-col items-center py-2 text-center">
            <TetrominoLoader />

            <h3 className="mt-7 text-[19px] font-bold text-slate-900">
              {TITLE[mode]}
            </h3>

            {/* Keyed on the text so each new line cross-fades in place instead
                of the container jumping as the copy changes length. The
                indicator sits outside that key so the spinner→tick swap
                animates on the SAME line rather than being replaced with it. */}
            <div className="mt-3 flex h-10 items-center justify-center gap-2.5 px-2">
              <StageIndicator state={lineState} />
              <AnimatePresence mode="wait">
                <motion.p
                  key={statusLine}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.25 }}
                  className={`text-[14.5px] leading-relaxed ${
                    lineState === 'done'
                      ? 'text-emerald-600'
                      : lineState === 'failed'
                        ? 'text-rose-600'
                        : 'text-slate-500'
                  }`}
                >
                  {statusLine}
                </motion.p>
              </AnimatePresence>
            </div>
          </div>
        ) : failed || partial ? (
          <div className="flex flex-col items-center py-4 text-center">
            {failed ? (
              <XCircle className="h-12 w-12 text-rose-500" />
            ) : (
              <TriangleAlert className="h-12 w-12 text-amber-500" />
            )}
            <h3 className="mt-3 text-[19px] font-bold text-slate-900">
              {failed ? 'Sync failed' : 'Sync partly completed'}
            </h3>
            <p className="mt-1 text-[14.5px] text-slate-500">
              {mode === 'pull'
                ? `Pulled ${totalOf(result?.pulled)}`
                : mode === 'push'
                  ? `Pushed ${totalOf(result?.pushed)}`
                  : `Pushed ${totalOf(result?.pushed)} · Pulled ${totalOf(result?.pulled)}`}
            </p>
            {result?.error && (
              <p className="mt-3 max-h-28 w-full overflow-y-auto rounded-lg bg-rose-50 px-3 py-2 text-left text-[13px] leading-relaxed text-rose-700">
                {result.error}
              </p>
            )}
            <button type="button" onClick={onClose} className={`mt-6 ${closeButton}`}>
              Close
            </button>
          </div>
        ) : (
          <SuccessPanel
            title="Sync complete"
            message={
              // Only report the direction that actually ran — a push-only run
              // saying "pulled 0 rows" reads as a failure rather than a
              // phase that was never asked for.
              mode === 'pull' ? (
                <>
                  Pulled{' '}
                  <span className="font-semibold text-slate-700">
                    {totalOf(result?.pulled)}
                  </span>{' '}
                  row{totalOf(result?.pulled) === 1 ? '' : 's'} from central.
                </>
              ) : mode === 'push' ? (
                <>
                  Pushed{' '}
                  <span className="font-semibold text-slate-700">
                    {totalOf(result?.pushed)}
                  </span>{' '}
                  row{totalOf(result?.pushed) === 1 ? '' : 's'} to central.
                </>
              ) : (
                <>
                  Pushed{' '}
                  <span className="font-semibold text-slate-700">
                    {totalOf(result?.pushed)}
                  </span>{' '}
                  and pulled{' '}
                  <span className="font-semibold text-slate-700">
                    {totalOf(result?.pulled)}
                  </span>{' '}
                  row(s) for this centre.
                </>
              )
            }
          >
            <button type="button" onClick={onClose} className={closeButton}>
              Close
            </button>
          </SuccessPanel>
        )}
      </div>
    </div>
  );
};

export default SyncRunModal;
