/**
 * Type helpers over the generated OpenAPI contract (`schema.d.ts`, from `npm run api:types`).
 * Every DTO the apps use is derived from the contract here; none are written by hand.
 */
import type { paths } from './schema';

export type Method = 'get' | 'post' | 'patch' | 'delete';

/** Paths that support the given method. */
export type PathsWith<M extends Method> = {
  [P in keyof paths]: paths[P] extends Record<M, object> ? P : never;
}[keyof paths];

type Operation<P extends PathsWith<M>, M extends Method> = paths[P][M];

type JsonContent<T> = T extends { content: { 'application/json': infer B } } ? B : never;
type SuccessBody<O> = O extends { responses: infer R }
  ? { [S in keyof R]: S extends 200 | 201 ? JsonContent<R[S]> : never }[keyof R]
  : never;

export type ResponseOf<P extends PathsWith<M>, M extends Method> = SuccessBody<Operation<P, M>>;
export type PathParamsOf<P extends PathsWith<M>, M extends Method> =
  Operation<P, M> extends { parameters: { path: infer X } } ? X : never;
export type QueryOf<P extends PathsWith<M>, M extends Method> =
  Operation<P, M> extends { parameters: { query?: infer Q } } ? Exclude<Q, undefined> : never;
export type BodyOf<P extends PathsWith<M>, M extends Method> =
  Operation<P, M> extends { requestBody: infer R } ? JsonContent<R> : never;

type Provided<K extends string, T> = [T] extends [never]
  ? unknown
  : object extends T
    ? { [key in K]?: T }
    : { [key in K]: T };
type RequestOptions<P extends PathsWith<M>, M extends Method> = Provided<'path', PathParamsOf<P, M>> &
  Provided<'query', QueryOf<P, M>> &
  Provided<'body', BodyOf<P, M>>;

/** The options argument may be left out when the operation has no required input. */
export type RequestArgs<P extends PathsWith<M>, M extends Method> =
  object extends RequestOptions<P, M> ? [options?: RequestOptions<P, M>] : [options: RequestOptions<P, M>];

/* ---------- DTOs ---------- */

export type LoginBody = BodyOf<'/auth/login', 'post'>;
export type RegisterBody = BodyOf<'/auth/register', 'post'>;
export type ResetPasswordBody = BodyOf<'/auth/reset-password', 'post'>;
export type AuthResponse = ResponseOf<'/auth/login', 'post'>;
export type Tokens = ResponseOf<'/auth/refresh', 'post'>;
export type Profile = ResponseOf<'/auth/me', 'get'>;
export type StaffMember = ResponseOf<'/staff', 'get'>[number];

/** Who is signed in, as each app stores it. */
export interface Session {
  user: Profile;
  tokens: Tokens;
}

export type MyRoom = ResponseOf<'/rooms/my', 'get'>[number];
export type Room = ResponseOf<'/rooms/', 'get'>[number];
export type NewRoom = BodyOf<'/rooms/', 'post'>;
export type RoomChanges = BodyOf<'/rooms/{id}', 'patch'>;

export type Schedule = Room['schedules'][number];
export type NewSchedule = BodyOf<'/rooms/{id}/schedules', 'post'>;
export type ScheduleChanges = BodyOf<'/schedules/{id}', 'patch'>;

export type ScanPage = ResponseOf<'/scans/', 'get'>;
export type Scan = ScanPage['items'][number];
export type ScansQuery = QueryOf<'/scans/', 'get'>;
export type NewScan = BodyOf<'/scans/', 'post'>;
export type ChecklistItem = Scan['checklist'][number];
export type SyncResult = ResponseOf<'/scans/sync', 'post'>['results'][number];

export type Kpis = ResponseOf<'/reports/kpis', 'get'>;
export type OverdueReport = ResponseOf<'/reports/overdue', 'get'>;
export type OverdueQuery = QueryOf<'/reports/overdue', 'get'>;
export type Cleaning = OverdueReport['items'][number];
export type ProofQuery = QueryOf<'/reports/proof', 'get'>;
export type AuditCheck = ResponseOf<'/audit/verify', 'get'>;
export type ReviewBody = BodyOf<'/audit/distrust', 'post'>;
export type ScanReview = AuditCheck['distrusted'][number];
