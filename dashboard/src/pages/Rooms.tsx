import type { Room } from '@shared/api/types'
import { floorsOf } from '@shared/cleaning'
import { plural } from '@shared/text'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useRooms } from '../api/hooks'
import { Button } from '../components/Button'
import { buttonClass } from '../components/buttonClass'
import { Card } from '../components/Card'
import { EmptyState, ErrorState } from '../components/EmptyState'
import { FloorSelect, SearchField } from '../components/Form'
import { Icon } from '../components/Icon'
import { PageHeader } from '../components/PageHeader'
import { TableSkeleton } from '../components/Skeleton'
import { FloorRow, Table } from '../components/Table'
import { PausedTag, Tag } from '../components/Tag'
import { activeSchedules, matchesRoom } from '../lib/rooms'
import { useUrlFilters } from '../lib/searchParams'
import { RoomModal } from './rooms/RoomModal'

const FILTER_KEYS = ['search', 'floor', 'edit'] as const
const COLUMNS = [
  { heading: 'Room' },
  { heading: 'Schedules', className: 'max-md:hidden' },
  { heading: 'Status', className: 'max-md:hidden' },
  { heading: 'Actions', className: 'text-right!' },
] as const
const SKELETON = ['h-4 w-32', 'h-4 w-16', 'h-6 w-18', 'ml-auto h-8 w-40']

/** Creates and edits the rooms themselves. Who cleans them, and when, is on Schedules. */
export function Rooms() {
  const rooms = useRooms()
  const [filters, setFilters] = useUrlFilters(FILTER_KEYS)
  const [isCreating, setIsCreating] = useState(false)

  const all = rooms.data ?? []
  const isEmpty = rooms.data?.length === 0
  const visible = all.filter((room) => matchesRoom(room, filters))
  // The room being edited is in the URL, so Schedules can link straight to it.
  const edited = all.find((room) => room.id === filters.edit)
  const isFiltered = Boolean(filters.search || filters.floor)
  const clear = () => setFilters({ search: '', floor: '' })

  const newRoom = (
    <Button variant="primary" onClick={() => setIsCreating(true)}>
      <Icon name="plus" />
      New room
    </Button>
  )

  return (
    <>
      <PageHeader
        title="Rooms"
        subtitle={
          rooms.data && !isEmpty
            ? `${plural(all.length, 'room')} across ${plural(floorsOf(all).length, 'floor')}`
            : 'Create and edit the rooms to clean'
        }
        actions={newRoom}
      />

      {!rooms.isError && !isEmpty && (
        <div className="flex flex-wrap items-center gap-1.5 md:gap-2.5">
          <SearchField label="Search rooms" value={filters.search ?? ''} onChange={(value) => setFilters({ search: value })} />
          <FloorSelect look="filter" items={all} value={filters.floor ?? ''} onChange={(e) => setFilters({ floor: e.target.value })} className="max-md:flex-1" />
          {isFiltered && (
            <Button variant="text" onClick={clear}>
              Clear filters
            </Button>
          )}
        </div>
      )}

      <Card>
        {rooms.isError ? (
          <ErrorState title="The rooms did not load" error={rooms.error} onRetry={rooms.refetch} />
        ) : isEmpty ? (
          <EmptyState icon="door" title="Add your first room" action={newRoom}>
            Each room gets its own QR code. Print it, put it by the door, then add a schedule and assign someone.
          </EmptyState>
        ) : rooms.data && visible.length === 0 ? (
          <EmptyState icon="search" title="No rooms match" action={<Button onClick={clear}>Clear filters</Button>}>
            Try another name or floor.
          </EmptyState>
        ) : (
          <Table caption="Rooms" columns={COLUMNS}>
            {rooms.data ? (
              floorsOf(visible).map((floor) => {
                const onFloor = visible.filter((room) => room.floor === floor)
                return (
                  <tbody key={floor}>
                    <FloorRow floor={floor} note={plural(onFloor.length, 'room')} columns={COLUMNS.length} />
                    {onFloor.map((room) => (
                      <RoomRow key={room.id} room={room} onEdit={() => setFilters({ edit: room.id })} />
                    ))}
                  </tbody>
                )
              })
            ) : (
              <TableSkeleton columns={SKELETON} />
            )}
          </Table>
        )}
      </Card>

      {isCreating && <RoomModal onClose={() => setIsCreating(false)} />}
      {edited && <RoomModal key={edited.id} room={edited} onClose={() => setFilters({ edit: '' })} />}
    </>
  )
}

function RoomRow({ room, onEdit }: { room: Room; onEdit(): void }) {
  const count = activeSchedules(room).length
  const schedules = count ? `${count} active` : 'No active schedule'
  const status = room.isActive ? (
    <Tag tone="good" icon="check">
      Active
    </Tag>
  ) : (
    <PausedTag />
  )
  return (
    <tr>
      <th scope="row" className="max-w-[300px] min-w-30 text-sm font-semibold wrap-anywhere">
        {room.name}
        <span className="mt-1.5 flex flex-wrap items-center gap-2 text-xs font-normal text-fg-muted md:hidden">
          {status}
          {schedules}
        </span>
      </th>
      <td className="max-md:hidden">{schedules}</td>
      <td className="max-md:hidden">{status}</td>
      <td>
        <div className="flex items-center justify-end gap-3.5 max-md:flex-col max-md:items-end max-md:gap-1">
          <Button size="sm" aria-label={`Edit ${room.name}`} onClick={onEdit}>
            <Icon name="pencil" />
            Edit
          </Button>
          <Link to={`/schedules?room=${room.id}`} aria-label={`Schedules for ${room.name}`} className={buttonClass('text')}>
            Schedules
            <Icon name="chevronRight" size={14} />
          </Link>
        </div>
      </td>
    </tr>
  )
}
