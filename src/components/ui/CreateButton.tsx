import React from 'react';
import { cn } from '@/utils/cn';

interface CreateButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Button label, e.g. "New User", "Add Charge". */
  label: string;
  /** Show the leading "+" icon (default true). */
  showIcon?: boolean;
}

/**
 * Global primary "create / new / add" action button. Black, lightly-curved
 * (rounded-xl) pill with a leading "+", right-aligned in DataTable toolbars.
 * Use this everywhere instead of bespoke create buttons so the design stays
 * consistent across every datatable and page.
 */
export const CreateButton: React.FC<CreateButtonProps> = ({
  label,
  showIcon = true,
  className,
  type = 'button',
  ...props
}) => (
  <button
    type={type}
    {...props}
    className={cn(
      'inline-flex items-center justify-center gap-1.5 px-5 py-2.5 bg-[#1a1a1a] hover:bg-black text-white font-semibold text-[13.5px] rounded-xl transition-all cursor-pointer shadow-sm shrink-0 whitespace-nowrap disabled:opacity-60 disabled:cursor-not-allowed',
      className,
    )}
  >
    {showIcon && (
      <svg className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2.5" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5H4.5" />
      </svg>
    )}
    <span>{label}</span>
  </button>
);
