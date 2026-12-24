/** Request limits used by both the API and its clients. */
export const MIN_PASSWORD_LENGTH = 8;
/** The longest password Supabase Auth can hash (bcrypt). */
export const MAX_PASSWORD_LENGTH = 72;
export const MIN_STAFF_NAME_LENGTH = 2;
export const MAX_SYNC_BATCH = 100;
export const REVIEW_REASON = { minLength: 3, maxLength: 300 } as const;
export const ROOM_LIMITS = { maxNameLength: 80, minFloor: -5, maxFloor: 200 } as const;
