'use client';

import { useEffect } from 'react';

/**
 * Re-runs a fetch when the operator comes back to the tab.
 *
 * React Query hooks get this from the client defaults. The list hooks that
 * fetch by hand in a useEffect do not, so they would refresh on navigation
 * (their effect re-runs on mount) but go stale the moment the operator
 * switched to another window and came back — which is exactly when a queue has
 * moved on without them.
 *
 * Listens to both `focus` and `visibilitychange`: alt-tabbing between windows
 * fires focus, while switching browser tabs in the same window only reliably
 * fires visibilitychange.
 */
export function useRefetchOnFocus(refetch: () => void | Promise<unknown>): void {
  useEffect(() => {
    const run = () => {
      if (document.visibilityState === 'hidden') return;
      void refetch();
    };

    window.addEventListener('focus', run);
    document.addEventListener('visibilitychange', run);
    return () => {
      window.removeEventListener('focus', run);
      document.removeEventListener('visibilitychange', run);
    };
  }, [refetch]);
}

/**
 * Re-runs a fetch on an interval while the page is actually being looked at.
 *
 * The queue changes without the operator touching anything: the FTP watcher
 * creates a capture, orchestration fetches ROP, and the row flips to "Ready to
 * Convert" — all in the background, seconds after the car arrives. Mount and
 * focus refreshes do not cover an operator who is already sitting on the page
 * waiting for exactly that, which is why they were refreshing the window by
 * hand.
 *
 * Paused while the tab is hidden so a forgotten tab is not polling all day,
 * and fires once immediately on becoming visible again to close the gap.
 */
export function usePollWhileVisible(
  refetch: () => void | Promise<unknown>,
  intervalMs: number,
): void {
  useEffect(() => {
    let timer: ReturnType<typeof setInterval> | undefined;

    const stop = () => {
      if (timer) clearInterval(timer);
      timer = undefined;
    };

    const start = () => {
      stop();
      timer = setInterval(() => void refetch(), intervalMs);
    };

    const sync = () => {
      if (document.visibilityState === 'hidden') stop();
      else start();
    };

    sync();
    document.addEventListener('visibilitychange', sync);
    return () => {
      stop();
      document.removeEventListener('visibilitychange', sync);
    };
  }, [refetch, intervalMs]);
}
