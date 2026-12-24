import { isRejection } from '@shared/api/api';
import { MAX_SYNC_BATCH } from '@shared/api/limits';
import type { NewScan } from '@shared/api/types';
import { useEffect } from 'react';
import { AppState } from 'react-native';

import { api } from '@/api';
import { applySyncedScans } from '@/api/hooks';
import { isOnline, useIsOnline } from '@/api/queryClient';
import { createPersistentStore } from '@/lib/persistentStore';
import { photoFiles } from '@/lib/storage';

import { queue, useQueue } from './queue';
import { isSendable, type PhotoScan, type QueuedScan, type ReadyScan } from './transitions';

const RETRY_MS = 30_000;

export const lastSyncAt = createPersistentStore<string | null>('last-sync', null);

export const toNewScan = ({ scanId, qrToken, scannedAt, checklist }: QueuedScan): NewScan => ({
  scanId,
  qrToken,
  scannedAt,
  checklist,
});

async function sendScans(scans: ReadyScan[]): Promise<void> {
  const { results } = await api.post('/scans/sync', { body: { scans: scans.map(toNewScan) } });
  applySyncedScans(results.flatMap((result) => (result.status === 'rejected' ? [] : result.scan)));
  queue.applyResults(results);
  lastSyncAt.set(new Date().toISOString());
}

async function sendPhoto(queued: PhotoScan): Promise<void> {
  const file = photoFiles.get(queued.photo);
  if (!file.exists) return queue.finishPhoto(queued, 'lost');
  const form = new FormData();
  // Expo's fetch only uploads Blob-like files, which expo-file-system's File is.
  form.append('file', file);
  try {
    const scan = await api.upload('/scans/{id}/photo', form, { id: queued.scanId });
    applySyncedScans([scan]);
    queue.finishPhoto(queued, 'attached', scan);
  } catch (error) {
    // Only a photo the server refused is let go; the scan itself is safe. After anything else, such as
    // an outage or an expired session, it stays in the queue.
    if (!isRejection(error)) throw error;
    queue.finishPhoto(queued, 'refused');
  }
}

let running: Promise<void> | null = null;

async function run(): Promise<void> {
  try {
    // The queue is read again after every request, so a scan made meanwhile is sent too.
    for (;;) {
      const mine = queue.mine();
      const scans = mine.filter((scan) => scan.step === 'scan').slice(0, MAX_SYNC_BATCH);
      const photo = mine.find((scan) => scan.step === 'photo');
      if (scans.length > 0) await sendScans(scans);
      else if (photo) await sendPhoto(photo);
      else return;
    }
  } catch {
    // Everything unsent is still in the queue, and useAutoSync tries again.
  }
}

/** Sends everything that is waiting. Safe to call at any time: calls made together share one run. */
export function syncQueue(): Promise<void> {
  if (!isOnline()) return Promise.resolve();
  // Cleared here, not inside run(): with nothing to send, run() ends before `running` is even assigned,
  // and the finished run would then block every later sync.
  running ??= run().finally(() => {
    running = null;
  });
  return running;
}

/** Syncs on launch, when the connection or the app comes back, and every 30 seconds while scans wait. */
export function useAutoSync(): void {
  const online = useIsOnline();
  const hasWork = useQueue().some(isSendable);

  useEffect(() => {
    if (!online || !hasWork) return;
    void syncQueue();
    const retry = setInterval(syncQueue, RETRY_MS);
    const foreground = AppState.addEventListener('change', (state) => {
      if (state === 'active') void syncQueue();
    });
    return () => {
      clearInterval(retry);
      foreground.remove();
    };
  }, [online, hasWork]);
}
