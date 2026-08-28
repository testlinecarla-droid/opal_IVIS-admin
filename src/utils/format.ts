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

/**
 * Turns a machine value into a human label: `ONLINE_CARD` -> `Online Card`,
 * `super_admin` -> `Super Admin`, `IN_PROGRESS` -> `In Progress`.
 *
 * External systems and database enums use SCREAMING_SNAKE or snake_case; the UI
 * never shows those directly. Use this wherever such a value reaches the screen
 * so the same value reads identically on every page.
 */
export function formatEnumLabel(value?: string | null): string {
  if (!value) return '';
  return value
    .replace(/_/g, ' ')
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

/** @deprecated Use {@link formatEnumLabel} - kept so existing callers compile. */
export const formatRoleName = formatEnumLabel;

/**
 * Vehicle type for display: `private` -> `Private`, `suv` -> `Suv`.
 *
 * Stored lower-case because that is what the masters, ANPR reads and the ROP
 * feed all write, but title-cased for display everywhere so the same vehicle
 * reads identically on every screen. Display-only: never pass the result back
 * into a payload.
 */
export function formatVehicleType(value?: string | null): string {
  if (!value) return '';
  return value
    .trim()
    .replace(/_/g, ' ')
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

/**
 * App-wide display timezone: Oman Gulf Standard Time (GST = UTC+4, no DST).
 * Backend stores UTC; the UI always renders Asia/Muscat regardless of the viewer's machine.
 */
export const APP_TIME_ZONE = 'Asia/Muscat';

/**
 * Whether two instants fall on the same Oman calendar day. Mirrors
 * isSameOmanDay() on the backend — business rules here are written in Oman
 * wall-clock terms, so "today" must never mean the viewer's machine day.
 */
export function isSameOmanDay(
  a: string | Date | null | undefined,
  b: string | Date = new Date(),
): boolean {
  if (!a) return false;
  const fmt = (d: Date) =>
    new Intl.DateTimeFormat('en-CA', {
      timeZone: APP_TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(d);
  const left = a instanceof Date ? a : new Date(a);
  const right = b instanceof Date ? b : new Date(b);
  if (Number.isNaN(left.getTime()) || Number.isNaN(right.getTime())) return false;
  return fmt(left) === fmt(right);
}
const OMAN_UTC_OFFSET = '+04:00';
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Parse API timestamps as UTC instants. Strings without Z/offset are treated as UTC
 * (matches Postgres TIMESTAMP + TimeZone=UTC), avoiding host-local misreads.
 */
function parseUtcInstant(iso: string): Date {
  const raw = iso.trim();
  if (!raw) return new Date(NaN);
  if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(raw)) {
    return new Date(raw);
  }
  const normalized = raw.includes('T') ? raw : raw.replace(' ', 'T');
  return new Date(`${normalized}Z`);
}

/** Calendar/clock parts of an instant, expressed in Oman GST. */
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

function formatOmanClock12h(m: Record<'hour' | 'minute', string>): string {
  const h24 = Number(m.hour);
  const ampm = h24 >= 12 ? 'PM' : 'AM';
  const hours = h24 % 12 || 12;
  return `${hours}:${m.minute} ${ampm}`;
}

export function formatDateTime(iso: string): string {
  const d = parseUtcInstant(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const m = omanParts(d);
  return `${m.year}-${m.month}-${m.day} ${formatOmanClock12h(m)}`;
}

/** Audit-log / table style: `14 Jul 2026 7:31 PM` (Oman Gulf Standard Time). */
export function formatDateShort(iso: string): string {
  const d = parseUtcInstant(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const m = omanParts(d);
  return `${m.day} ${MONTHS_SHORT[Number(m.month) - 1]} ${m.year} ${formatOmanClock12h(m)}`;
}

export function formatTime12h(iso: string): string {
  const d = parseUtcInstant(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return formatOmanClock12h(omanParts(d));
}

/** Date-only (YYYY-MM-DD) in Oman GST. */
export function formatDateOnly(iso?: string | null): string {
  if (!iso) return '—';
  const d = parseUtcInstant(iso);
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
  const d = parseUtcInstant(iso);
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
