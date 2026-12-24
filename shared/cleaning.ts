/** How a planned cleaning is named, counted and drawn. The backend and both apps read these rules, so they can't disagree. */
import type { IconName } from './icons';
import { clockToMinutes, EVERY_DAY, formatWindow, localClock, localMinutes, WEEKDAYS } from './time';

/**
 * The states of a planned cleaning. `late`: done after the window ended. `overdue`: still open today.
 * `missed`: never done on a past day.
 */
export const PLANNED_STATES = ['due', 'done', 'late', 'overdue', 'missed'] as const;
export type PlannedState = (typeof PLANNED_STATES)[number];

/** Adds `extra`, which only a scan can be, and `pending`, which only the phone knows. */
export type CleaningState = PlannedState | 'extra' | 'pending';

export const CLEANING_STATES: Record<CleaningState, { label: string; icon: IconName }> = {
  due: { label: 'Due', icon: 'clock' },
  done: { label: 'Done', icon: 'check' },
  late: { label: 'Done late', icon: 'clockCheck' },
  overdue: { label: 'Overdue', icon: 'warn' },
  missed: { label: 'Missed', icon: 'cross' },
  /** A scan that completed no planned window. */
  extra: { label: 'Extra', icon: 'plus' },
  /** Saved on the phone, not on the server yet. */
  pending: { label: 'Pending sync', icon: 'cloud' },
};

interface Cleaning {
  state: CleaningState;
  windowStart: string;
  windowEnd: string;
  scannedAt: string | null;
}

export const isDone = (state: CleaningState) => state === 'done' || state === 'late';

export const countStates = (states: readonly CleaningState[], ...wanted: CleaningState[]) =>
  states.filter((state) => wanted.includes(state)).length;

/** Order of the summary strip: finished work first, then what needs attention, then what is still to come. */
export const SUMMARY_ORDER = ['done', 'late', 'pending', 'overdue', 'due'] as const satisfies readonly CleaningState[];

/** "08:00 to 10:00" for a cleaning's window, which the API sends as instants. */
export const cleaningWindow = ({ windowStart, windowEnd }: Pick<Cleaning, 'windowStart' | 'windowEnd'>) =>
  formatWindow(localClock(windowStart), localClock(windowEnd));

/** "Tue, Thu" */
export const formatWeekdays = (weekdays: readonly number[]) => weekdays.map((day) => WEEKDAYS[day]).join(', ');

export const isDaily = (weekdays: readonly number[]) => weekdays.length === EVERY_DAY.length;

export const FREQUENCIES = ['daily', 'weekly'] as const;
export type Frequency = (typeof FREQUENCIES)[number];
export const frequencyOf = (weekdays: readonly number[]): Frequency => (isDaily(weekdays) ? 'daily' : 'weekly');

/** "Daily" or "Every Tue, Thu" */
export const formatFrequency = (weekdays: readonly number[]) =>
  isDaily(weekdays) ? 'Daily' : `Every ${formatWeekdays(weekdays)}`;

/** The floors these rooms or cleanings are on, lowest first. */
export const floorsOf = (items: readonly { floor: number }[]) =>
  [...new Set(items.map((item) => item.floor))].sort((a, b) => a - b);

/* ---------- The window bar ---------- */

/** The part of the day a bar shows, in minutes since midnight. */
export interface DayAxis {
  from: number;
  to: number;
}

const DEFAULT_AXIS: DayAxis = { from: 6 * 60, to: 18 * 60 };
const AXIS_STEP = 2 * 60;

/** 06:00 to 18:00, widened in steps of two hours when a window or scan falls outside it. */
export function dayAxis(cleanings: readonly Pick<Cleaning, 'windowStart' | 'windowEnd' | 'scannedAt'>[]): DayAxis {
  const minutes = cleanings.flatMap((c) => [c.windowStart, c.windowEnd, ...(c.scannedAt ? [c.scannedAt] : [])].map(localMinutes));
  return {
    from: Math.floor(Math.min(DEFAULT_AXIS.from, ...minutes) / AXIS_STEP) * AXIS_STEP,
    to: Math.ceil(Math.max(DEFAULT_AXIS.to, ...minutes) / AXIS_STEP) * AXIS_STEP,
  };
}

/** Labelled positions along the axis, every two hours. */
export const axisTicks = ({ from, to }: DayAxis) =>
  Array.from({ length: (to - from) / AXIS_STEP + 1 }, (_, i) => from + i * AXIS_STEP);

export const axisPercent = ({ from, to }: DayAxis, minutes: number) =>
  Math.min(100, Math.max(0, ((minutes - from) / (to - from)) * 100));

/** Everything needed to draw a bar. All positions are percentages of the axis. */
export interface WindowBar {
  state: CleaningState;
  start: number;
  width: number;
  /** How much of an open window has passed, as a percentage of the window. */
  elapsed: number;
  scan: number | null;
}

export function windowBar(cleaning: Cleaning, axis: DayAxis, now: number): WindowBar {
  const opens = localMinutes(cleaning.windowStart);
  const closes = localMinutes(cleaning.windowEnd);
  const { state } = cleaning;
  return {
    ...windowSpan(opens, closes, axis),
    state,
    elapsed: state === 'due' ? Math.min(100, Math.max(0, ((now - opens) / (closes - opens)) * 100)) : 0,
    scan: cleaning.scannedAt ? axisPercent(axis, localMinutes(cleaning.scannedAt)) : null,
  };
}

/** A bar for a schedule, which has clock times and no scan. */
export const scheduleBar = (windowStart: string, windowEnd: string): WindowBar => {
  const opens = clockToMinutes(windowStart);
  const closes = clockToMinutes(windowEnd);
  const axis = { from: Math.min(DEFAULT_AXIS.from, opens), to: Math.max(DEFAULT_AXIS.to, closes) };
  return { ...windowSpan(opens, closes, axis), state: 'due', elapsed: 0, scan: null };
};

function windowSpan(opens: number, closes: number, axis: DayAxis) {
  const start = axisPercent(axis, opens);
  return { start, width: Math.max(0, axisPercent(axis, closes) - start) };
}
