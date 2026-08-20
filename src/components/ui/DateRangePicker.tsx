'use client';

import * as React from 'react';
import { format, parse } from 'date-fns';
import { CalendarIcon, X } from 'lucide-react';
import { DayPicker, type DateRange } from 'react-day-picker';
import { cn } from '@/utils/cn';

export interface DateRangePickerProps {
  /** Start of the range, `yyyy-MM-dd`. */
  from: string;
  /** End of the range, `yyyy-MM-dd`. */
  to: string;
  onChange: (from: string, to: string) => void;
  /** Shown as a Clear affordance when the range differs from this. */
  defaultFrom?: string;
  defaultTo?: string;
  /**
   * Button text when no range is selected. Lets a caller whose backend has its
   * own default say what the unfiltered view actually shows ("Today") rather
   * than implying nothing is loaded.
   */
  placeholder?: string;
  /** Upper bound on the span, in days. Beyond it the end date snaps back. */
  maxDays?: number;
  numberOfMonths?: number;
  className?: string;
  disabled?: boolean;
}

const ISO = 'yyyy-MM-dd';

/** Parses `yyyy-MM-dd` as a LOCAL date — `new Date(str)` would treat it as UTC
 *  and shift the day backwards for anyone east of Greenwich, Oman included. */
function fromIso(value: string): Date | undefined {
  if (!value) return undefined;
  const parsed = parse(value, ISO, new Date());
  return Number.isNaN(parsed.getTime()) ? undefined : parsed;
}

function toIso(date: Date | undefined): string {
  return date ? format(date, ISO) : '';
}

function daysApart(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / 86_400_000) + 1;
}

/**
 * Range picker: one button showing the selected span, opening a two-month
 * calendar.
 *
 * Values cross the boundary as `yyyy-MM-dd` strings rather than Date objects,
 * because that is what the appointment API takes and what the URL/query keys
 * hold — converting once here avoids timezone drift leaking into callers.
 */
