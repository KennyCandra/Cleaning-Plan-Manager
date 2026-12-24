import fp from 'fastify-plugin';
import type { FastifyRequest, preHandlerAsyncHookHandler } from 'fastify';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import type { DataSource } from 'typeorm';
import { env } from '../config/env';
import { tokenFailure } from '../lib/authErrors';
import { forbidden, unauthorized } from '../lib/errors';
import { Profile, USER_ROLES, type UserRole } from '../entities';

export interface AuthUser {
  id: string;
  email: string | null;
  role: UserRole;
  /** Signed in with the link of a password-reset email instead of a password. */
  isRecovery: boolean;
}

declare module 'fastify' {
  interface FastifyRequest {
    user: AuthUser;
  }
  interface FastifyInstance {
    authenticate: preHandlerAsyncHookHandler;
    requireAdmin: preHandlerAsyncHookHandler;
  }
}

const issuer = `${env.SUPABASE_URL}/auth/v1`;
const jwks = createRemoteJWKSet(new URL(`${issuer}/.well-known/jwks.json`));

function isRole(value: unknown): value is UserRole {
  return typeof value === 'string' && (USER_ROLES as readonly string[]).includes(value);
}

export async function verifyAccessToken(token: string): Promise<AuthUser> {
  const { payload } = await jwtVerify(token, jwks, { issuer, audience: 'authenticated' }).catch((err: unknown) => {
    throw tokenFailure(err);
  });
  if (!payload.sub) throw unauthorized('Invalid token');
  return {
    id: payload.sub,
    email: typeof payload.email === 'string' ? payload.email : null,
    role: isRole(payload.user_role) ? payload.user_role : 'staff',
    isRecovery: Array.isArray(payload.amr) && payload.amr.some((entry) => entry?.method === 'otp'),
  };
}

export default fp(async (app, { db }: { db: DataSource }) => {
  async function authenticate(request: FastifyRequest) {
    const header = request.headers.authorization;
    if (!header?.startsWith('Bearer ')) throw unauthorized();
    const user = await verifyAccessToken(header.slice('Bearer '.length).trim());
    // A token stays valid until it expires, even when its account is deleted. The 401 makes the apps sign out.
    if (!(await db.getRepository(Profile).existsBy({ id: user.id }))) throw unauthorized('This account no longer exists');
    request.user = user;
  }

  app.decorateRequest('user', null as unknown as AuthUser);
  app.decorate('authenticate', authenticate);
  app.decorate('requireAdmin', async (request: FastifyRequest) => {
    await authenticate(request);
    if (request.user.role !== 'admin') throw forbidden();
  });
});
