import { plural } from '@shared/text'
import { localDay } from '@shared/time'
import { useState, type FormEvent } from 'react'
import { useAuditCheck, useExportProof, useRooms, useScans } from '../../api/hooks'
import { Button } from '../../components/Button'
import { Field, FormError, Input, OptionSelect, Select } from '../../components/Form'
import { Icon } from '../../components/Icon'
import { Actions, Modal } from '../../components/Modal'
import { Notice } from '../../components/Notice'
import { useToast } from '../../components/useToast'
import { saveFile } from '../../lib/saveFile'
import { reviewSummary } from './record'

type Format = 'pdf' | 'csv'

interface ExportModalProps {
  /** Starts from the filters on the page. */
  initial: { roomId: string; from: string; to: string }
  /** The page shows one person's scans, which the export cannot do. */
  isStaffFiltered?: boolean
  onClose(): void
}

export function ExportModal({ initial, isStaffFiltered = false, onClose }: ExportModalProps) {
  const [{ roomId, from, to }, setPeriod] = useState(initial)
  const [format, setFormat] = useState<Format>('pdf')
  const rooms = useRooms()
  const audit = useAuditCheck().data
  const isComplete = roomId !== '' && from !== '' && from <= to
  const scans = useScans({ roomId, from, to, pageSize: 1 }, isComplete)
  const reviewed = audit && reviewSummary(audit)
  const exportProof = useExportProof()
  const toast = useToast()
  const change = (patch: Partial<typeof initial>) => setPeriod((current) => ({ ...current, ...patch }))

  const submit = (event: FormEvent) => {
    event.preventDefault()
    exportProof.mutate(
      { roomId, from, to, format },
      {
        onSuccess: (file) => {
          saveFile(file)
          toast.show(`Proof for ${rooms.data?.find((room) => room.id === roomId)?.name ?? 'the room'} exported as ${format.toUpperCase()}`)
          onClose()
        },
      },
    )
  }

  return (
    <Modal title="Export proof" description="One room, one period. Includes scans and missed cleanings." onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Room">
          <OptionSelect required placeholder="Choose a room" options={rooms.data} value={roomId} onChange={(e) => change({ roomId: e.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-2 sm:gap-3.5">
          <Field label="From">
            <Input type="date" required value={from} max={to} onChange={(e) => change({ from: e.target.value })} />
          </Field>
          <Field label="To">
            <Input type="date" required value={to} min={from} max={localDay()} onChange={(e) => change({ to: e.target.value })} />
          </Field>
        </div>
        <Field label="Format">
          <Select value={format} onChange={(e) => setFormat(e.target.value as Format)}>
            <option value="pdf">PDF report</option>
            <option value="csv">CSV data</option>
          </Select>
        </Field>
        <p aria-live="polite" className="text-[13px] text-fg-muted">
          {!isComplete
            ? 'Choose a room and a period to see how many scans there are.'
            : scans.isError
              ? 'The scans could not be counted.'
              : scans.data
                ? `${plural(scans.data.total, 'scan')} in this period.`
                : 'Counting scans.'}
        </p>
        {isStaffFiltered && <Notice tone="info">The export includes everyone who cleaned this room.</Notice>}
        {audit &&
          (audit.valid ? (
            <Notice tone="good" icon="shield">
              {reviewed ? `No new audit problems, ${reviewed}. Reviewed scans are labelled in the export.` : 'The audit log is intact.'}
            </Notice>
          ) : (
            <Notice tone="bad">The audit log has {plural(audit.problems.length, 'broken record')}, and the export says so.</Notice>
          ))}
        <FormError error={exportProof.error} />
        <Actions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={!isComplete || exportProof.isPending}>
            <Icon name="download" />
            {exportProof.isPending ? 'Exporting' : `Export ${format.toUpperCase()}`}
          </Button>
        </Actions>
      </form>
    </Modal>
  )
}