export function DateRangePicker({
  from,
  to,
  onChange,
  defaultFrom,
  defaultTo,
  placeholder = 'Pick a date',
  maxDays,
  numberOfMonths = 2,
  className,
  disabled = false,
}: DateRangePickerProps) {
  const [open, setOpen] = React.useState(false);
  const containerRef = React.useRef<HTMLDivElement | null>(null);

  const selected: DateRange | undefined = React.useMemo(() => {
    const start = fromIso(from);
    if (!start) return undefined;
    return { from: start, to: fromIso(to) };
  }, [from, to]);

  React.useEffect(() => {
    if (!open) return;
    const onOutside = (e: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    };
    const onEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onOutside);
    document.addEventListener('keydown', onEscape);
    return () => {
      document.removeEventListener('mousedown', onOutside);
      document.removeEventListener('keydown', onEscape);
    };
  }, [open]);

  const handleSelect = (range: DateRange | undefined) => {
    if (!range?.from) return;

    let end = range.to ?? range.from;

    // Clamp rather than reject: the user sees the end snap back, which reads as
    // a limit, whereas silently ignoring the click reads as a broken calendar.
    if (maxDays && daysApart(range.from, end) > maxDays) {
      end = new Date(range.from);
      end.setDate(end.getDate() + maxDays - 1);
    }

    onChange(toIso(range.from), toIso(end));

    // Close once a full range is picked; a lone start date keeps it open so the
    // second click lands without reopening.
    if (range.to) setOpen(false);
  };

  const label = React.useMemo(() => {
    const start = fromIso(from);
    const end = fromIso(to);
    if (!start) return placeholder;
    if (!end || toIso(start) === toIso(end)) return format(start, 'LLL dd, y');
    return `${format(start, 'LLL dd')} – ${format(end, 'LLL dd, y')}`;
  }, [from, to, placeholder]);

  const isDefault =
    defaultFrom !== undefined &&
    defaultTo !== undefined &&
    from === defaultFrom &&
    to === defaultTo;

  return (
    <div ref={containerRef} className={cn('relative', className)}>
      <div className="flex items-center">
        <button
          type="button"
          disabled={disabled}
          onClick={() => setOpen((v) => !v)}
          className={cn(
            'flex h-9 items-center gap-2 rounded-lg border border-[#d0d5dd] bg-white px-3 text-[13px] font-medium text-[#1f2937] shadow-sm transition-colors',
            'hover:bg-neutral-50 focus:border-neutral-400 focus:outline-none',
            'disabled:cursor-not-allowed disabled:opacity-50',
            open && 'border-neutral-400',
          )}
        >
          <CalendarIcon size={14} className="text-[#667085]" />
          <span className="whitespace-nowrap">{label}</span>
        </button>

        {defaultFrom !== undefined && !isDefault && (
          <button
            type="button"
            aria-label="Reset date range"
            onClick={() => onChange(defaultFrom, defaultTo ?? defaultFrom)}
            className="ml-1 flex h-9 w-8 items-center justify-center rounded-lg border border-[#d0d5dd] bg-white text-[#667085] shadow-sm transition-colors hover:bg-neutral-50 hover:text-[#1f2937]"
          >
            <X size={14} />
          </button>
        )}
      </div>

      {open && (
        <div className="absolute right-0 z-50 mt-2 rounded-xl border border-neutral-200 bg-white p-3 shadow-lg">
          {/* One type size (13px) across caption, weekdays and days, matching
              the shadcn reference — only weight and colour vary. */}
          <DayPicker
            mode="range"
            numberOfMonths={numberOfMonths}
            defaultMonth={fromIso(from)}
            selected={selected}
            onSelect={handleSelect}
            // Outside days are hidden: with two months side by side the same
            // date would otherwise appear twice, and a range spanning the
            // boundary reads as two disjoint bands.
            showOutsideDays={false}
            formatters={{
              // Two letters ("Su", "Mo") rather than the default three, so the
              // header sits at the same width as a day cell.
              formatWeekdayName: (weekday) => format(weekday, 'EEEEEE'),
            }}
            classNames={{
              months: 'flex flex-col sm:flex-row gap-5',
              month: 'space-y-2',
              month_caption:
                'flex justify-center pt-0.5 relative items-center mb-1.5',
              caption_label: 'text-[13px] font-medium text-[#1f2937]',
              nav: 'flex items-center',
              button_previous:
                'absolute left-0 top-0 h-6 w-6 rounded-md text-[#667085] hover:bg-neutral-100 hover:text-[#1f2937] flex items-center justify-center transition-colors [&>svg]:h-3.5 [&>svg]:w-3.5',
              button_next:
                'absolute right-0 top-0 h-6 w-6 rounded-md text-[#667085] hover:bg-neutral-100 hover:text-[#1f2937] flex items-center justify-center transition-colors [&>svg]:h-3.5 [&>svg]:w-3.5',
              month_grid: 'w-full border-collapse',
              weekdays: 'flex',
              weekday: 'text-[#98a2b3] w-7 font-normal text-[13px]',
              week: 'flex w-full mt-0.5',
              day: 'h-7 w-7 text-center text-[13px] p-0 relative',
              day_button:
                'h-7 w-7 rounded-md font-normal text-[#1f2937] hover:bg-neutral-100 transition-colors',
              // v10 applies `selected` to EVERY day in a range, including the
              // middle ones — so it must not carry the dark fill, or the whole
              // span renders black and unreadable. The fill lives on
              // range_start / range_end only.
              selected: '',
              range_start:
                'rounded-l-md bg-neutral-900 [&>button]:bg-neutral-900 [&>button]:text-white [&>button]:hover:bg-neutral-900',
              range_end:
                'rounded-r-md bg-neutral-900 [&>button]:bg-neutral-900 [&>button]:text-white [&>button]:hover:bg-neutral-900',
              range_middle:
                'bg-neutral-100 [&>button]:bg-transparent [&>button]:text-[#1f2937] [&>button]:hover:bg-neutral-200',
              today: 'font-medium text-neutral-900',
              // Trailing/leading days belong to the neighbouring month and are
              // already shown there — highlighting them too makes one range
              // look like two.
              outside:
                'text-[#d0d5dd] [&>button]:text-[#d0d5dd] bg-transparent',
              disabled: 'text-[#d0d5dd] opacity-50',
            }}
          />
          {maxDays && (
            <p className="mt-1.5 px-0.5 text-[11px] text-[#98a2b3]">
              Up to {maxDays} days per range.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
