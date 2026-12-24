import { countStates } from '@shared/cleaning'
import { useKpis } from '../api/hooks'
import type { IconName } from './icons'

export const PAGES: readonly { to: string; label: string; icon: IconName }[] = [
  { to: '/', label: 'Today', icon: 'grid' },
  { to: '/rooms', label: 'Rooms', icon: 'door' },
  { to: '/schedules', label: 'Schedules', icon: 'calendar' },
  { to: '/proof', label: 'Proof trail', icon: 'link' },
]

/** How many cleanings are overdue right now, for the badge on Today. */
export const useOverdueCount = () => countStates(useKpis().data?.today.map((cleaning) => cleaning.state) ?? [], 'overdue')
