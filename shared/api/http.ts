import { ApiError, type ApiRequest, type Transport } from './api';
import type { Session, Tokens } from './types';

/** Where the signed-in session lives: SecureStore on the phone, localStorage in the dashboard. */
export interface SessionAccess {
  get(): Session | null;
  set(session: Session | null): void | Promise<void>;
}

const REQUEST_TIMEOUT_MS = 15_000;
const UPLOAD_TIMEOUT_MS = 60_000;

function buildUrl(baseUrl: string, { route, path, query }: ApiRequest): string {
  const pathname = route.replace(/\{(\w+)\}/g, (_, key: string) => encodeURIComponent(path?.[key] ?? ''));
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== '') search.set(key, String(value));
  }
  const queryString = search.toString();
  return `${baseUrl}${pathname}${queryString && `?${queryString}`}`;
}

async function toApiError(response: Response): Promise<ApiError> {
  // The backend always answers errors with { statusCode, error, message }.
  const data = (await response.json().catch(() => null)) as { message?: unknown } | null;
  const message = typeof data?.message === 'string' ? data.message : 'Something went wrong. Please try again.';
  return new ApiError(response.status, message);
}

/**
 * Talks to the backend with the current access token. On a 401 it refreshes the session once and retries;
 * when the refresh is refused the session is cleared, which signs the user out.
 */
export function createHttpTransport(baseUrl: string, session: SessionAccess): Transport {
  const base = baseUrl.replace(/\/$/, '');

  async function send(request: ApiRequest): Promise<Response> {
    const { method, body } = request;
    const token = session.get()?.tokens.accessToken;
    const isForm = body instanceof FormData;
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;
    if (body !== undefined && !isForm) headers['Content-Type'] = 'application/json';

    const abort = new AbortController();
    const timeout = setTimeout(() => abort.abort(), isForm ? UPLOAD_TIMEOUT_MS : REQUEST_TIMEOUT_MS);
    try {
      return await fetch(buildUrl(base, request), {
        method: method.toUpperCase(),
        headers,
        body: body === undefined ? undefined : isForm ? body : JSON.stringify(body),
        signal: abort.signal,
      });
    } catch {
      throw new ApiError(0, 'Could not reach the server. Check your connection and try again.');
    } finally {
      clearTimeout(timeout);
    }
  }

  let pendingRefresh: Promise<void> | null = null;

  /** Exchanges the refresh token for a new session. Concurrent callers share one request. */
  function refresh(): Promise<void> {
    pendingRefresh ??= (async () => {
      const current = session.get();
      if (!current) return;
      const response = await send({
        method: 'post',
        route: '/auth/refresh',
        body: { refreshToken: current.tokens.refreshToken },
      });
      const tokens = response.ok ? ((await response.json()) as Tokens) : null;
      const error = tokens ? null : await toApiError(response);
      // Someone signed out or in meanwhile, so this answer is about a session that is gone.
      if (session.get() !== current) return;
      if (tokens) return session.set({ ...current, tokens });
      // Only a refused refresh token signs the user out. Any other error says nothing about the session.
      if (error && error.status !== 400 && error.status !== 401) throw error;
      await session.set(null);
    })().finally(() => {
      pendingRefresh = null;
    });
    return pendingRefresh;
  }

  async function authorized(request: ApiRequest): Promise<Response> {
    const started = session.get();
    let response = await send(request);
    if (response.status === 401 && started) {
      // Another request may already have refreshed while this one was in flight.
      if (session.get()?.tokens.accessToken === started.tokens.accessToken) await refresh();
      // Never repeat one person's request with another person's token.
      if (session.get()?.user.id === started.user.id) response = await send(request);
    }
    if (!response.ok) throw await toApiError(response);
    return response;
  }

  return {
    json: async (request) => (await authorized(request)).json(),
    async file(request) {
      const response = await authorized(request);
      const filename = response.headers.get('Content-Disposition')?.match(/filename="?([^";]+)"?/)?.[1];
      return { blob: await response.blob(), filename: filename ?? 'download' };
    },
  };
}
