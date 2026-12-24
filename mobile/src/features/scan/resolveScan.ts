import { isRejection } from '@shared/api/api';
import type { MyRoom } from '@shared/api/types';
import { cleaningWindow } from '@shared/cleaning';
import type { IconName } from '@shared/icons';
import { localClock } from '@shared/time';

import { api } from '@/api';
import { applySyncedScans, getMyRooms } from '@/api/hooks';
import { isOnline } from '@/api/queryClient';
import { sha256 } from '@/lib/sha256';
import { queue } from '@/sync/queue';
import { toNewScan } from '@/sync/sync';
import type { DetailsScan } from '@/sync/transitions';

import { withPendingScan } from '../rooms/today';

export const EXTRA_SCAN_NOTE = 'No cleaning was planned here for you right now, so it is saved as an extra one.';

/** What to tell the person when a code does not open the checklist. */
export interface ScanMessage {
  icon: IconName;
  tone: 'danger' | 'primary' | 'muted';
  title: string;
  message: string;
}

/** Either the scan is in the queue and the checklist can open, or there is something to tell. */
export type ScanResult = { scan: DetailsScan } | { message: ScanMessage };

/** Finds out which room a code belongs to and whether it confirms a cleaning now. */
export async function resolveScan(qrToken: string): Promise<ScanResult> {
  const [rooms, hash] = await Promise.all([getMyRooms(), sha256(qrToken)]);
  const windows = rooms?.filter((room) => room.qrTokenHash === hash) ?? [];
  if (windows.length > 0) return scanToday(qrToken, windows);
  if (isOnline()) return askServer(qrToken);
  if (rooms) {
    return refuse('cross', 'Not one of today’s rooms', 'You are offline, so only the rooms on today’s list can be scanned.');
  }
  // Offline without a list: the code can't be checked now, so it is kept and the server decides later.
  return { scan: queue.add(qrToken, null) };
}

const tell = (tone: ScanMessage['tone'], icon: IconName, title: string, message: string): ScanResult => ({
  message: { icon, title, message, tone },
});
/** Nothing was recorded. */
const refuse = (icon: IconName, title: string, message: string) => tell('danger', icon, title, `Nothing was recorded. ${message}`);
/** Good news: the room is done. */
const confirm = (title: string, message: string) => tell('primary', 'check', title, message);

/** The same rule as the backend: a scan belongs to the latest window that is already open. */
function scanToday(qrToken: string, windows: MyRoom[]): ScanResult {
  const now = new Date();
  const opened = windows.filter((room) => new Date(room.windowStart) <= now);
  const next = windows.find((room) => new Date(room.windowStart) > now);
  const current = opened.at(-1);

  if (!current) {
    const { name } = windows[0]!;
    return tell('muted', 'clock', `Too early for ${name}`, `Nothing was recorded. Its time window is ${cleaningWindow(windows[0]!)}. Scan it again then.`);
  }
  const { state, scannedAt, name } = withPendingScan(current, queue.mine());
  if (scannedAt) {
    const saved = state === 'pending' ? 'It is saved on this phone and waits to sync.' : 'There is nothing left to do.';
    return confirm(
      `${name} is already done`,
      `You scanned it at ${localClock(scannedAt)}. ${next ? `The next window is ${cleaningWindow(next)}.` : saved}`,
    );
  }
  return { scan: queue.add(qrToken, current) };
}

/** For a code that is not on today's list: an unknown code, someone else's room, or an unplanned visit. */
async function askServer(qrToken: string): Promise<ScanResult> {
  // Queued first, so the scan survives if the answer gets lost on the way.
  const queued = queue.add(qrToken, null);
  try {
    const scan = await api.post('/scans/', { body: toNewScan(queued) });
    queue.remove(queued.scanId);
    applySyncedScans([scan]);
    return confirm(
      `${scan.roomName} recorded`,
      scan.state === 'extra' ? EXTRA_SCAN_NOTE : 'The cleaning is confirmed.',
    );
  } catch (error) {
    // No clear answer, so the server may already have the scan. It is sent again as it is: the server
    // keeps the first copy, so a checklist filled in now would be lost.
    if (!isRejection(error)) {
      queue.release(queued.scanId);
      return tell('muted', 'cloud', 'Saved on this phone', 'The server did not confirm the scan yet. It will sync on its own.');
    }
    queue.remove(queued.scanId);
    if (error.status === 404) {
      return refuse(
        'cross',
        'This is not a room code',
        'Room codes are on the sign beside each door. If this is that sign, ask your admin for a new print: old codes stop working.',
      );
    }
    if (error.status === 403) {
      return refuse('user', 'This is not your room', `${error.message}. Ask your admin if you are covering for someone.`);
    }
    return refuse('alert', 'The scan did not go through', error.message);
  }
}
