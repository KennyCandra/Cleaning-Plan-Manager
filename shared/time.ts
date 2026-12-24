/**
 * Dates and times, always in the company timezone whatever the device is set to.
 * A "day" is a local `YYYY-MM-DD` string and a "clock" is a local `HH:mm` string, the formats the API uses.
 */
/** The one place the timezone is set. The backend, the database queries and both apps read it from here. */
export const TIME_ZONE = 'Africa/Cairo';
/** "Cairo", for text such as "Cairo time". */
export const TIME_ZONE_CITY = TIME_ZONE.split('/').at(-1)!.replaceAll('_', ' ');
export const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
/** The weekdays of a daily schedule. */
export const EVERY_DAY: readonly number[] = [0, 1, 2, 3, 4, 5, 6];

const LOCALE = 'en-GB';
type Instant = string | Date;
const toDate = (value: Instant) => (typeof value === 'string' ? new Date(value) : value);

const partsFormat = new Intl.DateTimeFormat(LOCALE, {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const localParts = (value: Instant) =>
  Object.fromEntries(partsFormat.formatToParts(toDate(value)).map((part) => [part.type, part.value]));

/* ---------- Instants ---------- */

/** "2026-12-20" */
export function localDay(value: Instant = new Date()): string {
  const { year, month, day } = localParts(value);
  return `${year}-${month}-${day}`;
}

/** "09:05" */
export function localClock(value: Instant = new Date()): string {
  const { hour, minute } = localParts(value);
  return `${hour}:${minute}`;
}

/** Minutes since local midnight. */
export const localMinutes = (value: Instant = new Date()) => clockToMinutes(localClock(value));

/** The instant of a local day and clock time, correct across daylight saving changes. */
export function toInstant(day: string, clock: string): Date {
  const asUtc = Date.parse(`${day}T${clock}:00Z`);
  const offsetAt = (ms: number) => Date.parse(`${localDay(new Date(ms))}T${localClock(new Date(ms))}:00Z`) - ms;
  return new Date(asUtc - offsetAt(asUtc - offsetAt(asUtc)));
}

/* ---------- Clock times ---------- */

export const clockToMinutes = (clock: string) => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5));

export const minutesToClock = (minutes: number) =>
  `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(Math.round(minutes) % 60).padStart(2, '0')}`;

/** "08:00 to 10:00" */
export const formatWindow = (start: string, end: string) => `${start} to ${end}`;

/** "40 min", "2 h", "1 h 10 min" */
export function formatSpan(minutes: number): string {
  const total = Math.max(0, Math.floor(minutes));
  const hours = Math.floor(total / 60);
  const rest = total % 60;
  if (hours === 0) return `${rest} min`;
  return rest === 0 ? `${hours} h` : `${hours} h ${rest} min`;
}

/** How long it is from one instant to another: "1 h 10 min" */
export const spanBetween = (from: string | Date, to: string | Date) =>
  formatSpan((new Date(to).getTime() - new Date(from).getTime()) / 60_000);

/* ---------- Days ---------- */

// Days are handled as UTC midnight, so the calendar date never shifts.
const dayToUtc = (day: string) => new Date(`${day}T00:00:00Z`);
const dayFormat = (options: Intl.DateTimeFormatOptions) => {
  const format = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', ...options });
  return (day: string) => format.format(dayToUtc(day));
};

export function addDays(day: string, amount: number): string {
  const date = dayToUtc(day);
  date.setUTCDate(date.getUTCDate() + amount);
  return date.toISOString().slice(0, 10);
}

/** 0 = Sunday … 6 = Saturday */
export const weekdayOf = (day: string) => dayToUtc(day).getUTCDay();

/** "Sunday 20 December" */
export const formatDayLong = dayFormat({ weekday: 'long', day: 'numeric', month: 'long' });
/** "Sun, 20 Dec" */
export const formatDayShort = dayFormat({ weekday: 'short', day: 'numeric', month: 'short' });
/** "20 December 2026" */
export const formatDayFull = dayFormat({ day: 'numeric', month: 'long', year: 'numeric' });

/** "Sun 20 Dec, 17:39": the day and time of an instant. */
export const formatMoment = (value: Instant) => `${formatDayShort(localDay(value))}, ${localClock(value)}`;
