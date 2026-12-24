import type { ChecklistItem, MyRoom, Scan, SyncResult } from '@shared/api/types';
import { localDay } from '@shared/time';

/** The steps a scan takes to the server, and the only ways from one to the next. Pure, so it is tested without a phone. */

export type ScannedRoom = Pick<MyRoom, 'scheduleId' | 'roomId' | 'name' | 'floor' | 'windowStart' | 'windowEnd'>;

interface ScanBase {
  /** Made on the phone. The server stores each id once, so sending a scan twice cannot create a duplicate. */
  scanId: string;
  userId: string;
  qrToken: string;
  /** Fixed when the code is read, however much later the scan is confirmed or sent. */
  scannedAt: string;
  /** Null when the phone was offline and had no room list to recognise the code with. */
  room: ScannedRoom | null;
  checklist: ChecklistItem[];
}

/** The checklist is still open. `photo` is a file name on this phone. */
export type DetailsScan = ScanBase & { step: 'details'; photo: string | null };
/** Ready to send: the server does not have it yet. */
export type ReadyScan = ScanBase & { step: 'scan'; photo: string | null };
/** The server has the scan, but not its photo yet. */
export type PhotoScan = ScanBase & { step: 'photo'; photo: string; confirmed: Scan };
/** The server refused the scan. */
export type RejectedScan = ScanBase & { step: 'rejected'; photo: string | null; error: string };
/** What is kept on the phone. */
export type QueuedScan = DetailsScan | ReadyScan | PhotoScan | RejectedScan;

/** `lost`: the file was gone from the phone before it could be sent. */
export type PhotoOutcome = 'none' | 'attached' | 'refused' | 'lost';
/** It has left the queue. `confirmed` is the server's copy, and its state is the one to show. */
export type SentScan = ScanBase & { step: 'sent'; photo: PhotoOutcome; confirmed: Scan };

/* ---------- What a scan is waiting for ---------- */

/** The server does not have the scan yet. One whose photo is still uploading already counts. */
export const isPending = (scan: QueuedScan): scan is DetailsScan | ReadyScan => scan.step === 'details' || scan.step === 'scan';
/** It is waiting to complete this cleaning. A schedule keeps its id every day, so the day has to match too. */
export const isPendingFor = (scan: QueuedScan, room: Pick<MyRoom, 'scheduleId' | 'windowStart'>) =>
  isPending(scan) &&
  scan.room?.scheduleId === room.scheduleId &&
  localDay(scan.room.windowStart) === localDay(room.windowStart);
/** The next sync has something to send for it. */
export const isSendable = (scan: QueuedScan): scan is ReadyScan | PhotoScan => scan.step === 'scan' || scan.step === 'photo';
/** The scan or its photo is still only on this phone, and will leave it. */
export const isUnfinished = (scan: QueuedScan) => scan.step !== 'rejected';

/* ---------- Transitions ---------- */

export const startScan = (scan: Omit<ScanBase, 'checklist'>): DetailsScan => ({ ...scan, checklist: [], step: 'details', photo: null });

export const setChecklist = (scan: QueuedScan, checklist: ChecklistItem[]): QueuedScan =>
  scan.step === 'details' ? { ...scan, checklist } : scan;

/** Allowed until the scan is sent. Afterwards the scan is returned unchanged. */
export const setPhoto = (scan: QueuedScan, photo: string | null): QueuedScan => (isPending(scan) ? { ...scan, photo } : scan);

/** Ends the checklist step: from here on the scan is sent as soon as possible. */
export const release = (scan: QueuedScan): QueuedScan => (scan.step === 'details' ? { ...scan, step: 'scan' } : scan);

/** Sorts the server's answers to one request into what stays in the queue and what has left it. */
export function applyResults(queue: readonly QueuedScan[], results: readonly SyncResult[]): { queue: QueuedScan[]; sent: SentScan[] } {
  const byId = new Map(results.map((result) => [result.scanId, result]));
  const kept: QueuedScan[] = [];
  const sent: SentScan[] = [];
  for (const scan of queue) {
    const result = byId.get(scan.scanId);
    if (!result || scan.step !== 'scan') kept.push(scan);
    else if (result.status === 'rejected') kept.push({ ...scan, step: 'rejected', error: result.error.message });
    else if (scan.photo) kept.push({ ...scan, step: 'photo', photo: scan.photo, confirmed: result.scan });
    else sent.push({ ...scan, step: 'sent', photo: 'none', confirmed: result.scan });
  }
  return { queue: kept, sent };
}

/** The photo has been dealt with, one way or the other. `confirmed` is the server's newer copy, if it sent one. */
export const finishPhoto = (scan: PhotoScan, photo: Exclude<PhotoOutcome, 'none'>, confirmed: Scan = scan.confirmed): SentScan => ({
  ...scan,
  step: 'sent',
  photo,
  confirmed,
});

/* ---------- Loading ---------- */

/** A saved scan as any version of the app wrote it. Older ones kept `error` and `confirmed` on every scan. */
type SavedScan = ScanBase & { step: string; photo?: string | null; error?: string | null; confirmed?: Scan | null };

/**
 * Brings a saved queue up to date. No scan is dropped: one whose step can't be trusted is sent again,
 * which is safe because the server stores each id once. An open checklist counts as confirmed, because
 * the app was closed on it.
 */
export function restoreQueue(saved: readonly SavedScan[]): QueuedScan[] {
  return saved.map(({ step, photo = null, error, confirmed, ...rest }): QueuedScan => {
    const base: ScanBase = { ...rest, room: rest.room ?? null, checklist: rest.checklist ?? [] };
    if (step === 'rejected') return { ...base, step, photo, error: error ?? 'The server refused it' };
    if (step === 'photo' && photo && confirmed) return { ...base, step, photo, confirmed };
    return { ...base, step: 'scan', photo };
  });
}
