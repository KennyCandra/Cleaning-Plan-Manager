import 'dotenv/config';
import { MIN_PASSWORD_LENGTH } from '../../../shared/api/limits';
import { z } from 'zod';

const EnvSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3001),
  HOST: z.string().default('0.0.0.0'),
  CORS_ORIGINS: z
    .string()
    .default('http://localhost:5174')
    .transform((v) => v.split(',').map((s) => s.trim()).filter(Boolean)),

  DATABASE_URL: z.string().url(),
  DATABASE_SSL: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),

  SUPABASE_URL: z.string().url(),
  /** Origin put in signed file URLs; set it when clients can't reach SUPABASE_URL (e.g. a phone on the LAN). */
  SUPABASE_PUBLIC_URL: z.string().url().optional(),
  SUPABASE_ANON_KEY: z.string().min(1),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),

  PASSWORD_RESET_REDIRECT_URL: z.string().url(),
  /** Only the seed and the smoke script need it. */
  SEED_PASSWORD: z.string().min(MIN_PASSWORD_LENGTH).optional(),
});

const parsed = EnvSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('Invalid environment configuration:');
  for (const issue of parsed.error.issues) {
    console.error(`  ${issue.path.join('.')}: ${issue.message}`);
  }
  process.exit(1);
}

export const env = parsed.data;
export type Env = typeof env;
