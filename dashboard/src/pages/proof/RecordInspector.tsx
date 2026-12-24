import type { Scan, ScanReview } from '@shared/api/types'
import { cleaningWindow } from '@shared/cleaning'
import { formatMoment, spanBetween } from '@shared/time'
import { useState, type ReactNode } from 'react'
import { useAuditCheck, useScan } from '../../api/hooks'
import { Button } from '../../components/Button'
import { Icon } from '../../components/Icon'
import { Inspector, InspectorHeading } from '../../components/Inspector'
import { Modal } from '../../components/Modal'
import { Notice, type NoticeTone } from '../../components/Notice'
import { ExportModal } from './ExportModal'
import { checklistCount, recordCheck } from './record'
import { RecordTag } from './RecordTag'
import { ReviewButtons } from './ReviewButtons'
import { ReviewModal } from './ReviewModal'

interface RecordInspectorProps {
  scan: Scan
  /** Where the export of this room starts from. */
  period: { from: string; to: string }
  isBesideList?: boolean
  onClose(): void
}

/** One record in full: photo, checklist, and when it reached the server. */
export function RecordInspector({ scan: openedScan, period, isBesideList = false, onClose }: RecordInspectorProps) {
  const [dialog, setDialog] = useState<'photo' | 'export' | 'trust' | 'distrust' | null>(null)
  const scan = useScan(openedScan)
  const check = recordCheck(useAuditCheck().data, scan.id)
  const { problem, distrusted, trusted } = check
  const { photoUrl, windowStart, windowEnd, checklist } = scan
  const closeDialog = () => setDialog(null)

  return (
    <>
      <Inspector title={scan.roomName} description={`Record #${scan.auditId}, floor ${scan.floor}`} isBesideList={isBesideList} onClose={onClose}>
        <div className="flex flex-col items-stretch gap-4">
          <div>
            <RecordTag scan={scan} check={check} />
          </div>
          {problem && (
            <Notice
              tone="bad"
              actions={problem.canBeReviewed && <ReviewButtons outcomes={['trust', 'distrust']} onChoose={setDialog} />}
            >
              {problem.message}.
            </Notice>
          )}
          {distrusted && (
            <ReviewNotice
              tone="bad"
              title="Marked as not trusted. It does not count as a cleaning."
              review={distrusted}
              action={<ReviewButtons outcomes={['trust']} onChoose={setDialog} />}
            />
          )}
          {trusted && (
            <ReviewNotice
              tone="caution"
              title="This record was changed, but accepted. It counts as a cleaning."
              review={trusted}
              action={<ReviewButtons outcomes={['distrust']} onChoose={setDialog} />}
            />
          )}
          {photoUrl && (
            <button type="button" aria-label="Enlarge the photo" onClick={() => setDialog('photo')} className="rounded-xl">
              <img src={photoUrl} alt={`Proof of ${scan.roomName}`} className="max-h-72 w-full rounded-xl object-cover" />
            </button>
          )}

          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-3">
            <Fact label="Cleaned by">{scan.staffName}</Fact>
            {!distrusted && (
              <Fact label="Time window">{windowStart && windowEnd ? cleaningWindow({ windowStart, windowEnd }) : 'Outside any planned window'}</Fact>
            )}
            <Fact label="Scanned">{formatMoment(scan.scannedAt)}</Fact>
            <Fact label="Reached the server">{formatMoment(scan.syncedAt)}</Fact>
            <Fact label="Photo">{photoUrl ? 'Attached' : 'None'}</Fact>
          </dl>
          {scan.isDelayedSync && (
            <Notice tone="pending" icon="cloud">
              Made offline, synced {spanBetween(scan.scannedAt, scan.syncedAt)} later
            </Notice>
          )}

          <section className="flex flex-col gap-2 border-t border-line pt-[18px]">
            <div className="flex items-center justify-between">
              <InspectorHeading>Checklist</InspectorHeading>
              <span className="text-xs text-fg-muted">{checklist.length ? checklistCount(checklist) : 'Skipped'}</span>
            </div>
            <ul className="flex flex-col gap-2">
              {checklist.map(({ label, done }) => (
                <li key={label} className={`flex items-center gap-2.5 ${done ? 'text-done' : 'text-[13px] text-fg-muted'}`}>
                  <Icon name={done ? 'check' : 'minus'} size={16} />
                  {done ? label : `${label}: not done`}
                </li>
              ))}
            </ul>
          </section>

          <Button variant="primary" onClick={() => setDialog('export')}>
            <Icon name="download" />
            Export this room’s proof
          </Button>
        </div>
      </Inspector>

      {dialog === 'photo' && photoUrl && (
        <Modal look="wide" title="Proof photo" description={scan.roomName} onClose={closeDialog}>
          <img src={photoUrl} alt={`Proof of ${scan.roomName}`} className="max-h-[70dvh] w-full rounded-xl object-contain" />
        </Modal>
      )}
      {(dialog === 'trust' || dialog === 'distrust') && (
        <ReviewModal scanId={scan.id} record={`record ${scan.auditId}`} outcome={dialog} onClose={closeDialog} />
      )}
      {dialog === 'export' && <ExportModal initial={{ roomId: scan.roomId, ...period }} onClose={closeDialog} />}
    </>
  )
}

interface ReviewNoticeProps {
  tone: NoticeTone
  title: string
  review: ScanReview
  action: ReactNode
}

/** What an admin decided about this record, why, and the button to decide otherwise. */
const ReviewNotice = ({ tone, title, review, action }: ReviewNoticeProps) => (
  <Notice tone={tone} actions={action}>
    <p className="font-semibold">{title}</p>
    <p>Reason: {review.reason}</p>
    <p>
      {review.markedBy}, {formatMoment(review.markedAt)}
    </p>
  </Notice>
)

const Fact = ({ label, children }: { label: string; children: ReactNode }) => (
  <>
    <dt className="text-fg-muted">{label}</dt>
    <dd className="text-right font-medium wrap-anywhere">{children}</dd>
  </>
)
