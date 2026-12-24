import type { Session } from '@supabase/supabase-js';
import { env } from '../../config/env';
import { authFailure, isUnreachable } from '../../lib/authErrors';
import { AppError, badRequest, conflict, tooManyRequests, unauthorized, unavailable } from '../../lib/errors';
import { createAnonClient, supabaseAdmin } from '../../lib/supabase';
import { verifyAccessToken } from '../../plugins/auth';
import type { ProfileService } from '../profile/service';
import type { ProfileDto } from '../profile/schemas';
import type { SessionDto } from './schemas';

function toSessionDto(session: Session): SessionDto {
  return {
    accessToken: session.access_token,
    refreshToken: session.refresh_token,
    expiresAt: session.expires_at ?? Math.floor(Date.now() / 1000) + session.expires_in,
  };
}

export class AuthService {
  constructor(private readonly profiles: ProfileService) {}

  async register(input: { name: string; email: string; password: string }) {
    const { data, error } = await createAnonClient().auth.signUp({
      email: input.email,
      password: input.password,
      // Read by the `handle_new_user` trigger to fill profiles.name.
      options: { data: { name: input.name } },
    });

    if (error) {
      // Checked first: Supabase answers a weak password with a 422 too.
      if (error.code === 'weak_password') throw badRequest(error.message);
      if (error.code === 'user_already_exists' || error.status === 422) throw conflict('An account with this email already exists');
      throw authFailure(error, new AppError(error.status ?? 400, error.message));
    }
    if (!data.user) throw new AppError(502, 'Registration failed');

    return {
      user: await this.profiles.getDto(data.user.id),
      session: data.session ? toSessionDto(data.session) : null,
    };
  }

  async login(input: { email: string; password: string }): Promise<{ user: ProfileDto; session: SessionDto }> {
    const { data, error } = await createAnonClient().auth.signInWithPassword(input);
    // Same message for unknown email and wrong password — no account enumeration.
    if (error || !data.session) throw authFailure(error, unauthorized('Invalid email or password'));

    return { user: await this.profiles.getDto(data.user.id), session: toSessionDto(data.session) };
  }

  /** Exchange a refresh token for a new session (access tokens last 1 h). */
  async refresh(refreshToken: string): Promise<SessionDto> {
    const { data, error } = await createAnonClient().auth.refreshSession({ refresh_token: refreshToken });
    if (error || !data.session) throw authFailure(error, unauthorized('Session expired, please log in again'));
    return toSessionDto(data.session);
  }

  async forgotPassword(email: string): Promise<{ message: string }> {
    const { error } = await createAnonClient().auth.resetPasswordForEmail(email, {
      redirectTo: env.PASSWORD_RESET_REDIRECT_URL,
    });
    // Rate limits and an unreachable Supabase are worth surfacing; anything else is hidden so the
    // response never reveals whether the email is registered.
    if (error?.status === 429) throw tooManyRequests();
    if (error && isUnreachable(error)) throw unavailable(error.message);
    return { message: 'If an account exists for this email, a reset link has been sent.' };
  }

  /** Sets a new password with the token of a reset email and ends every session of the account. */
  async resetPassword({ accessToken, password }: { accessToken: string; password: string }): Promise<{ message: string }> {
    const user = await verifyAccessToken(accessToken);
    // A stolen session token must not be enough to take over the account.
    if (!user.isRecovery) throw unauthorized('Use the link from the password-reset email');

    // The token itself stays valid for an hour, so ask Supabase whether its session is still open.
    const { error: sessionError } = await supabaseAdmin.auth.getUser(accessToken);
    if (sessionError) throw authFailure(sessionError, unauthorized('This reset link was already used. Ask for a new one.'));
    // Supabase also ends every session of the account, including this one, so the link works once.
    const { error } = await supabaseAdmin.auth.admin.updateUserById(user.id, { password });
    if (error) throw authFailure(error, badRequest(error.message));
    return { message: 'Your password was changed. Sign in with the new one.' };
  }
}
