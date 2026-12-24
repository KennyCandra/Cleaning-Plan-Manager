import { badRequest } from './errors';
import { addDays, localDay, toInstant } from './time';

/** The instants a range of local days starts and ends at, correct on the days the clocks change. */
export const dayRange = (from: string, to: string = from) => ({
  start: toInstant(from, '00:00'),
  end: toInstant(addDays(to, 1), '00:00'),
});

const MAX_RANGE_DAYS = 92;

/** Fills in a report period (default: the last 7 days) and caps its length. */
export function resolvePeriod(q: { from?: string; to?: string }): { from: string; to: string } {
  const to = q.to ?? localDay();
  const from = q.from ?? addDays(to, -6);
  if (from > to) throw badRequest('`from` must be on or before `to`');
  if (addDays(from, MAX_RANGE_DAYS) <= to) throw badRequest(`The period can be at most ${MAX_RANGE_DAYS} days`);
  return { from, to };
}
