import type { Scan } from '@shared/api/types';
import { cleaningWindow, type CleaningState } from '@shared/cleaning';
import { addDays, formatDayShort, localDay } from '@shared/time';

import { isPending, type QueuedScan } from '@/sync/transitions';

/** One line of the history, from the server or still on this phone. */
export interface HistoryEntry {
  id: string;
  scannedAt: string;
  name: string;
  /** "Floor 1 · 08:00 to 10:00" */
  place: string;
  state: CleaningState;
  hasPhoto: boolean;
}

export interface HistoryDay {
  day: string;
  title: string;
  entries: HistoryEntry[];
}

const place = (floor: number, windowStart: string | null, windowEnd: string | null) =>
  `Floor ${floor} · ${windowStart && windowEnd ? cleaningWindow({ windowStart, windowEnd }) : 'not planned'}`;

const fromServer = (scan: Scan): HistoryEntry => ({
  id: scan.id,
  scannedAt: scan.scannedAt,
  name: scan.roomName,
  place: place(scan.floor, scan.windowStart, scan.windowEnd),
  state: scan.state,
  hasPhoto: scan.photoUrl !== null,
});

const fromQueue = ({ scanId, scannedAt, room, photo }: QueuedScan): HistoryEntry => ({
  id: scanId,
  scannedAt,
  name: room?.name ?? 'Scanned room',
  place: room ? place(room.floor, room.windowStart, room.windowEnd) : 'Checked once you are online',
  state: 'pending',
  hasPhoto: photo !== null,
});

function dayTitle(day: string): string {
  const today = localDay();
  return day === today ? 'Today' : day === addDays(today, -1) ? 'Yesterday' : formatDayShort(day);
}

/** Newest day first. A scan that the server already has is never listed twice. */
export function toHistory(scans: readonly Scan[], queue: readonly QueuedScan[]): HistoryDay[] {
  const synced = new Set(scans.map((scan) => scan.id));
  const waiting = queue.filter((scan) => isPending(scan) && !synced.has(scan.scanId));
  const entries = [...waiting.map(fromQueue), ...scans.map(fromServer)].sort(
    (a, b) => Date.parse(b.scannedAt) - Date.parse(a.scannedAt),
  );
  const days = [...new Set(entries.map((entry) => localDay(entry.scannedAt)))];
  return days.map((day) => ({
    day,
    title: dayTitle(day),
    entries: entries.filter((entry) => localDay(entry.scannedAt) === day),
  }));
}
