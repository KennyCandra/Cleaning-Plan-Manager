import type { ReactNode } from 'react'
import { Icon } from './Icon'
import type { IconName } from './icons'

const TONES = {
  neutral: 'bg-subtle text-fg-muted',
  info: 'bg-primary-soft text-primary',
  good: 'bg-done-soft text-done',
  late: 'bg-late-soft text-late',
  danger: 'bg-danger-soft text-danger',
  pending: 'bg-pending-soft text-pending',
  solid: 'bg-danger text-surface',
} as const

export type TagTone = keyof typeof TONES

/** Always an icon with a name; colour is never the only signal. */
export const Tag = ({ tone, icon, children }: { tone: TagTone; icon: IconName; children: ReactNode }) => (
  <span className={`inline-flex min-h-[26px] items-center gap-[5px] rounded-tag px-[9px] py-1 text-xs leading-[18px] font-semibold whitespace-nowrap ${TONES[tone]}`}>
    <Icon name={icon} size={15} />
    {children}
  </span>
)

/** For rooms and schedules that are switched off. */
export const PausedTag = () => (
  <Tag tone="neutral" icon="pause">
    Paused
  </Tag>
)
