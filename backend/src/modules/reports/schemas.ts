import { z } from 'zod';
import { cleaningWindowFields, DateRangeQuery } from '../../lib/schemas';

/** One planned cleaning. */
const CleaningDto = z.object({
  scheduleId: z.uuid(),
  roomId: z.uuid(),
  roomName: z.string(),
  floor: z.number(),
  staffId: z.uuid(),
  staffName: z.string(),
  day: z.string(),
  ...cleaningWindowFields,
});

export const OverdueQuery = DateRangeQuery.extend({
  roomId: z.uuid().optional(),
  staffId: z.uuid().optional(),
});

export const OverdueDto = z.object({
  from: z.string(),
  to: z.string(),
  /** Newest first. `overdue` is still open today, `missed` is from a past day. */
  items: z.array(CleaningDto),
});

export const ProofQuery = DateRangeQuery.extend({
  roomId: z.uuid(),
  format: z.enum(['pdf', 'csv']),
});

export const KpiDto = z.object({
  day: z.string(),
  /** Every cleaning planned today, by start time. Today's totals are counted from it. */
  today: z.array(CleaningDto),
  /** Missed cleanings in the last 7 days. */
  missedLast7Days: z.number(),
});

export type OverdueQuery = z.infer<typeof OverdueQuery>;
export type OverdueDto = z.infer<typeof OverdueDto>;
export type ProofQuery = z.infer<typeof ProofQuery>;
export type KpiDto = z.infer<typeof KpiDto>;
