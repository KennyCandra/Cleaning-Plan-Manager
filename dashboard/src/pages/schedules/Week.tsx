import type { Schedule } from '@shared/api/types'
import { formatFrequency } from '@shared/cleaning'
import { WEEKDAYS } from '@shared/time'
import { Icon } from '../../components/Icon'

const GRID = 'grid grid-cols-[repeat(7,22px)] gap-1.5 text-center text-[11px]'

/** Seven boxes, Sunday first: ticked on the days the schedule runs, dashed while it is paused. */
export const Week = ({ schedule: { weekdays, isActive } }: { schedule: Schedule }) => (
  <div role="img" aria-label={formatFrequency(weekdays)} className={GRID}>
    {WEEKDAYS.map((name, day) => {
      const isOn = weekdays.includes(day)
      const look = !isOn ? 'bg-subtle text-fg-muted' : isActive ? 'bg-primary text-on-primary' : 'border border-dashed border-line-strong text-fg-muted'
      return (
        <span key={name} title={name} className={`grid h-[22px] place-items-center rounded-md ${look}`}>
          {isOn ? <Icon name="tick" size={14} /> : '·'}
        </span>
      )
    })}
  </div>
)

/** Names the boxes above a column of weeks. */
export const WeekHeading = () => (
  <>
    <span className="sr-only">Repeat</span>
    <span aria-hidden="true" className={GRID}>
      {WEEKDAYS.map((name) => (
        <span key={name}>{name.slice(0, 2)}</span>
      ))}
    </span>
  </>
)
