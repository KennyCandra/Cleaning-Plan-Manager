import type { Room, Schedule } from '@shared/api/types'
import { formatWeekdays, frequencyOf, isDaily, type Frequency } from '@shared/cleaning'
import { EVERY_DAY, localDay } from '@shared/time'
import { useState, type FormEvent } from 'react'
import { useCreateSchedule, useStaff, useUpdateSchedule } from '../../api/hooks'
import { Button } from '../../components/Button'
import { Field, FieldGroup, FormError, OptionSelect, Select } from '../../components/Form'
import { Actions, Modal } from '../../components/Modal'
import { TimeInput } from '../../components/TimeInput'
import { useToast } from '../../components/useToast'
import { WeekdayPicker } from './WeekdayPicker'

/** Adds a schedule to a room, or edits, pauses and resumes an existing one. */
export function ScheduleModal({ room, schedule, onClose }: { room: Room; schedule?: Schedule; onClose(): void }) {
  const staff = useStaff()
  const create = useCreateSchedule()
  const update = useUpdateSchedule()
  const toast = useToast()

  const [assignedTo, setAssignedTo] = useState(schedule?.assignedTo.id ?? '')
  const [frequency, setFrequency] = useState<Frequency>(schedule?.frequency ?? 'daily')
  const [pickedDays, setPickedDays] = useState(schedule?.frequency === 'weekly' ? schedule.weekdays : [])
  const [windowStart, setWindowStart] = useState(schedule?.windowStart ?? '09:00')
  const [windowEnd, setWindowEnd] = useState(schedule?.windowEnd ?? '10:00')

  const isWeekly = frequency === 'weekly'
  const weekdays = isWeekly ? pickedDays : [...EVERY_DAY]
  const isPending = create.isPending || update.isPending
  const isComplete = assignedTo !== '' && windowStart < windowEnd && weekdays.length > 0
  const firstName = staff.data?.find((person) => person.id === assignedTo)?.name.split(' ')[0]

  const onSuccess = ({ isActive, activeFrom }: Schedule) => {
    // The backend keeps today's plan when someone has already worked to it.
    const start = activeFrom > localDay() ? ', starting tomorrow' : ''
    toast.show(`Schedule ${isActive ? 'saved' : 'paused'} for ${room.name}${start}`)
    onClose()
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    // Picking all seven days is the same as Daily.
    const body = { assignedTo, frequency: frequencyOf(weekdays), weekdays, windowStart, windowEnd }
    if (schedule) update.mutate({ id: schedule.id, ...body }, { onSuccess })
    else create.mutate({ roomId: room.id, ...body }, { onSuccess })
  }

  return (
    <Modal title={schedule ? 'Edit schedule' : 'New schedule'} description={`${room.name}, floor ${room.floor}`} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Assigned to">
          <OptionSelect
            required
            placeholder="Choose a person"
            options={staff.data}
            value={assignedTo}
            onChange={(e) => setAssignedTo(e.target.value)}
          />
        </Field>
        <Field label="Frequency">
          <Select value={frequency} onChange={(e) => setFrequency(e.target.value as Frequency)}>
            <option value="daily">Daily</option>
            <option value="weekly">Weekly</option>
          </Select>
        </Field>
        {isWeekly && (
          <FieldGroup label="On these days">
            <WeekdayPicker value={pickedDays} onChange={setPickedDays} />
          </FieldGroup>
        )}
        <div className="grid grid-cols-2 gap-2 sm:gap-3.5">
          <FieldGroup label="Window opens">
            <TimeInput label="Window opens" required value={windowStart} onChange={setWindowStart} />
          </FieldGroup>
          <FieldGroup label="Window closes">
            <TimeInput label="Window closes" required value={windowEnd} onChange={setWindowEnd} />
          </FieldGroup>
        </div>

        <p aria-live="polite" className="text-[13px] text-fg-muted">
          {windowStart >= windowEnd
            ? 'The window must close after it opens.'
            : firstName && isComplete
              ? `${firstName} cleans ${room.name} every ${isDaily(weekdays) ? 'day' : formatWeekdays(weekdays)}, ${windowStart} to ${windowEnd}. After ${windowEnd} it counts as overdue.`
              : 'Choose who cleans the room and when.'}
        </p>

        <FormError error={create.error ?? update.error} />
        <Actions
          aside={
            schedule && (
              <Button
                variant="text"
                disabled={isPending || !room.isActive}
                onClick={() => update.mutate({ id: schedule.id, isActive: !schedule.isActive }, { onSuccess })}
              >
                {schedule.isActive ? 'Pause' : 'Reactivate'}
              </Button>
            )
          }
        >
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={isPending || !isComplete}>
            {isPending ? 'Saving' : 'Save schedule'}
          </Button>
        </Actions>
      </form>
    </Modal>
  )
}
