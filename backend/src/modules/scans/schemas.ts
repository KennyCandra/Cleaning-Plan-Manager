import { MAX_SYNC_BATCH } from '../../../../shared/api/limits';
import { z } from 'zod';
import { DateRangeQuery, ErrorResponse, fromBeforeTo, PaginationQuery } from '../../lib/schemas';

const ChecklistItem = z.object({ label: z.string().trim().min(1).max(120), done: z.boolean() });

export const CreateScanBody = z.object({
  /** UUID generated on the phone. Sending the same one again returns the existing scan. */
  scanId: z.uuid(),
  /** Generous limit: an unrelated QR code scanned offline must fail alone, not the whole batch. */
  qrToken: z.string().min(1).max(5000),
  scannedAt: z.iso.datetime({ offset: true }).pipe(z.coerce.date()),
  checklist: z.array(ChecklistItem).max(30).default([]),
});

export const SyncScansBody = z.object({ scans: z.array(CreateScanBody).min(1).max(MAX_SYNC_BATCH) });

export const ScanDto = z.object({
  id: z.uuid(),
  roomId: z.uuid(),
  roomName: z.string(),
  floor: z.number(),
  staffId: z.uuid(),
  staffName: z.string(),
  scannedAt: z.date(),
  syncedAt: z.date(),
  /** Reached the server over 5 minutes after the phone's timestamp: made offline, or a wrong phone clock. */
  isDelayedSync: z.boolean(),
  /** `done` or `late`: the planned cleaning it completed. `extra`: it completed none, for example made before the window opened. */
  state: z.enum(['done', 'late', 'extra']),
  /** The planned window this scan completed; null for an `extra` scan. */
  windowStart: z.date().nullable(),
  windowEnd: z.date().nullable(),
  checklist: z.array(ChecklistItem),
  photoUrl: z.string().nullable(),
  /** Number and hash of the scan's entry in the audit log. */
  auditId: z.number(),
  auditHash: z.string(),
});

/** One result per sent scan, in the same order. The app can drop all of them from its queue. */
export const SyncScansResponse = z.object({
  results: z.array(
    z.discriminatedUnion('status', [
      z.object({ scanId: z.uuid(), status: z.enum(['created', 'duplicate']), scan: ScanDto }),
      z.object({ scanId: z.uuid(), status: z.literal('rejected'), error: ErrorResponse }),
    ]),
  ),
});

export const AllScansQuery = PaginationQuery.extend(DateRangeQuery.shape)
  .extend({ roomId: z.uuid().optional(), staffId: z.uuid().optional() })
  .refine(...fromBeforeTo);

export type CreateScanBody = z.infer<typeof CreateScanBody>;
export type ScanDto = z.infer<typeof ScanDto>;
export type SyncScansResponse = z.infer<typeof SyncScansResponse>;
export type AllScansQuery = z.infer<typeof AllScansQuery>;
