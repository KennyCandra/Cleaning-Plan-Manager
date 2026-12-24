import { frequencyOf, isDaily, type Frequency } from '../../../../shared/cleaning';
import { badRequest } from '../../lib/errors';
import { addDays, EVERY_DAY, localDay, toInstant } from '../../lib/time';

/** The days a request asks for. `current`: the days of the schedule being changed. */
export function resolveWeekdays(
  { frequency, weekdays }: { frequency?: Frequency; weekdays?: number[] },
  current?: number[],
): number[] {
  if (frequency === 'daily') {
    if (weekdays && !isDaily(weekdays)) throw badRequest('A daily schedule covers all seven days');
    return [...EVERY_DAY];
  }
  if (weekdays) return weekdays;
  if (!current || (frequency && frequency !== frequencyOf(current))) throw badRequest('Choose the weekdays of a weekly schedule');
  return current;
}

/** Today, or tomorrow once the window has closed, so a new schedule never starts out overdue. */
export function firstOpenDay(windowEnd: string, now = new Date()): string {
  const today = localDay(now);
  return toInstant(today, windowEnd.slice(0, 5)) > now ? today : addDays(today, 1);
}

interface Change {
  /** The live row before the change. Once paused, its `activeFrom` is the day it was paused. */
  wasActive: boolean;
  activeFrom: string;
  /** Today's cleaning is done or overdue, so today keeps its plan. */
  isTodaySettled: boolean;
  /** After the change. */
  isActive: boolean;
  windowEnd: string;
}

/**
 * The first day a changed schedule applies to, and whether the days before it have to be kept
 * as a closed version.
 */
export function planVersion(change: Change, now = new Date()): { startsOn: string; keepsPast: boolean } {
  const today = localDay(now);
  // When deactivating, only today's cleaning matters, not whether the window is still open.
  const earliest = [change.isActive ? firstOpenDay(change.windowEnd, now) : today, change.activeFrom];
  if (change.isTodaySettled) earliest.push(addDays(today, 1));
  const startsOn = earliest.sort().at(-1)!;
  return { startsOn, keepsPast: change.wasActive && startsOn > change.activeFrom };
}
