import React from 'react';
import { ArrowLeft, ScrollText } from 'lucide-react';
import { cn } from '@/utils/cn';

interface LogButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Shown when the log view is open (back to the main table). */
  active?: boolean;
  activeLabel?: string;
  label?: string;
}

/**
 * Toolbar toggle for switching a list DataTable to entity audit logs.
 * Log = primary black; Back = clear secondary with arrow.
 */
export const LogButton: React.FC<LogButtonProps> = ({
  active = false,
  label = 'Log',
  activeLabel = 'Back',
  className,
  type = 'button',
  ...props
}) => (
  <button
    type={type}
    {...props}
    className={cn(
      'inline-flex items-center justify-center gap-2 px-5 py-2.5 font-semibold text-[13.5px] rounded-lg transition-all cursor-pointer shadow-sm shrink-0 whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed',
      active
        ? 'bg-white border border-[#d0d5dd] text-[#344054] hover:bg-neutral-50 hover:border-neutral-400'
        : 'bg-[#1a1a1a] border border-[#1a1a1a] text-white hover:bg-black',
      className,
    )}
  >
    {active ? (
      <ArrowLeft className="w-4 h-4" strokeWidth={2.4} />
    ) : (
      <ScrollText className="w-4 h-4" strokeWidth={2.2} />
    )}
    <span>{active ? activeLabel : label}</span>
  </button>
);
