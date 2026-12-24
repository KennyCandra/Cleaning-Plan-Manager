import type { Room, Schedule } from '@shared/api/types'
import { floorsOf, formatWeekdays, isDaily } from '@shared/cleaning'
import { plural } from '@shared/text'
import { formatWindow } from '@shared/time'
import { Person } from '../../components/Avatar'
import { Icon } from '../../components/Icon'
import { TableSkeleton } from '../../components/Skeleton'
import { FloorRow, Table, type Column } from '../../components/Table'
import { PausedTag } from '../../components/Tag'
import { Week, WeekHeading } from './Week'

/** Shorter than `formatFrequency`, for a narrow column. */
const repeatText = (weekdays: number[]) => (isDaily(weekdays) ? 'Daily' : formatWeekdays(weekdays))

const SKELETON = ['h-4 w-32', 'h-4 w-28', 'h-8 w-36', 'h-[22px] w-48', 'h-4 w-4']

/** The boxes of the week need a wide table; otherwise the days are written out. */
const WIDE = { week: 'max-lg:hidden', repeat: 'lg:hidden' }
/** With a room open beside the list, which only happens from 2xl. */
const NARROW = { week: 'max-lg:hidden 2xl:hidden', repeat: 'lg:max-2xl:hidden' }
type Layout = typeof WIDE

const columns = ({ week, repeat }: Layout): Column[] => [
  { heading: 'Room' },
  { heading: 'Time window' },
  { heading: 'Assigned to', className: 'max-md:hidden' },
  {
    heading: (
      <>
        <span className={week}>
          <WeekHeading />
        </span>
        <span className={repeat}>Repeat</span>
      </>
    ),
    className: 'max-md:hidden',
  },
  { className: 'max-[900px]:hidden' },
]

interface SchedulesTableProps {
  /** `undefined` while loading. */
  rooms: Room[] | undefined
  /** The room whose details are open. */
  selectedId?: string
  onOpen(roomId: string): void
}

/** One row for every schedule, and one for a room without any, floor by floor. */
export function SchedulesTable({ rooms, selectedId, onOpen }: SchedulesTableProps) {
  const layout = selectedId ? NARROW : WIDE
  return (
    <Table caption="Rooms and their schedules" columns={columns(layout)}>
      {rooms ? (
        floorsOf(rooms).map((floor) => {
          const onFloor = rooms.filter((room) => room.floor === floor)
          return (
            <tbody key={floor}>
              <FloorRow floor={floor} note={plural(onFloor.length, 'room')} columns={5} />
              {onFloor.flatMap((room) =>
                (room.schedules.length ? room.schedules : [undefined]).map((schedule, i) => (
                  <ScheduleRow
                    key={schedule?.id ?? room.id}
                    room={room}
                    schedule={schedule}
                    position={i + 1}
                    isSelected={room.id === selectedId}
                    layout={layout}
                    onOpen={() => onOpen(room.id)}
                  />
                )),
              )}
            </tbody>
          )
        })
      ) : (
        <TableSkeleton columns={SKELETON} />
      )}
    </Table>
  )
}

interface ScheduleRowProps {
  room: Room
  schedule: Schedule | undefined
  /** Tells the schedules of one room apart. */
  position: number
  isSelected: boolean
  layout: Layout
  onOpen(): void
}

function ScheduleRow({ room, schedule, position, isSelected, layout, onOpen }: ScheduleRowProps) {
  return (
    <tr onClick={onOpen} data-selected={isSelected || undefined} className="cursor-pointer not-data-selected:hover:bg-primary-soft/45">
      <th scope="row" className="max-w-[300px] min-w-30">
        {/* The whole row opens the room; the button is what keyboard and screen reader users reach. */}
        <button type="button" aria-expanded={isSelected} className="rounded-sm text-left text-sm font-semibold wrap-anywhere hover:text-primary">
          {room.name}
          {position > 1 && <span className="text-[13px] font-medium text-fg-muted"> · {position}</span>}
        </button>
        {schedule && <span className="mt-0.5 block text-xs font-normal text-fg-muted md:hidden">{schedule.assignedTo.name}</span>}
      </th>
      {schedule ? (
        <>
          <td>
            <span className="num text-sm font-semibold whitespace-nowrap">{formatWindow(schedule.windowStart, schedule.windowEnd)}</span>
            <span className="mt-0.5 block text-xs text-fg-muted md:hidden">{repeatText(schedule.weekdays)}</span>
            {!schedule.isActive && (
              <div className="mt-1">
                <PausedTag />
              </div>
            )}
          </td>
          <td className="max-md:hidden">
            <Person name={schedule.assignedTo.name} />
          </td>
          <td className="max-md:hidden">
            <div className={layout.week}>
              <Week schedule={schedule} />
            </div>
            <span className={`text-fg-muted ${layout.repeat}`}>{repeatText(schedule.weekdays)}</span>
          </td>
        </>
      ) : (
        <td colSpan={3} className="text-fg-muted">
          {room.isActive ? 'No schedule yet' : 'Room paused'}
        </td>
      )}
      <td className="max-[900px]:hidden">
        <Icon name="chevronRight" size={16} className="ml-auto" />
      </td>
    </tr>
  )
}
