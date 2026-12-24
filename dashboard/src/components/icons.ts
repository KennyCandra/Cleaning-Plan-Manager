import { ICONS as SHARED_ICONS } from '@shared/icons'

/** The shared icon set, plus the ones only the dashboard draws. */
export const ICONS = {
  ...SHARED_ICONS,
  arrow: 'M4 12h16m-6-6 6 6-6 6',
  menu: 'M3 6h18M3 12h18M3 18h18',
  minus: 'M5 12h14',
  pause: 'M6 4h3v16H6zM15 4h3v16h-3z',
  shield: 'm12 2 9 4v5q-1 7-9 11-8-4-9-11V6Z M8 12l3 3 5-6',
  timeline: 'M3 4v16h18M7 6h5v2H7zM12 12h8v2h-8z',
  users: 'M15 20v-1a6 6 0 0 0-12 0v1M9 4a3.6 3.6 0 1 0 .1 0M16 4a3.6 3.6 0 0 1 0 7M17 14a6 6 0 0 1 4 6',
} as const

export type IconName = keyof typeof ICONS
