import React from 'react';
import { cn } from '@/utils/cn';

type StatusVariant = 'Active' | 'Inactive' | 'Suspended' | string;

interface StatusBadgeProps {
  status: StatusVariant;
  className?: string;
  /** Colour the label text to match the status (instead of neutral). */
  coloredText?: boolean;
}

// Maps a dot colour to its stronger text colour for the `coloredText` variant.
const DOT_TO_TEXT: Record<string, string> = {
  'bg-emerald-500': 'text-emerald-600',
  'bg-rose-500': 'text-rose-600',
  'bg-amber-500': 'text-amber-600',
  'bg-sky-500': 'text-sky-600',
  'bg-neutral-500': 'text-neutral-600',
};

const STATUS_CONFIG: Record<string, { ping: string; dot: string; text: string }> = {
  Active: {
    ping: 'bg-emerald-400',
    dot: 'bg-emerald-500',
    text: 'text-neutral-700',
  },
  Paid: {
    ping: 'bg-emerald-400',
    dot: 'bg-emerald-500',
    text: 'text-neutral-700',
  },
  Processed: {
    ping: 'bg-emerald-400',
    dot: 'bg-emerald-500',
    text: 'text-neutral-700',
  },
  Success: {
    ping: 'bg-emerald-400',
    dot: 'bg-emerald-500',
    text: 'text-neutral-700',
  },
  Validated: {
    ping: 'bg-emerald-400',
    dot: 'bg-emerald-500',
    text: 'text-neutral-700',
  },
  Fetched: {
    ping: 'bg-emerald-400',
    dot: 'bg-emerald-500',
    text: 'text-neutral-700',
  },
  'Not Fetched': {
    ping: 'bg-amber-400',
    dot: 'bg-amber-500',
    text: 'text-neutral-700',
  },
  Rejected: {
    ping: 'bg-rose-400',
    dot: 'bg-rose-500',
    text: 'text-neutral-700',
  },
  Inactive: {
    ping: 'bg-rose-400',
    dot: 'bg-rose-500',
    text: 'text-neutral-700',
  },
  // Device reachability, distinct from a record's Active/Inactive flag: a
  // camera can be Active in the master and still unreachable on the network.
  Online: {
    ping: 'bg-emerald-400',
    dot: 'bg-emerald-500',
    text: 'text-neutral-700',
  },
  Offline: {
    ping: 'bg-rose-400',
    dot: 'bg-rose-500',
    text: 'text-neutral-700',
  },
  Cancelled: {
    ping: 'bg-rose-400',
    dot: 'bg-rose-500',
    text: 'text-neutral-700',
  },
  Failed: {
    ping: 'bg-rose-400',
    dot: 'bg-rose-500',
    text: 'text-neutral-700',
  },
  Suspended: {
    ping: 'bg-amber-400',
    dot: 'bg-amber-500',
    text: 'text-neutral-700',
  },
  Pending: {
    ping: 'bg-amber-400',
    dot: 'bg-amber-500',
    text: 'text-neutral-700',
  },
  Queued: {
    ping: 'bg-amber-400',
    dot: 'bg-amber-500',
    text: 'text-neutral-700',
  },
  Scheduled: {
    ping: 'bg-sky-400',
    dot: 'bg-sky-500',
    text: 'text-neutral-700',
  },
  // The provider stopped returning a booking we hold — a cancellation on their
  // side. Rose like Cancelled, because that is what it is to an operator; the
  // separate word matters only because the withdrawal is inferred from the
  // booking's absence rather than stated by the provider.
  Withdrawn: {
    ping: 'bg-rose-400',
    dot: 'bg-rose-500',
    text: 'text-neutral-700',
  },
  // Provider booking lifecycle (Online Appointments): a confirmed booking is
  // paid and good to go, so it reads green like the other settled states.
  Confirmed: {
    ping: 'bg-emerald-400',
    dot: 'bg-emerald-500',
    text: 'text-neutral-700',
  },
  // The customer has arrived but no lane is assigned yet — in flight, matching
  // In Progress rather than a finished state.
  'Checked In': {
    ping: 'bg-sky-400',
    dot: 'bg-sky-500',
    text: 'text-neutral-700',
  },
  Converted: {
    ping: 'bg-emerald-400',
    dot: 'bg-emerald-500',
    text: 'text-neutral-700',
  },
  'In Progress': {
    ping: 'bg-sky-400',
    dot: 'bg-sky-500',
    text: 'text-neutral-700',
  },
  Completed: {
    ping: 'bg-emerald-400',
    dot: 'bg-emerald-500',
    text: 'text-neutral-700',
  },
  Submitted: {
    ping: 'bg-emerald-400',
    dot: 'bg-emerald-500',
    text: 'text-neutral-700',
  },
  Closed: {
    ping: 'bg-neutral-400',
    dot: 'bg-neutral-500',
    text: 'text-neutral-700',
  },
  'Redo Test': {
    ping: 'bg-rose-400',
    dot: 'bg-rose-500',
    text: 'text-neutral-700',
  },
  Passed: {
    ping: 'bg-emerald-400',
    dot: 'bg-emerald-500',
    text: 'text-neutral-700',
  },
  Redo: {
    ping: 'bg-rose-400',
    dot: 'bg-rose-500',
    text: 'text-neutral-700',
  },
  Processing: {
    ping: 'bg-amber-400',
    dot: 'bg-amber-500',
    text: 'text-neutral-700',
  },
  FOC: {
    ping: 'bg-sky-400',
    dot: 'bg-sky-500',
    text: 'text-neutral-700',
  },
};

const FALLBACK_CONFIG = {
  ping: 'bg-neutral-400',
  dot: 'bg-neutral-500',
  text: 'text-neutral-700',
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className, coloredText }) => {
  const config = STATUS_CONFIG[status] ?? FALLBACK_CONFIG;
  const textColor = coloredText ? (DOT_TO_TEXT[config.dot] ?? config.text) : config.text;

  return (
    <div className={cn('flex items-center gap-2', className)}>
      <div className="relative flex h-2 w-2 items-center justify-center">
        <span
          className={cn(
            'animate-ping absolute inline-flex h-full w-full rounded-full opacity-75',
            config.ping
          )}
        />
        <span
          className={cn('relative inline-flex rounded-full h-2 w-2', config.dot)}
        />
      </div>
      <span className={cn('text-[13.5px] font-semibold', textColor)}>{status}</span>
    </div>
  );
};
