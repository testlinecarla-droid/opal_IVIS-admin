'use client';

import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { cn } from '@/utils/cn';
import { formatDateTime, formatEnumLabel } from '@/utils/format';
import type { ApiProviderEvent } from '../types';

type Tab = 'sent' | 'push' | 'status';

const TABS: { key: Tab; label: string; hint: string }[] = [
  { key: 'sent', label: 'Request sent', hint: 'The envelope payload IVIS pushed' },
  { key: 'push', label: 'Push response', hint: 'What they answered POST /events with' },
  {
    key: 'status',
    label: 'Status response',
    hint: 'What their worker did with it',
  },
];

/**
 * Pretty-prints a stored body. These arrive as parsed JSON, never as a string,
 * so there is nothing to parse — only to format.
 */
function asJson(value: Record<string, unknown> | null): string | null {
  if (!value) return null;
  return JSON.stringify(value, null, 2);
}

const JsonBlock = React.forwardRef<
  HTMLPreElement,
  { value: string | null; empty: string }
>(function JsonBlock({ value, empty }, ref) {
  if (!value) {
    // An absent body is a real state — a timeout that produced no response, or
    // a row pushed before these were recorded — so it is spelled out rather
    // than rendered as an empty box the operator would read as a bug.
    return (
      <p className="rounded-lg border border-dashed border-gray-200 bg-gray-50 px-4 py-6 text-center text-sm text-gray-500">
        {empty}
      </p>
    );
  }

  return (
    <pre
      ref={ref}
      className="max-h-[42vh] overflow-auto rounded-lg border border-gray-200 bg-slate-900 p-4 text-xs leading-relaxed text-slate-100"
    >
      <code>{value}</code>
    </pre>
  );
});

function Meta({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xs font-medium text-gray-500">{label}</span>
      <span className="text-sm text-gray-900">{value}</span>
    </div>
  );
}

/**
 * The raw exchange for a booking's pushed events, one at a time.
 *
 * Paged rather than listed: a booking raises three or four events and each
 * carries two full JSON bodies, which as a list is far more than fits on a
 * screen. Stepping through them keeps one event's whole story visible at once.
 *
 * Three panes per event, because they answer three different questions and an
 * operator chasing a rejection needs to know which side each answer came from:
 * what we sent, what they said on receipt, and what their worker concluded. A
 * 202 push response next to a FAILED status response is the normal shape of a
 * rejected result, not a contradiction.
 *
 * Rendered through a portal onto document.body. The drawer that opens this is
 * a positioned, stacking-context-creating element, so a modal nested inside it
 * is trapped in the drawer's column and cannot centre on the page — which is
 * exactly how it looked before.
 */
