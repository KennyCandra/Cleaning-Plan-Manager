import type { Method, PathsWith, RequestArgs, ResponseOf } from './types';

/** Every failed request surfaces as an ApiError whose message is safe to show to the user. */
export class ApiError extends Error {
  /** HTTP status, or 0 when the server could not be reached. */
  readonly status: number;

  constructor(status: number, message: string) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }

  /** The server is unreachable, down or too busy: the same request can work later. */
  get isTransient(): boolean {
    return this.status === 0 || this.status === 408 || this.status === 429 || this.status >= 500;
  }

  /** The server refused what was sent, so sending it again is pointless. A 401 refuses the session, not the content. */
  get isRejection(): boolean {
    return !this.isTransient && this.status !== 401;
  }
}

/** Anything that is not an answer from the server, such as a response cut off halfway, can work on a retry. */
export const isTransientError = (error: unknown) => !(error instanceof ApiError) || error.isTransient;
export const isRejection = (error: unknown): error is ApiError => error instanceof ApiError && error.isRejection;
export const isNetworkError = (error: unknown) => error instanceof ApiError && error.status === 0;

export interface ApiRequest {
  method: Method;
  /** The route template, for example `/rooms/{id}`. */
  route: string;
  path?: Record<string, string>;
  query?: Record<string, string | number | boolean | undefined>;
  /** Sent as JSON, or as multipart when it is a FormData. */
  body?: unknown;
}

export interface DownloadedFile {
  blob: Blob;
  filename: string;
}

/** What sends the requests. `createHttpTransport` talks to the backend; tests can pass their own. */
export interface Transport {
  json(request: ApiRequest): Promise<unknown>;
  file(request: ApiRequest): Promise<DownloadedFile>;
}

/** The one typed entry point to the backend. Paths, inputs and responses are checked against the OpenAPI contract. */
export function createApi(transport: Transport) {
  const send =
    <M extends Method>(method: M) =>
    <P extends PathsWith<M>>(route: P, ...[options]: RequestArgs<P, M>) =>
      transport.json({ ...(options as Partial<ApiRequest>), method, route }) as Promise<ResponseOf<P, M>>;

  return {
    get: send('get'),
    post: send('post'),
    patch: send('patch'),
    delete: send('delete'),

    /** Multipart upload. The contract does not describe multipart bodies, so only the response is typed. */
    upload: <P extends PathsWith<'post'>>(route: P, body: FormData, path?: Record<string, string>) =>
      transport.json({ method: 'post', route, path, body }) as Promise<ResponseOf<P, 'post'>>,

    /** GETs a file attachment with the same auth handling. */
    download: <P extends PathsWith<'get'>>(route: P, ...[options]: RequestArgs<P, 'get'>) =>
      transport.file({ ...(options as Partial<ApiRequest>), method: 'get', route }),
  };
}

export type Api = ReturnType<typeof createApi>;
