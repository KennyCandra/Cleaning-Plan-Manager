import type { Kpis } from '@shared/api/types'
import { countStates } from '@shared/cleaning'
import { plural } from '@shared/text'
import { addDays } from '@shared/time'
import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useStaff } from '../../api/hooks'
import { Avatar } from '../../components/Avatar'
import { Icon } from '../../components/Icon'
import type { IconName } from '../../components/icons'
import { phaseOf, type Phase } from './board'
import { RosterModal } from './RosterModal'

/** The five figures share one panel. On a tablet and phone they wrap to three and two. */
export const KPI_GRID =
  'grid grid-cols-6 gap-y-[22px] rounded-panel border border-line bg-surface py-[21px] min-[900px]:grid-cols-[1.28fr_1fr_1fr_1.12fr_1fr]'
export const KPI_TILE =
  'col-span-2 flex min-w-0 flex-col gap-1.5 border-line px-[11px] text-left md:gap-2.5 md:px-4 min-[900px]:col-span-1 min-[900px]:border-r min-[900px]:px-3 2xl:px-6 not-nth-3:border-r last:border-r-0 max-[899px]:nth-[n+4]:col-span-3 max-[899px]:nth-[n+4]:border-t max-[899px]:nth-[n+4]:pt-[18px]'

interface KpiRowProps {
  kpis: Kpis
  now: Date
  onShowGroup(phase: Phase): void
  onPickStaff(staffId: string): void
}

export function KpiRow({ kpis: { day, today, missedLast7Days }, now, onShowGroup, onPickStaff }: KpiRowProps) {
  const staff = useStaff()
  const [isRosterOpen, setIsRosterOpen] = useState(false)
  const states = today.map((cleaning) => cleaning.state)
  const done = countStates(states, 'done', 'late')
  const overdue = today.filter((c) => c.state === 'overdue')
  // Everyone with at least one cleaning planned today.
  const onDuty = [...new Map(today.map((c) => [c.staffId, c.staffName]))]
    .map(([id, name]) => ({ id, name }))
    .sort((a, b) => a.name.localeCompare(b.name))

  return (
    <>
      <section aria-label="Key figures" className={KPI_GRID}>
        <button type="button" className={`group ${KPI_TILE}`} onClick={() => onShowGroup('completed')}>
          <Figure icon="check" label="Confirmed" value={done} of={today.length}>
            <span aria-hidden="true" className="hidden max-w-[136px] min-w-8 flex-1 gap-[3px] md:flex">
              {today.map(({ scheduleId }, i) => (
                <span key={scheduleId} className={`h-1.5 flex-1 rounded-xs ${i < done ? 'bg-done' : 'bg-subtle'}`} />
              ))}
            </span>
            <span className="text-xs">{countStates(states, 'late')} late</span>
          </Figure>
        </button>
        <button type="button" className={`group ${KPI_TILE}`} onClick={() => onShowGroup('attention')}>
          <Figure icon="warn" label="Overdue" value={overdue.length} isAlert={overdue.length > 0}>
            {plural(new Set(overdue.map((c) => c.roomId)).size, 'room')}
          </Figure>
        </button>
        <button type="button" className={`group ${KPI_TILE}`} onClick={() => onShowGroup('open')}>
          <Figure icon="clock" label="Due" value={countStates(states, 'due')}>
            {today.filter((c) => phaseOf(c, now) === 'open').length} open now
          </Figure>
        </button>
        <button type="button" className={`group ${KPI_TILE}`} onClick={() => setIsRosterOpen(true)}>
          <Figure icon="users" label="On duty" value={onDuty.length} of={staff.data?.length}>
            <span className="flex flex-wrap pl-1.5 min-[900px]:max-lg:hidden">
              {onDuty.map(({ id, name }) => (
                <span key={id} className="-ml-1.5">
                  <Avatar name={name} size="sm" />
                </span>
              ))}
            </span>
          </Figure>
        </button>
        <Link to={`/proof?view=overdue&from=${addDays(day, -7)}&to=${addDays(day, -1)}`} className={`group ${KPI_TILE}`}>
          <Figure icon="cross" label="Missed" value={missedLast7Days}>
            Previous 7 days
          </Figure>
        </Link>
      </section>

      {isRosterOpen && (
        <RosterModal
          people={onDuty}
          cleanings={today}
          onPick={(staffId) => {
            onPickStaff(staffId)
            setIsRosterOpen(false)
          }}
          onClose={() => setIsRosterOpen(false)}
        />
      )}
    </>
  )
}

interface FigureProps {
  icon: IconName
  label: string
  value: number
  of?: number
  isAlert?: boolean
  children: ReactNode
}

const Figure = ({ icon, label, value, of, isAlert = false, children }: FigureProps) => (
  <>
    <span className="flex items-center gap-[7px] text-xs font-semibold group-hover:text-primary group-hover:underline md:text-[13px] xl:text-sm">
      <Icon name={icon} size={17} className="max-md:hidden" />
      {label}
    </span>
    <span className={`num text-[31px] leading-[1.04] font-bold tracking-[-2px] md:text-[37px] xl:text-[44px] ${isAlert ? 'text-danger' : ''}`}>
      {value}
      {of !== undefined && <span className="text-base font-medium tracking-[-0.6px] text-fg-muted md:text-[21px]"> / {of}</span>}
    </span>
    <span className="flex min-h-[25px] items-center gap-[7px] text-[11px] text-fg-muted md:text-[13px]">{children}</span>
  </>
)
