import { floorsOf } from '@shared/cleaning'
import { plural } from '@shared/text'
import { TIME_ZONE_CITY } from '@shared/time'
import { Link } from 'react-router-dom'
import { useRooms, useStaff } from '../api/hooks'
import { Button } from '../components/Button'
import { buttonClass } from '../components/buttonClass'
import { Card } from '../components/Card'
import { EmptyState, ErrorState } from '../components/EmptyState'
import { FloorSelect, OptionSelect, SearchField } from '../components/Form'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { activeSchedules, matchesRoom } from '../lib/rooms'
import { useUrlFilters } from '../lib/searchParams'
import { RoomInspector } from './schedules/RoomInspector'
import { SchedulesTable } from './schedules/SchedulesTable'

const FILTER_KEYS = ['search', 'floor', 'staffId', 'room'] as const

/** Who cleans each room and when, and the QR codes. The rooms themselves are created and edited on the Rooms page. */
export function Schedules() {
  const rooms = useRooms()
  const staff = useStaff()
  const [filters, setFilters] = useUrlFilters(FILTER_KEYS)

  const all = rooms.data ?? []
  const isEmpty = rooms.data?.length === 0
  const schedules = all.flatMap((room) => activeSchedules(room))
  const visible = all.filter(
    (room) =>
      matchesRoom(room, filters) && (!filters.staffId || activeSchedules(room).some((s) => s.assignedTo.id === filters.staffId)),
  )
  const isFiltered = Boolean(filters.search || filters.floor || filters.staffId)
  const clear = () => setFilters({ search: '', floor: '', staffId: '' })
  // The open room is in the URL, so other pages can link straight to it.
  const selected = all.find((room) => room.id === filters.room)
  const open = (roomId?: string) => setFilters({ room: roomId })

  return (
    <>
      <PageHeader
        title="Schedules"
        subtitle={
          rooms.data && !isEmpty
            ? `${plural(schedules.length, 'active schedule')} on ${plural(floorsOf(all).length, 'floor')}, ${TIME_ZONE_CITY} time`
            : 'Who cleans each room, and when'
        }
        actions={
          all.length > 0 && (
            <Link to="/rooms/print" className={buttonClass()}>
              <Icon name="print" />
              Print QR codes
            </Link>
          )
        }
      />

      {!rooms.isError && !isEmpty && (
        <div className="flex flex-wrap items-center gap-1.5 md:gap-2.5">
          <SearchField label="Search rooms" value={filters.search ?? ''} onChange={(value) => setFilters({ search: value })} />
          <FloorSelect look="filter" items={all} value={filters.floor ?? ''} onChange={(e) => setFilters({ floor: e.target.value })} className="max-md:flex-1" />
          <OptionSelect
            look="filter"
            aria-label="Staff"
            placeholder="All staff"
            options={staff.data}
            value={filters.staffId ?? ''}
            onChange={(e) => setFilters({ staffId: e.target.value })}
            className="max-md:flex-1"
          />
          {isFiltered && (
            <Button variant="text" onClick={clear}>
              Clear filters
            </Button>
          )}
        </div>
      )}

      <div className="flex items-start gap-5">
        <Card className="flex-1">
          {rooms.isError ? (
            <ErrorState title="The rooms did not load" error={rooms.error} onRetry={rooms.refetch} />
          ) : isEmpty ? (
            <EmptyState
              icon="door"
              title="No rooms yet"
              action={
                <Link to="/rooms" className={buttonClass('primary')}>
                  Go to Rooms
                </Link>
              }
            >
              Create a room first, then add its schedule and assign someone.
            </EmptyState>
          ) : rooms.data && visible.length === 0 ? (
            <EmptyState icon="search" title="No rooms match" action={<Button onClick={clear}>Clear filters</Button>}>
              Try another name, floor or person.
            </EmptyState>
          ) : (
            <SchedulesTable rooms={rooms.data && visible} selectedId={selected?.id} onOpen={open} />
          )}
        </Card>
        {selected && <RoomInspector key={selected.id} room={selected} onClose={() => open()} />}
      </div>
    </>
  )
}
