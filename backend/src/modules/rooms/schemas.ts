import { ROOM_LIMITS } from '../../../../shared/api/limits';
import { z } from 'zod';
import { cleaningWindowFields } from '../../lib/schemas';
import { ScheduleDto } from '../schedules/schemas';

/** A room the signed-in staff member has to clean today. One item per schedule. */
export const MyRoomDto = z.object({
  scheduleId: z.uuid(),
  roomId: z.uuid(),
  name: z.string(),
  floor: z.number(),
  ...cleaningWindowFields,
  /** SHA-256 of the QR token. Lets the app recognise a scanned room offline without ever holding the token. */
  qrTokenHash: z.string(),
});

export const RoomDto = z.object({
  id: z.uuid(),
  name: z.string(),
  floor: z.number(),
  qrToken: z.string(),
  isActive: z.boolean(),
  createdAt: z.date(),
  schedules: z.array(ScheduleDto),
});

export const CreateRoomBody = z.object({
  name: z.string().trim().min(1).max(ROOM_LIMITS.maxNameLength),
  floor: z.number().int().min(ROOM_LIMITS.minFloor).max(ROOM_LIMITS.maxFloor),
});

export const UpdateRoomBody = CreateRoomBody.partial()
  .extend({
    /** false also deactivates the room's schedules. */
    isActive: z.boolean().optional(),
    /** true replaces the QR code; the old printout stops working at once. */
    regenerateQr: z.boolean().optional(),
  })
  .refine((b) => Object.values(b).some((v) => v !== undefined), { message: 'Nothing to update' });

export type MyRoomDto = z.infer<typeof MyRoomDto>;
export type RoomDto = z.infer<typeof RoomDto>;
export type CreateRoomBody = z.infer<typeof CreateRoomBody>;
export type UpdateRoomBody = z.infer<typeof UpdateRoomBody>;
