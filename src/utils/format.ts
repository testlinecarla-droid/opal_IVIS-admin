/** Avatar initials: first + last word (e.g. "Gowtham K" → GK), or first + last char of one word (e.g. "Gowtham" → GM). */
export function getDisplayInitials(name: string): string {
  const trimmed = name.trim();
  if (!trimmed) return '?';
  const parts = trimmed.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
  }
  const single = parts[0];
  if (single.length === 1) return single.toUpperCase();
  return `${single[0]}${single[single.length - 1]}`.toUpperCase();
}

/** Trim and remove all whitespace; preserve other characters (e.g. IV-01). */
export function normalizeUserCode(userCode: string): string {
  return userCode.trim().replace(/\s+/g, '');
}

/** Role label for UI (e.g. "ORGANIZATION_ADMIN" → "Organization Admin"). */
export function formatRoleName(name: string): string {
  if (!name) return '';
  return name
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

/**
 * App-wide display timezone. All dates are shown in Oman time (UTC+4, no DST)
 * regardless of the viewer's machine timezone.
 */
export const APP_TIME_ZONE = 'Asia/Muscat';
const OMAN_UTC_OFFSET = '+04:00';
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Calendar/clock parts of an instant, expressed in Oman time. */
function omanParts(d: Date): Record<'year' | 'month' | 'day' | 'hour' | 'minute' | 'second', string> {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: APP_TIME_ZONE,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(d);
  const m = {} as Record<string, string>;
  for (const p of parts) m[p.type] = p.value;
  return m as Record<'year' | 'month' | 'day' | 'hour' | 'minute' | 'second', string>;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const m = omanParts(d);
  return `${m.year}-${m.month}-${m.day} ${m.hour}:${m.minute}`;
}

export function formatDateShort(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const m = omanParts(d);
  return `${m.day} ${MONTHS_SHORT[Number(m.month) - 1]} ${m.year} ${m.hour}:${m.minute}`;
}

export function formatTime12h(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const m = omanParts(d);
  const h24 = Number(m.hour);
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const hours = h24 % 12 || 12;
  return `${hours}:${m.minute} ${ampm}`;
}

/** Date-only (YYYY-MM-DD) in Oman time. */
export function formatDateOnly(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return String(iso);
  const m = omanParts(d);
  return `${m.year}-${m.month}-${m.day}`;
}

/** Now, as a `datetime-local` value (YYYY-MM-DDTHH:mm) in Oman wall-clock. */
export function nowOmanInput(): string {
  const m = omanParts(new Date());
  return `${m.year}-${m.month}-${m.day}T${m.hour}:${m.minute}`;
}

/** Convert an ISO instant to a `datetime-local` value (YYYY-MM-DDTHH:mm) in Oman wall-clock. */
export function isoToOmanInput(iso: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const m = omanParts(d);
  return `${m.year}-${m.month}-${m.day}T${m.hour}:${m.minute}`;
}

/** Interpret a `datetime-local` value (YYYY-MM-DDTHH:mm) as Oman wall-clock → UTC ISO string. */
export function omanInputToISO(local: string): string {
  if (!local) return new Date().toISOString();
  const withSeconds = local.length === 16 ? `${local}:00` : local;
  return new Date(`${withSeconds}${OMAN_UTC_OFFSET}`).toISOString();
}

/** Build a UTC ISO instant from Oman wall-clock parts (e.g. a calendar day picker). */
export function omanDateToISO(year: number, monthIndex: number, day: number, hour = 0, minute = 0): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  const local = `${year}-${pad(monthIndex + 1)}-${pad(day)}T${pad(hour)}:${pad(minute)}:00`;
  return new Date(`${local}${OMAN_UTC_OFFSET}`).toISOString();
}
