import type { ChecklistItem, Scan, SyncResult } from '@shared/api/types';
import { useStore } from '@shared/hooks';
import { createStore } from '@shared/store';
import { randomUUID } from 'expo-crypto';
import { useMemo } from 'react';

import { sessionStore, useSession } from '@/auth/sessionStore';
import { createPersistentStore } from '@/lib/persistentStore';
import { photoFiles } from '@/lib/storage';

import {
  applyResults,
  finishPhoto,
  release,
  restoreQueue,
  setChecklist,
  setPhoto,
  startScan,
  type DetailsScan,
  type PhotoOutcome,
  type PhotoScan,
  type QueuedScan,
  type ScannedRoom,
  type SentScan,
} from './transitions';

const store = createPersistentStore<QueuedScan[]>('scan-queue', []);
/** Scans that left the queue since the app started, so their confirmation can still show them. Not saved. */
const sent = createStore<Record<string, SentScan>>({});

if (store.get().length > 0) store.set(restoreQueue(store.get()));

const find = (scanId: string) => store.get().find((scan) => scan.scanId === scanId);

function change(scanId: string, transition: (scan: QueuedScan) => QueuedScan): void {
  store.set(store.get().map((scan) => (scan.scanId === scanId ? transition(scan) : scan)));
}

const remember = (scans: SentScan[]) => sent.set({ ...sent.get(), ...Object.fromEntries(scans.map((scan) => [scan.scanId, scan])) });

/** The queue on this phone: applies the steps in `transitions.ts`, saves them and looks after the photo files. */
export const queue = {
  /** Scans stay on the phone after signing out, so each person only ever sees and sends their own. */
  mine: () => store.get().filter((scan) => scan.userId === sessionStore.get()?.user.id),

  /** Saves a scan the moment its code is read, before anything else can go wrong. */
  add(qrToken: string, room: ScannedRoom | null): DetailsScan {
    const scan = startScan({
      scanId: randomUUID(),
      userId: sessionStore.get()?.user.id ?? '',
      qrToken,
      scannedAt: new Date().toISOString(),
      room,
    });
    store.set([...store.get(), scan]);
    return scan;
  },

  setChecklist: (scanId: string, checklist: ChecklistItem[]) => change(scanId, (scan) => setChecklist(scan, checklist)),

  /** Replaces or removes the photo, together with its file. A photo that comes too late is thrown away. */
  setPhoto(scanId: string, photo: string | null): void {
    const previous = find(scanId)?.photo ?? null;
    change(scanId, (scan) => setPhoto(scan, photo));
    const current = find(scanId)?.photo ?? null;
    for (const file of [previous, photo]) if (file && file !== current) photoFiles.remove(file);
  },

  release(scanId: string): void {
    if (find(scanId)?.step === 'details') change(scanId, release);
  },

  /** Takes in the server's answers to one request, in one write. */
  applyResults(results: SyncResult[]): void {
    const next = applyResults(store.get(), results);
    remember(next.sent);
    store.set(next.queue);
  },

  finishPhoto(scan: PhotoScan, outcome: Exclude<PhotoOutcome, 'none'>, confirmed?: Scan): void {
    remember([finishPhoto(scan, outcome, confirmed)]);
    queue.remove(scan.scanId);
  },

  remove(scanId: string): void {
    const photo = find(scanId)?.photo;
    store.set(store.get().filter((scan) => scan.scanId !== scanId));
    if (photo) photoFiles.remove(photo);
  },
};

export function useQueue(): QueuedScan[] {
  const scans = useStore(store);
  const userId = useSession()?.user.id;
  return useMemo(() => scans.filter((scan) => scan.userId === userId), [scans, userId]);
}

/** A scan in the queue, or one that left it since the app started. */
export function useQueuedScan(scanId: string): QueuedScan | SentScan | undefined {
  const queued = useStore(store).find((scan) => scan.scanId === scanId);
  const finished = useStore(sent)[scanId];
  return queued ?? finished;
}
