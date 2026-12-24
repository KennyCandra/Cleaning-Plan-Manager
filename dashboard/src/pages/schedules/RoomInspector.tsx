import type { Room, Schedule } from '@shared/api/types'
import { formatFrequency } from '@shared/cleaning'
import { formatDayShort, formatWindow, localDay } from '@shared/time'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Person } from '../../components/Avatar'
import { Button } from '../../components/Button'
import { buttonClass } from '../../components/buttonClass'
import { Icon } from '../../components/Icon'
import { Inspector, InspectorHeading } from '../../components/Inspector'
import { Notice } from '../../components/Notice'
import { QrCode } from '../../components/QrCode'
import { PausedTag } from '../../components/Tag'
import { RegenerateModal } from './RegenerateModal'
import { ScheduleModal } from './ScheduleModal'
import { Week } from './Week'

type Dialog = { kind: 'regenerate' } | { kind: 'schedule'; schedule?: Schedule }

/** One room's schedules and QR code. The room itself is edited on the Rooms page. */
export function RoomInspector({ room, onClose }: { room: Room; onClose(): void }) {
  const [dialog, setDialog] = useState<Dialog | null>(null)

  return (
    <>
      <Inspector title={room.name} description={`Floor ${room.floor}, ${room.isActive ? 'active' : 'paused'}`} onClose={onClose}>
        {!room.isActive && (
          <div className="mb-4">
            <Notice tone="caution">This room is paused. Activate it in Rooms to assign staff.</Notice>
          </div>
        )}

        <section>
          <div className="mb-4 flex items-center justify-between gap-2.5">
            <InspectorHeading>Assignments</InspectorHeading>
            <Button variant="primary" size="sm" disabled={!room.isActive} onClick={() => setDialog({ kind: 'schedule' })}>
              <Icon name="plus" />
              Schedule
            </Button>
          </div>
          {room.schedules.map((schedule) => (
            <Assignment key={schedule.id} schedule={schedule} onEdit={() => setDialog({ kind: 'schedule', schedule })} />
          ))}
          {room.schedules.length === 0 && <p className="mb-4 text-[13px] text-fg-muted">No schedule yet, so nobody has to clean this room.</p>}
        </section>

        <section className="border-t border-line pt-[18px]">
          <InspectorHeading>Door code</InspectorHeading>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <QrCode token={room.qrToken} roomName={room.name} size={126} />
            <div className="flex flex-col gap-2">
              <Link to={`/rooms/print?room=${room.id}`} className={buttonClass('secondary', 'sm')}>
                <Icon name="print" />
                Print this code
              </Link>
              <Button size="sm" onClick={() => setDialog({ kind: 'regenerate' })}>
                <Icon name="redo" />
                Regenerate
              </Button>
            </div>
          </div>
          <p className="mt-4 text-[13px] text-fg-muted">Regenerating stops the printed code.</p>
        </section>

        <Link to={`/rooms?edit=${room.id}`} className={`${buttonClass('text')} mt-3`}>
          Manage room details
          <Icon name="arrow" size={16} />
        </Link>
      </Inspector>

      {dialog?.kind === 'schedule' && <ScheduleModal room={room} schedule={dialog.schedule} onClose={() => setDialog(null)} />}
      {dialog?.kind === 'regenerate' && <RegenerateModal room={room} onClose={() => setDialog(null)} />}
    </>
  )
}

function Assignment({ schedule, onEdit }: { schedule: Schedule; onEdit(): void }) {
  const window = formatWindow(schedule.windowStart, schedule.windowEnd)
  return (
    <div className="flex flex-col gap-3 border-t border-line py-4">
      <div className="flex items-center gap-2.5">
        <span className="num flex-1 text-lg font-semibold whitespace-nowrap">{window}</span>
        {!schedule.isActive && <PausedTag />}
        <Button size="sm" aria-label={`Edit schedule ${window}`} onClick={onEdit}>
          <Icon name="pencil" />
          Edit
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <Person name={schedule.assignedTo.name} />
        <span className="text-xs text-fg-muted">{formatFrequency(schedule.weekdays)}</span>
      </div>
      <Week schedule={schedule} />
      {schedule.isActive && schedule.activeFrom > localDay() && (
        <p className="text-xs text-fg-muted">Starts {formatDayShort(schedule.activeFrom)}</p>
      )}
    </div>
  )
}
