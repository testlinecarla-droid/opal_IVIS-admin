import React from 'react';
import { cn } from '@/utils/cn';

type StatusVariant = 'Active' | 'Inactive' | 'Suspended' | string;

interface StatusBadgeProps {
  status: StatusVariant;
  className?: string;
}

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
  Inactive: {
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

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, className }) => {
  const config = STATUS_CONFIG[status] ?? FALLBACK_CONFIG;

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
      <span className={cn('text-[13.5px] font-medium', config.text)}>{status}</span>
    </div>
  );
};