export const ProviderEventModal: React.FC<{
  events: ApiProviderEvent[];
  /** Index of the event to show; null closes the modal. */
  index: number | null;
  onIndexChange: (index: number) => void;
  onClose: () => void;
}> = ({ events, index, onIndexChange, onClose }) => {
  const [tab, setTab] = useState<Tab>('sent');
  // Portals need a DOM that only exists after mount; rendering one during SSR
  // throws rather than degrading.
  const [mounted, setMounted] = useState(false);
  const jsonRef = React.useRef<HTMLPreElement>(null);
  const bodyRef = React.useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);

  // Each event is its own exchange, so paging to one should start at its
  // request rather than inheriting whichever pane was open on the last.
  useEffect(() => setTab('sent'), [index]);

  /**
   * Scroll both the JSON pane and the modal body back to the top whenever the
   * event or the tab changes.
   *
   * Without this the panes keep the previous event's scroll offset. Two
   * payloads of similar shape then look identical at the same offset — the
   * scrollbar does not move and Next reads as having done nothing, even though
   * the content underneath has changed.
   */
  useEffect(() => {
    if (jsonRef.current) jsonRef.current.scrollTop = 0;
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
  }, [index, tab]);

  const isOpen = index !== null && index >= 0 && index < events.length;

  useEffect(() => {
    if (!isOpen) return;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        // Captured and stopped before it reaches the drawer, which also closes
        // on Escape — otherwise one press would dismiss the modal AND the
        // booking drawer behind it.
        e.stopPropagation();
        e.preventDefault();
        onClose();
        return;
      }
      if (e.key === 'ArrowRight' && index! < events.length - 1) {
        onIndexChange(index! + 1);
      }
      if (e.key === 'ArrowLeft' && index! > 0) onIndexChange(index! - 1);
    };

    // Capture phase: the drawer's own Escape handler sits on document, so a
    // bubble-phase listener here would run after it had already closed.
    document.addEventListener('keydown', onKey, true);
    // The page behind must not scroll while a full-screen modal is up.
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.body.style.overflow = previousOverflow;
    };
  }, [isOpen, index, events.length, onClose, onIndexChange]);

  if (!mounted || !isOpen) return null;

  const event = events[index];
  const hasPrev = index > 0;
  const hasNext = index < events.length - 1;

  const bodies: Record<Tab, { value: string | null; empty: string }> = {
    sent: {
      value: asJson(event.payload),
      empty: 'No payload recorded for this event.',
    },
    push: {
      value: asJson(event.last_push_response),
      empty:
        'No response body was received — the request timed out or failed before the provider answered.',
    },
    status: {
      value: asJson(event.last_status_response),
      empty:
        'Not probed yet. The confirm sweep asks the provider what it did with an event a couple of minutes after delivery.',
    },
  };

  return createPortal(
    <div
      // Marks this subtree as "inside the drawer" for the drawer's
      // outside-interaction check. Without it Radix treats every click here as
      // a click outside — the drawer closes, this unmounts with it, and Next
      // appears to dismiss everything. See PORTALED_INSIDE_SELECTOR in drawer.tsx.
      data-portal-modal=""
      className="fixed inset-0 z-9999 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
    >
      <div
        className="relative flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-2xl"
        // The backdrop closes on click; without this every click inside the
        // panel would bubble up to it and dismiss the modal mid-read.
        onClick={(e) => e.stopPropagation()}
      >
        <header className="flex items-start justify-between gap-4 border-b border-gray-100 px-6 py-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h2 className="text-sm font-semibold text-gray-900">
                {formatEnumLabel(event.event_type)}
              </h2>
              <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-600">
                {index + 1} of {events.length}
              </span>
            </div>
            <p className="font-mono text-xs text-gray-500">
              {event.transaction_id}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rounded-lg p-1 text-gray-400 transition hover:bg-gray-100 hover:text-gray-600"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" aria-hidden>
              <path
                d="M18 6L6 18M6 6l12 12"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>
          </button>
        </header>

        <div className="grid grid-cols-2 gap-x-6 gap-y-3 border-b border-gray-100 px-6 py-4 sm:grid-cols-4">
          <Meta label="Delivery" value={event.delivery_status} />
          <Meta
            label="Provider outcome"
            value={
              event.event_status
                ? formatEnumLabel(event.event_status)
                : 'Not probed'
            }
          />
          <Meta label="Attempts" value={String(event.attempt_count)} />
          <Meta label="Queued" value={formatDateTime(event.created_at)} />
        </div>

        {event.last_error ? (
          <div className="border-b border-rose-100 bg-rose-50 px-6 py-3">
            <p className="text-xs font-medium text-rose-900">Last error</p>
            <p className="mt-1 text-sm text-rose-800">{event.last_error}</p>
          </div>
        ) : null}

        <nav className="flex gap-1 border-b border-gray-100 px-4 pt-3">
          {TABS.map((t) => (
            <button
              key={t.key}
              type="button"
              title={t.hint}
              onClick={() => setTab(t.key)}
              className={cn(
                'rounded-t-lg px-3 py-2 text-xs font-medium transition',
                tab === t.key
                  ? 'border-b-2 border-gray-900 text-gray-900'
                  : 'text-gray-500 hover:text-gray-700',
              )}
            >
              {t.label}
            </button>
          ))}
        </nav>

        <div ref={bodyRef} className="flex-1 overflow-auto p-6">
          <JsonBlock
            ref={jsonRef}
            // Remount the pane per event and tab so the browser cannot restore
            // a scroll offset onto what is a different document entirely.
            key={`${event.transaction_id}-${tab}`}
            value={bodies[tab].value}
            empty={bodies[tab].empty}
          />
        </div>

        <footer className="flex items-center justify-between gap-3 border-t border-gray-100 px-6 py-3">
          <span className="text-xs text-gray-500">
            {formatDateTime(event.created_at)}
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => onIndexChange(index - 1)}
              disabled={!hasPrev}
              className="rounded-lg border border-gray-200 px-4 py-1.5 text-sm font-medium text-gray-700 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Previous
            </button>
            <button
              type="button"
              onClick={() => onIndexChange(index + 1)}
              disabled={!hasNext}
              className="rounded-lg bg-[#111827] px-4 py-1.5 text-sm font-semibold text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </footer>
      </div>
    </div>,
    document.body,
  );
};
