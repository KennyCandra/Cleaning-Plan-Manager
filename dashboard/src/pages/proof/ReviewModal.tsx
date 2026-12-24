import { REVIEW_REASON } from '@shared/api/limits'
import { useState, type FormEvent } from 'react'
import { useReviewScan, type ReviewOutcome } from '../../api/hooks'
import { Button } from '../../components/Button'
import { Field, FormError, Input } from '../../components/Form'
import { Actions, Modal } from '../../components/Modal'

const OUTCOMES = {
  distrust: {
    label: 'not trusted',
    effect: 'It stays visible, but no longer counts as a cleaning. You can mark it as trusted later.',
    variant: 'danger',
  },
  trust: {
    label: 'trusted',
    effect: 'It counts as a cleaning. The record still shows that it was changed.',
    variant: 'primary',
  },
} as const

interface ReviewModalProps {
  scanId: string
  /** "record 80" */
  record: string
  outcome: ReviewOutcome
  onClose(): void
}

/** An admin's decision about a changed record: it counts as a cleaning, or it does not. */
export function ReviewModal({ scanId, record, outcome, onClose }: ReviewModalProps) {
  const [reason, setReason] = useState('')
  const review = useReviewScan()
  const { label, effect, variant } = OUTCOMES[outcome]

  const submit = (event: FormEvent) => {
    event.preventDefault()
    review.mutate({ outcome, scanId, reason }, { onSuccess: onClose })
  }

  return (
    <Modal title={`Mark ${record} as ${label}?`} description={effect} onClose={onClose}>
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Reason" hint={`At least ${REVIEW_REASON.minLength} characters. Saved with your name, and shown in exports.`}>
          <Input required autoFocus maxLength={REVIEW_REASON.maxLength} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <FormError error={review.error} />
        <Actions>
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant={variant} disabled={review.isPending || reason.trim().length < REVIEW_REASON.minLength}>
            {review.isPending ? 'Saving' : `Mark as ${label}`}
          </Button>
        </Actions>
      </form>
    </Modal>
  )
}
