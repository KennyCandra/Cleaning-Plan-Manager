import { z } from 'zod';
import { USER_ROLES } from '../../entities';

export const ProfileDto = z.object({
  id: z.uuid(),
  name: z.string(),
  email: z.string().nullable(),
  role: z.enum(USER_ROLES),
});

export type ProfileDto = z.infer<typeof ProfileDto>;
