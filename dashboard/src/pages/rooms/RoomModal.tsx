import { ROOM_LIMITS } from '@shared/api/limits'
import type { Room } from '@shared/api/types'
import { useState, type FormEvent } from 'react'
import { useCreateRoom, useUpdateRoom } from '../../api/hooks'
import { Button } from '../../components/Button'
import { Field, FormError, Input } from '../../components/Form'
import { Actions, Modal } from '../../components/Modal'
import { Notice } from '../../components/Notice'
import { Switch } from '../../components/Switch'
import { useToast } from '../../components/useToast'

/** Creates a room, or edits an existing one. */
export function RoomModal({ room, onClose }: { room?: Room; onClose(): void }) {
  const [name, setName] = useState(room?.name ?? '')
  const [floor, setFloor] = useState(String(room?.floor ?? 1))
  const [isActive, setIsActive] = useState(room?.isActive ?? true)
  const create = useCreateRoom()
  const update = useUpdateRoom()
  const toast = useToast()
  const isPending = create.isPending || update.isPending

  const onSuccess = (saved: Room) => {
    toast.show(room ? `${saved.name} saved` : `${saved.name} created. Add a schedule next.`)
    onClose()
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const body = { name: name.trim(), floor: Number(floor) }
    if (room) update.mutate({ id: room.id, ...body, isActive }, { onSuccess })
    else create.mutate(body, { onSuccess })
  }

  return (
    <Modal
      title={room ? 'Edit room' : 'New room'}
      description={room ? 'Update the name, floor or activity.' : 'A QR code is created with the room. Print it from Schedules.'}
      onClose={onClose}
    >
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Room name">
          <Input required maxLength={ROOM_LIMITS.maxNameLength} value={name} onChange={(e) => setName(e.target.value)} />
        </Field>
        <Field label="Floor">
          <Input
            type="number"
            required
            min={ROOM_LIMITS.minFloor}
            max={ROOM_LIMITS.maxFloor}
            value={floor}
            onChange={(e) => setFloor(e.target.value)}
          />
        </Field>
        {room && <Switch label="Active room" checked={isActive} onChange={setIsActive} />}
        {room?.isActive && !isActive && (
          <Notice tone="caution" role="status">
            Pausing this room pauses all its schedules. Reactivate them one by one in Schedules.
          </Notice>
        )}
        <FormError error={create.error ?? update.error} />
        <Actions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={isPending || name.trim() === ''}>
            {isPending ? 'Saving' : room ? 'Save room' : 'Create room'}
          </Button>
        </Actions>
      </form>
    </Modal>
  )
}
