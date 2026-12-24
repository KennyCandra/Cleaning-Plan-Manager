import assert from 'node:assert/strict';
import { test } from 'node:test';
import { errors as jose } from 'jose';
import { ApiError, createApi, isRejection, isTransientError } from '../../shared/api/api';
import { createHttpTransport } from '../../shared/api/http';
import type { Session } from '../../shared/api/types';
import { authFailure, isUnreachable, tokenFailure } from '../src/lib/authErrors';
import { unauthorized } from '../src/lib/errors';

test('only a refusal by Supabase is a 401', () => {
  const status = (error: { status?: number } | null) => authFailure(error as never, unauthorized()).statusCode;
  assert.deepEqual([400, 401, 403].map((s) => status({ status: s })), [401, 401, 401]);
  assert.equal(status(null), 401);
  assert.equal(status({ status: 429 }), 429);
  assert.deepEqual([0, 408, 500, 503].map((s) => status({ status: s })), [503, 503, 503, 503]);
  assert.equal(status({}), 503);
});

test('a 500 is not "unreachable", because only a registered email can cause one', () => {
  assert.deepEqual([0, 503, 500, 400].map((status) => isUnreachable({ status })), [true, true, false, false]);
});

test('a token that cannot be checked is not an invalid token', () => {
  const status = (err: unknown) => tokenFailure(err).statusCode;
  assert.equal(status(new jose.JWTExpired('expired', {})), 401);
  assert.equal(status(new jose.JWSSignatureVerificationFailed()), 401);
  assert.equal(status(new jose.JWKSNoMatchingKey()), 401);
  assert.equal(status(new jose.JWSInvalid()), 401);
  assert.equal(status(new jose.JWKSTimeout()), 503);
  assert.equal(status(new jose.JOSEError('Expected 200 OK')), 503);
  assert.equal(status(new TypeError('fetch failed')), 503);
});

test('clients tell a rejection from a session problem and an outage', () => {
  const kinds = (status: number) => [isRejection(new ApiError(status, '')), isTransientError(new ApiError(status, ''))];
  for (const status of [400, 403, 404, 409, 413]) assert.deepEqual(kinds(status), [true, false], String(status));
  for (const status of [0, 408, 429, 500, 503]) assert.deepEqual(kinds(status), [false, true], String(status));
  assert.deepEqual(kinds(401), [false, false]);
  assert.deepEqual([isRejection(new Error()), isTransientError(new Error())], [false, true]);
});

/** Every request gets a 401, except the refresh, which gets `refreshStatus`. */
async function refreshAnswering(t: { mock: typeof import('node:test').mock }, refreshStatus: number) {
  let session: Session | null = {
    user: { id: 'u', name: 'U', email: null, role: 'staff' },
    tokens: { accessToken: 'old', refreshToken: 'r', expiresAt: 0 },
  };
  t.mock.method(globalThis, 'fetch', async (url: string) =>
    Response.json({ message: 'x' }, { status: url.endsWith('/auth/refresh') ? refreshStatus : 401 }),
  );
  const api = createApi(createHttpTransport('http://api', { get: () => session, set: (next) => void (session = next) }));
  const error = await api.get('/rooms/my').then(() => null, (e: ApiError) => e);
  return { signedIn: session !== null, status: error?.status };
}

test('only a refused refresh signs the user out', async (t) => {
  assert.deepEqual(await refreshAnswering(t, 401), { signedIn: false, status: 401 });
  for (const status of [429, 500, 503]) assert.deepEqual(await refreshAnswering(t, status), { signedIn: true, status });
});

/** A's access token has expired. While the refresh is on its way, the session changes to `next`. */
async function switchingDuringRefresh(t: { mock: typeof import('node:test').mock }, next: Session | null, refreshStatus: number) {
  const sessionOf = (id: string): Session => ({
    user: { id, name: id, email: null, role: 'staff' },
    tokens: { accessToken: `${id}-old`, refreshToken: id, expiresAt: 0 },
  });
  let session: Session | null = sessionOf('A');
  const usedTokens: (string | null)[] = [];
  t.mock.method(globalThis, 'fetch', async (url: string, init: RequestInit) => {
    if (url.endsWith('/auth/refresh')) {
      session = next;
      return Response.json({ accessToken: 'A-new', refreshToken: 'A2', expiresAt: 0 }, { status: refreshStatus });
    }
    usedTokens.push(new Headers(init.headers).get('Authorization'));
    return Response.json({ message: 'x' }, { status: 401 });
  });
  const api = createApi(createHttpTransport('http://api', { get: () => session, set: (value) => void (session = value) }));
  await assert.rejects(api.post('/scans/sync', { body: { scans: [] } }), { status: 401 });
  return { session, usedTokens };
}

test('a late refresh neither undoes a sign-out nor touches the next person', async (t) => {
  const b: Session = { user: { id: 'B', name: 'B', email: null, role: 'staff' }, tokens: { accessToken: 'B-old', refreshToken: 'B', expiresAt: 0 } };
  for (const refreshStatus of [200, 401]) {
    for (const next of [null, b]) {
      const result = await switchingDuringRefresh(t, next, refreshStatus);
      assert.equal(result.session, next);
      assert.deepEqual(result.usedTokens, ['Bearer A-old']);
    }
  }
});
