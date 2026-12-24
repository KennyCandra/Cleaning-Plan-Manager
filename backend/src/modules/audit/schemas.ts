import { z } from 'zod';
import { REVIEW_REASON } from '../../../../shared/api/limits';

export const AUDIT_PROBLEMS = ['hash_mismatch', 'broken_link', 'scan_missing', 'scan_changed', 'scan_not_logged'] as const;

/** Problems with one record only. The others mean that something is missing, which only a backup can repair. */
export const REVIEWABLE: readonly AuditProblem[] = ['hash_mismatch', 'scan_changed'];

const ScanReviewDto = z.object({
  scanId: z.uuid(),
  reason: z.string(),
  markedBy: z.string(),
  markedAt: z.date(),
});

export const ReviewBody = z.object({
  scanId: z.uuid(),
  reason: z.string().trim().min(REVIEW_REASON.minLength).max(REVIEW_REASON.maxLength),
});

const AuditProblemDto = z.object({
  type: z.enum(AUDIT_PROBLEMS),
  auditId: z.number().nullable(),
  scanId: z.uuid(),
  message: z.string(),
  canBeReviewed: z.boolean(),
});

export const VerifyQuery = z.object({
  /** Checks the whole log again, instead of only what is new since the last check. */
  full: z.stringbool().default(false),
});

export const AuditVerifyDto = z.object({
  /** True when there is no problem, apart from scans an admin already reviewed. */
  valid: z.boolean(),
  entries: z.number(),
  /** Every problem that is not reviewed yet, in log order. */
  problems: z.array(AuditProblemDto),
  /** Scans an admin marked as not trusted, and that did not change since. */
  distrusted: z.array(ScanReviewDto),
  /** Scans an admin accepted after a review although their record is broken. They count as cleanings. */
  trusted: z.array(ScanReviewDto),
  /** Hash of the newest entry. It stands for the whole log up to now. */
  headHash: z.string().nullable(),
  verifiedAt: z.date(),
  /** When the whole log was last checked. A change to an older entry since then is found by the next full check. */
  fullCheckAt: z.date(),
});

export type AuditVerifyDto = z.infer<typeof AuditVerifyDto>;
export type ScanReview = z.infer<typeof ScanReviewDto>;
export type ReviewBody = z.infer<typeof ReviewBody>;
export type AuditProblem = (typeof AUDIT_PROBLEMS)[number];
