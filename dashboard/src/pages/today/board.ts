import type { Cleaning } from '@shared/api/types'
import { isDone } from '@shared/cleaning'
import { localClock, spanBetween } from '@shared/time'
import type { UrlFilters } from '../../lib/searchParams'

/** The plan with the scan feed beside it, or under it on a narrow screen. */
export const TODAY_GRID = 'grid items-start gap-[18px] lg:grid-cols-[minmax(0,1fr)_300px] 2xl:grid-cols-[minmax(0,1fr)_356px] 2xl:gap-6'

export const BOARD_FILTER_KEYS = ['view', 'floor', 'staffId'] as const
export type BoardFilters = UrlFilters<(typeof BOARD_FILTER_KEYS)[number]>

export const BOARD_VIEWS = ['priority', 'timeline'] as const
export type BoardView = (typeof BOARD_VIEWS)[number]

/** Where a cleaning stands in the day. The API's `due` is split by whether its window has opened. */
export type Phase = 'attention' | 'open' | 'later' | 'completed'

export function phaseOf(cleaning: Cleaning, now: Date): Phase {
  if (isDone(cleaning.state)) return 'completed'
  if (cleaning.state !== 'due') return 'attention'
  return Date.parse(cleaning.windowStart) <= now.getTime() ? 'open' : 'later'
}

export const groupId = (phase: Phase) => `group-${phase}`

/** "Closes in 48 min": what matters about the cleaning right now. */
export function timeHint(cleaning: Cleaning, now: Date): string {
  switch (phaseOf(cleaning, now)) {
    case 'attention':
      return `${spanBetween(cleaning.windowEnd, now)} overdue`
    case 'open':
      return `Closes in ${spanBetween(now, cleaning.windowEnd)}`
    case 'later':
      return `Opens at ${localClock(cleaning.windowStart)}`
    case 'completed':
      return cleaning.scannedAt ? `Scanned ${localClock(cleaning.scannedAt)}` : ''
  }
}

/** Finished cleanings lead to their scan, the others to the room's schedule. */
export const cleaningLink = ({ state, roomId, day }: Cleaning) =>
  isDone(state) ? `/proof?roomId=${roomId}&from=${day}&to=${day}` : `/schedules?room=${roomId}`
