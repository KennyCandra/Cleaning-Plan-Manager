import type { MyRoom } from '@shared/api/types';
import { isDone, type CleaningState } from '@shared/cleaning';
import { useNow } from '@shared/hooks';
import { useMemo } from 'react';

import { useMyRooms } from '@/api/hooks';
import { useQueue } from '@/sync/queue';
import { isPendingFor, type QueuedScan } from '@/sync/transitions';

/** A room on today's list, including a scan that only this phone knows about yet. */
export type TodayRoom = Omit<MyRoom, 'state'> & { state: CleaningState };

export function withPendingScan(room: MyRoom, queue: readonly QueuedScan[]): TodayRoom {
  const waiting = !isDone(room.state) && queue.find((scan) => isPendingFor(scan, room));
  return waiting ? { ...room, state: 'pending', scannedAt: waiting.scannedAt } : room;
}

/** A window can close after the list was loaded, for example while the phone is offline. */
const withClosedWindow = (room: MyRoom, now: Date): MyRoom =>
  room.state === 'due' && new Date(room.windowEnd) < now ? { ...room, state: 'overdue' } : room;

/** Today's rooms as this person sees them: the server's list plus what is still waiting on the phone. */
export function useToday() {
  const now = useNow(30_000);
  const { data, isError, refetch } = useMyRooms();
  const queue = useQueue();
  const rooms = useMemo(() => data?.map((room) => withPendingScan(withClosedWindow(room, now), queue)), [data, queue, now]);
  return { rooms, now, isError, refetch };
}
