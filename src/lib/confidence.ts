/** Tailwind text-colour class for an ANPR confidence value (0-100). */
export function getConfidenceColorClass(value?: number | null): string {
  if (value == null || Number.isNaN(value)) return 'text-neutral-400';
  if (value >= 90) return 'text-emerald-600';
  if (value >= 75) return 'text-amber-500';
  return 'text-rose-500';
}

/** Format a confidence value as a percentage string, e.g. 96 → "96%". */
export function formatConfidence(value?: number | null): string {
  if (value == null || Number.isNaN(value)) return '—';
  return `${value}%`;
}
