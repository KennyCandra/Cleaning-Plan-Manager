import { STATUS_CODES } from 'node:http';

/** Domain error: thrown by services, rendered by the global error handler. */
export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = 'AppError';
  }
}

export const badRequest = (message: string) => new AppError(400, message);
export const unauthorized = (message = 'Authentication required') => new AppError(401, message);
export const forbidden = (message = 'You do not have access to this resource') => new AppError(403, message);
export const notFound = (message = 'Resource not found') => new AppError(404, message);
export const conflict = (message: string) => new AppError(409, message);
export const tooManyRequests = () => new AppError(429, 'Too many requests, please try again later');
/** A service we depend on did not answer. Trying again later can work. `cause` is only logged. */
export const unavailable = (cause?: string) =>
  new AppError(503, 'The service is not available right now, please try again later', { cause });

export interface ErrorBody {
  statusCode: number;
  error: string;
  message: string;
}

export function errorBody(statusCode: number, message: string): ErrorBody {
  return { statusCode, error: STATUS_CODES[statusCode] ?? 'Error', message };
}

const CONSTRAINT_ERRORS: Record<string, [status: number, message: string]> = {
  rooms_name_per_floor: [409, 'A room with this name already exists on this floor'],
  schedules_no_overlap: [409, 'This staff member already has an overlapping schedule for this room'],
  schedules_valid_window: [400, 'windowEnd must be after windowStart'],
};

const CONSTRAINT_CODES = new Set(['23505', '23P01', '23514']);

export function pgConstraintError(err: unknown): AppError | null {
  if (typeof err !== 'object' || err === null) return null;
  const { code, constraint } = err as { code?: string; constraint?: string };
  if (!code || !CONSTRAINT_CODES.has(code) || !constraint) return null;
  const mapped = CONSTRAINT_ERRORS[constraint];
  return mapped ? new AppError(mapped[0], mapped[1]) : null;
}
