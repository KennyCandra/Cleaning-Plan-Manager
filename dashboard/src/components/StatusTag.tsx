import { CLEANING_STATES, type CleaningState } from '@shared/cleaning'
import { Tag, type TagTone } from './Tag'

const TONES: Record<CleaningState, TagTone> = {
  due: 'info',
  done: 'good',
  late: 'late',
  overdue: 'danger',
  missed: 'solid',
  extra: 'neutral',
  pending: 'pending',
}

export function StatusTag({ state }: { state: CleaningState }) {
  const { label, icon } = CLEANING_STATES[state]
  return (
    <Tag tone={TONES[state]} icon={icon}>
      {label}
    </Tag>
  )
}
