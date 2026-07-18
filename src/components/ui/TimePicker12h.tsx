'use client';

import React, { useMemo } from 'react';
import { CustomSelect } from '@/components/ui/CustomSelect';

export interface TimePicker12hProps {
  /** 24-hour "HH:mm" string, e.g. "18:30". Empty string = unset. */
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

const HOUR_OPTIONS = Array.from({ length: 12 }, (_, i) => {
  const hour = i + 1;
  return { label: String(hour).padStart(2, '0'), value: String(hour) };
});

const MINUTE_OPTIONS = Array.from({ length: 60 }, (_, i) => ({
  label: String(i).padStart(2, '0'),
  value: String(i),
}));

const PERIOD_OPTIONS = [
  { label: 'AM', value: 'AM' },
  { label: 'PM', value: 'PM' },
];

function parse24h(value: string): { hour12: string; minute: string; period: 'AM' | 'PM' } {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value);
  if (!match) return { hour12: '', minute: '', period: 'AM' };
  const hour24 = Number(match[1]);
  const minute = match[2];
  const period: 'AM' | 'PM' = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = ((hour24 + 11) % 12) + 1;
  return { hour12: String(hour12), minute, period };
}

function to24h(hour12: string, minute: string, period: 'AM' | 'PM'): string {
  if (!hour12 || !minute) return '';
  let hour24 = Number(hour12) % 12;
  if (period === 'PM') hour24 += 12;
  return `${String(hour24).padStart(2, '0')}:${minute.padStart(2, '0')}`;
}

/**
 * Three-dropdown 12-hour time picker (hour / minute / AM-PM) that still
 * stores and emits a plain 24-hour "HH:mm" string, so callers and the
 * backend contract never see AM/PM — only the display is 12-hour.
 */
export function TimePicker12h({ value, onChange, disabled }: TimePicker12hProps) {
  const { hour12, minute, period } = useMemo(() => parse24h(value), [value]);

  const setPart = (next: Partial<{ hour12: string; minute: string; period: 'AM' | 'PM' }>) => {
    const merged = {
      hour12: next.hour12 ?? hour12 ?? '12',
      minute: next.minute ?? minute ?? '00',
      period: next.period ?? period,
    };
    onChange(to24h(merged.hour12, merged.minute, merged.period));
  };

  return (
    <div className="flex items-center gap-2">
      <div className="w-20">
        <CustomSelect
          label="HH"
          value={hour12}
          onChange={(v) => setPart({ hour12: v })}
          options={HOUR_OPTIONS}
          disabled={disabled}
        />
      </div>
      <span className="text-slate-400 font-semibold">:</span>
      <div className="w-20">
        <CustomSelect
          label="MM"
          value={minute}
          onChange={(v) => setPart({ minute: v })}
          options={MINUTE_OPTIONS}
          disabled={disabled}
        />
      </div>
      <div className="w-24">
        <CustomSelect
          label="AM/PM"
          value={period}
          onChange={(v) => setPart({ period: v as 'AM' | 'PM' })}
          options={PERIOD_OPTIONS}
          disabled={disabled}
        />
      </div>
    </div>
  );
}
