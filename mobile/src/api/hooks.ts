import { isNetworkError } from '@shared/api/api';
import type { AuthResponse, LoginBody, MyRoom, RegisterBody, Scan } from '@shared/api/types';
import { isDone } from '@shared/cleaning';
import { localDay } from '@shared/time';
import { useInfiniteQuery, useMutation, useQuery } from '@tanstack/react-query';

import { sessionStore } from '@/auth/sessionStore';
import { jsonFile } from '@/lib/storage';

import { api } from './index';
import { queryClient } from './queryClient';

/** The room list belongs to one day, so yesterday's is never shown as today's. */
const queryKeys = {
  rooms: () => ['rooms', localDay()],
  scans: ['scans'],
} as const;

const HISTORY_PAGE_SIZE = 20;
const ROOMS_REFRESH_MS = 60_000;

/* ---------- Auth ---------- */

async function startSession({ user, session }: AuthResponse): Promise<void> {
  if (session) await sessionStore.set({ user, tokens: session });
}

export const useSignIn = () =>
  useMutation({
    mutationFn: (body: LoginBody) => api.post('/auth/login', { body }),
    onSuccess: startSession,
  });

/** Resolves with `session: null` when the account still needs email confirmation. */
export const useRegister = () =>
  useMutation({
    mutationFn: (body: RegisterBody) => api.post('/auth/register', { body }),
    onSuccess: startSession,
  });

export const useForgotPassword = () =>
  useMutation({ mutationFn: (email: string) => api.post('/auth/forgot-password', { body: { email } }) });

/* ---------- Rooms ---------- */

/** The last room list, so the app still knows today's rooms when it is opened offline. */
const savedRooms = jsonFile<{ userId: string; day: string; rooms: MyRoom[] } | null>('rooms', null);

async function fetchMyRooms(): Promise<MyRoom[]> {
  const userId = sessionStore.get()?.user.id ?? '';
  const day = localDay();
  try {
    const rooms = await api.get('/rooms/my');
    savedRooms.write({ userId, day, rooms });
    return rooms;
  } catch (error) {
    const saved = savedRooms.read();
    if (isNetworkError(error) && saved?.userId === userId && saved.day === day) return saved.rooms;
    throw error;
  }
}

export const useMyRooms = () =>
  useQuery({ queryKey: queryKeys.rooms(), queryFn: fetchMyRooms, refetchInterval: ROOMS_REFRESH_MS });

/** Today's rooms outside React. Undefined when there is neither a server nor a saved copy. */
export const getMyRooms = () =>
  queryClient
    .fetchQuery({ queryKey: queryKeys.rooms(), queryFn: fetchMyRooms, staleTime: ROOMS_REFRESH_MS, retry: false })
    .catch(() => undefined);

/* ---------- Scans ---------- */

export const useScanHistory = () =>
  useInfiniteQuery({
    queryKey: queryKeys.scans,
    queryFn: ({ pageParam }) => api.get('/scans/my', { query: { page: pageParam, pageSize: HISTORY_PAGE_SIZE } }),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < last.totalPages ? last.page + 1 : undefined),
  });

/** Shows scans the server accepted at once, then refetches everything they change. */
export function applySyncedScans(scans: readonly Scan[]): void {
  if (scans.length === 0) return;
  queryClient.setQueryData<MyRoom[]>(queryKeys.rooms(), (rooms) =>
    rooms?.map((room) => {
      const scan = scans.find((s) => s.state !== 'extra' && s.roomId === room.roomId && s.windowStart === room.windowStart);
      return scan && scan.state !== 'extra' && !isDone(room.state) ? { ...room, state: scan.state, scannedAt: scan.scannedAt } : room;
    }),
  );
  void queryClient.invalidateQueries({ queryKey: queryKeys.rooms() });
  void queryClient.invalidateQueries({ queryKey: queryKeys.scans });
}
