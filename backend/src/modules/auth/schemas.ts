import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH, MIN_STAFF_NAME_LENGTH } from '../../../../shared/api/limits';
import { z } from 'zod';
import { ProfileDto } from '../profile/schemas';

const Email = z.email().trim().toLowerCase();
const Password = z.string()
  .min(MIN_PASSWORD_LENGTH, `Password must be at least ${MIN_PASSWORD_LENGTH} characters`)
  .max(MAX_PASSWORD_LENGTH);

export const RegisterBody = z.object({
  name: z.string().trim().min(MIN_STAFF_NAME_LENGTH).max(80),
  email: Email,
  password: Password,
});

export const LoginBody = z.object({
  email: Email,
  password: z.string().min(1),
});

export const ForgotPasswordBody = z.object({ email: Email });

/** `accessToken`: the one in the link of the reset email. */
export const ResetPasswordBody = z.object({ accessToken: z.string().min(1), password: Password });

export const RefreshBody = z.object({ refreshToken: z.string().min(1) });

export const SessionDto = z.object({
  accessToken: z.string(),
  refreshToken: z.string(),
  /** Unix seconds. */
  expiresAt: z.number(),
});

export const AuthResponse = z.object({
  user: ProfileDto,
  session: SessionDto.nullable(),
});

export const MessageResponse = z.object({ message: z.string() });

export type SessionDto = z.infer<typeof SessionDto>;
