import { z } from 'zod';
import { FREQUENCIES } from '../../../../shared/cleaning';

const TimeOfDay = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use HH:mm, for example 08:30');

/** 0 = Sunday … 6 = Saturday. All seven for a daily schedule. */
const Weekdays = z
  .array(z.number().int().min(0).max(6))
  .min(1)
  .max(7)
  .transform((days) => [...new Set(days)].sort());

export const ScheduleDto = z.object({
  id: z.uuid(),
  roomId: z.uuid(),
  assignedTo: z.object({ id: z.uuid(), name: z.string() }),
  frequency: z.enum(FREQUENCIES),
  weekdays: z.array(z.number()),
  windowStart: z.string(),
  windowEnd: z.string(),
  isActive: z.boolean(),
  /** First local day the current settings apply to. */
  activeFrom: z.string(),
});

export const CreateScheduleBody = z.object({
  assignedTo: z.uuid(),
  frequency: z.enum(FREQUENCIES),
  /** Required for a weekly schedule; a daily one always has all seven. */
  weekdays: Weekdays.optional(),
  windowStart: TimeOfDay,
  windowEnd: TimeOfDay,
});

export const UpdateScheduleBody = CreateScheduleBody.partial()
  .extend({ isActive: z.boolean().optional() })
  .refine((b) => Object.values(b).some((v) => v !== undefined), { message: 'Nothing to update' });

export type ScheduleDto = z.infer<typeof ScheduleDto>;
export type CreateScheduleBody = z.infer<typeof CreateScheduleBody>;
export type UpdateScheduleBody = z.infer<typeof UpdateScheduleBody>;
