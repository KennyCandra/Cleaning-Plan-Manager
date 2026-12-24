import type { AuthError } from '@supabase/supabase-js';
import { errors as jose } from 'jose';
import { AppError, tooManyRequests, unauthorized, unavailable } from './errors';

/** No answer, or a gateway's answer: Supabase itself could not be reached. */
const UNREACHABLE = new Set([0, 502, 503, 504]);
export const isUnreachable = (error: Pick<AuthError, 'status'>) => UNREACHABLE.has(error.status ?? 0);

/**
 * What a failed Supabase Auth call means for the client. A 401 signs people out, so only a real refusal
 * becomes `refusal`; an outage is a 503 and a rate limit a 429, which clients retry.
 */
export function authFailure(error: Pick<AuthError, 'status'> | null, refusal: AppError): AppError {
  if (!error) return refusal;
  if (error.status === 429) return tooManyRequests();
  if (!error.status || error.status === 408 || error.status >= 500) return unavailable();
  return refusal;
}

/** The same for an access token that did not verify: a token we can't check is not an invalid one. */
export function tokenFailure(err: unknown): AppError {
  if (err instanceof jose.JWTExpired) return unauthorized('Session expired');
  const couldNotLoadKeys =
    !(err instanceof jose.JOSEError) || // the request for the keys failed
    err instanceof jose.JWKSTimeout ||
    err instanceof jose.JWKSInvalid ||
    err.code === 'ERR_JOSE_GENERIC'; // the key endpoint did not answer 200 with JSON
  return couldNotLoadKeys ? unavailable() : unauthorized('Invalid token');
}
