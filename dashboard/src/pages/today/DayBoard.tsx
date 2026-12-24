import type { Cleaning } from '@shared/api/types'
import { plural } from '@shared/text'
import { Link } from 'react-router-dom'
import { useStaff } from '../../api/hooks'
import { Button } from '../../components/Button'
import { buttonClass } from '../../components/buttonClass'
import { Card } from '../../components/Card'
import { EmptyState } from '../../components/EmptyState'
import { FloorSelect, OptionSelect } from '../../components/Form'
import { SegmentedControl } from '../../components/SegmentedControl'
import type { BoardFilters, BoardView } from './board'
import { PriorityList } from './PriorityList'
import { Timeline } from './Timeline'

const VIEWS = [
  { value: 'priority', label: 'Priority', icon: 'list' },
  { value: 'timeline', label: 'Timeline', icon: 'timeline' },
] as const

interface DayBoardProps {
  cleanings: Cleaning[]
  now: Date
  view: BoardView
  filters: BoardFilters
  onFilter(patch: BoardFilters): void
}

/** Every cleaning of the day, by what needs attention first or on one time axis. */
export function DayBoard({ cleanings, now, view, filters, onFilter }: DayBoardProps) {
  const staff = useStaff()
  const { floor = '', staffId = '' } = filters
  const shown = cleanings.filter((c) => (!floor || String(c.floor) === floor) && (!staffId || c.staffId === staffId))
  const clear = () => onFilter({ floor: '', staffId: '' })

  if (cleanings.length === 0) {
    return (
      <Card title="Cleaning plan">
        <EmptyState
          icon="calendar"
          title="Nothing scheduled today"
          action={
            <Link to="/schedules" className={buttonClass()}>
              Add a schedule
            </Link>
          }
        >
          Rooms show up here once a schedule is assigned.
        </EmptyState>
      </Card>
    )
  }

  return (
    <Card title="Cleaning plan" aside={<SegmentedControl label="View" options={VIEWS} value={view} onChange={(next) => onFilter({ view: next })} />}>
      <div className="flex flex-wrap items-center gap-2 px-3.5 pb-3 md:px-[21px] md:pb-[18px]">
        <FloorSelect look="small" items={cleanings} value={floor} onChange={(e) => onFilter({ floor: e.target.value })} />
        <OptionSelect
          look="small"
          aria-label="Staff"
          placeholder="All staff"
          options={staff.data}
          value={staffId}
          onChange={(e) => onFilter({ staffId: e.target.value })}
          className="max-w-37"
        />
        {(floor || staffId) && (
          <Button variant="text" onClick={clear}>
            Clear
          </Button>
        )}
        <span className="ml-auto text-xs text-fg-muted">{plural(shown.length, 'cleaning')}</span>
      </div>

      {shown.length === 0 ? (
        <EmptyState icon="calendar" title="No cleanings match" action={<Button onClick={clear}>Clear filters</Button>}>
          Try a different floor or staff member.
        </EmptyState>
      ) : view === 'priority' ? (
        <PriorityList cleanings={shown} now={now} />
      ) : (
        <Timeline cleanings={shown} now={now} />
      )}
    </Card>
  )
}
