import React from 'react';
import { cn } from '@/utils/cn';

interface PlateBadgeProps {
  plate: string;
  plateColor?: string | null;
  className?: string;
}

/** Background/text styling for the plate pill, keyed by the ANPR plate colour. */
const PLATE_COLOR_CONFIG: Record<string, string> = {
  yellow: 'bg-amber-300 text-neutral-900',
  red: 'bg-red-600 text-white',
  white: 'bg-white text-neutral-900 border border-neutral-300',
  green: 'bg-emerald-600 text-white',
  blue: 'bg-blue-600 text-white',
  black: 'bg-neutral-900 text-white',
};

const FALLBACK = 'bg-neutral-900 text-white';

export const PlateBadge: React.FC<PlateBadgeProps> = ({ plate, plateColor, className }) => {
  const key = (plateColor ?? '').trim().toLowerCase();
  const style = PLATE_COLOR_CONFIG[key] ?? FALLBACK;

  return (
    <span
      className={cn(
        'inline-flex items-center justify-center rounded-md px-3 py-1 text-[13px] font-bold tracking-wide shadow-sm',
        style,
        className,
      )}
    >
      {plate}
    </span>
  );
};
