import type { ReactNode } from 'react'
import { Icon } from './Icon'
import type { IconName } from './icons'

const TONES = {
  neutral: 'bg-subtle text-fg',
  info: 'bg-primary-soft text-primary',
  good: 'bg-done-soft text-done',
  caution: 'bg-late-soft text-late',
  bad: 'bg-danger-soft text-danger',
  pending: 'bg-pending-soft text-pending',
} as const

export type NoticeTone = keyof typeof TONES

interface NoticeProps {
  tone: NoticeTone
  icon?: IconName
  role?: 'status' | 'alert'
  actions?: ReactNode
  children: ReactNode
}

/** A tinted message inside a page, panel or form. */
export const Notice = ({ tone, icon = 'alert', role, actions, children }: NoticeProps) => (
  <div role={role} className={`flex flex-wrap items-center gap-3 rounded-xl px-4 py-3.5 text-[13px] ${TONES[tone]}`}>
    <Icon name={icon} size={20} />
    <div className="min-w-0 flex-1 basis-40 wrap-anywhere">{children}</div>
    {actions}
  </div>
)
