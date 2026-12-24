import type { ReactNode } from 'react'
import { Button } from './Button'
import { Icon } from './Icon'
import type { IconName } from './icons'

interface EmptyStateProps {
  icon: IconName
  tone?: 'info' | 'danger'
  title: string
  children: ReactNode
  action?: ReactNode
}

/** Fills a panel with nothing to list: no data yet, no match, or an error. */
export function EmptyState({ icon, tone = 'info', title, children, action }: EmptyStateProps) {
  return (
    <div role={tone === 'danger' ? 'alert' : undefined} className="flex flex-col items-center gap-3.5 px-6 py-11 text-center">
      <span
        className={`grid size-14 place-items-center rounded-full ${tone === 'danger' ? 'bg-danger-soft text-danger' : 'bg-primary-soft text-primary'}`}
      >
        <Icon name={icon} size={28} />
      </span>
      <h2 className="num text-[21px] leading-[1.23] font-bold tracking-[-0.65px]">{title}</h2>
      <p className="max-w-[380px] text-[13px] text-fg-muted">{children}</p>
      {action}
    </div>
  )
}

/** The error version every page uses: what failed, the server's message and a retry. */
export function ErrorState({ title, error, onRetry }: { title: string; error: Error; onRetry(): void }) {
  return (
    <EmptyState
      icon="alert"
      tone="danger"
      title={title}
      action={
        <Button variant="primary" onClick={onRetry}>
          <Icon name="redo" />
          Try again
        </Button>
      }
    >
      {error.message}
    </EmptyState>
  )
}
