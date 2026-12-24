import type { Cleaning } from '@shared/api/types'
import { cleaningWindow } from '@shared/cleaning'
import { Link } from 'react-router-dom'
import { Person } from '../../components/Avatar'
import { FloorPlate } from '../../components/FloorPlate'
import { Icon } from '../../components/Icon'
import { cleaningLink, groupId, phaseOf, timeHint, type Phase } from './board'
import { PhaseTag } from './PhaseTag'

type SortKey = (cleaning: Cleaning) => number

/** Overdue and open windows by when they close, later ones by when they open, finished ones newest first. */
const GROUPS: readonly { phase: Phase; label: string; className?: string; sortKey: SortKey }[] = [
  { phase: 'attention', label: 'Needs attention', className: 'bg-danger-soft/48 text-danger', sortKey: (c) => Date.parse(c.windowEnd) },
  { phase: 'open', label: 'Open now', sortKey: (c) => Date.parse(c.windowEnd) },
  { phase: 'later', label: 'Later today', sortKey: (c) => Date.parse(c.windowStart) },
  { phase: 'completed', label: 'Completed', sortKey: (c) => -Date.parse(c.scannedAt ?? c.windowEnd) },
]

export function PriorityList({ cleanings, now }: { cleanings: Cleaning[]; now: Date }) {
  return GROUPS.map(({ phase, label, className = 'bg-subtle/55', sortKey }) => {
    const items = cleanings.filter((c) => phaseOf(c, now) === phase).sort((a, b) => sortKey(a) - sortKey(b))
    if (items.length === 0) return null
    return (
      <section key={phase} id={groupId(phase)} aria-label={label} tabIndex={-1} className="scroll-mt-5 outline-none">
        <h3 className={`flex items-center gap-2 border-y border-line px-3.5 py-2.5 md:px-[21px] ${className}`}>
          <span className="caps">{label}</span>
          <span className="num text-[13px] font-semibold">· {items.length}</span>
        </h3>
        <ul className="divide-y divide-line">
          {items.map((cleaning) => (
            <li key={cleaning.scheduleId}>
              <JobRow cleaning={cleaning} now={now} />
            </li>
          ))}
        </ul>
      </section>
    )
  })
}

function JobRow({ cleaning, now }: { cleaning: Cleaning; now: Date }) {
  return (
    <Link
      to={cleaningLink(cleaning)}
      className="grid min-h-21 grid-cols-[minmax(0,1fr)_auto_16px] items-center gap-x-1.5 gap-y-1 p-3 -outline-offset-3 hover:bg-primary-soft/45 md:grid-cols-[minmax(0,1.38fr)_minmax(0,1fr)_132px_16px] md:gap-3 md:px-4 2xl:px-5"
    >
      <span className="flex min-w-0 items-center gap-3">
        <FloorPlate floor={cleaning.floor} />
        <span className="min-w-0">
          <span className="block text-sm font-semibold tracking-[-0.35px] wrap-anywhere md:text-[15px]">{cleaning.roomName}</span>
          <span className="num block text-[13px] text-fg-muted">{cleaningWindow(cleaning)}</span>
        </span>
      </span>
      <span className="row-start-2 pl-[55px] text-xs text-fg-muted md:hidden">{cleaning.staffName}</span>
      <span className="hidden text-[13px] font-medium md:block">
        <Person name={cleaning.staffName} />
      </span>
      <span className="row-span-2 flex flex-col items-end gap-[3px] text-right text-[11px] text-fg-muted md:row-span-1 md:text-xs">
        <PhaseTag cleaning={cleaning} now={now} />
        {timeHint(cleaning, now)}
      </span>
      <Icon name="chevronRight" size={16} className="row-span-2 md:row-span-1" />
    </Link>
  )
}
