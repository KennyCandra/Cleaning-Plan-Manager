import type { ReactNode } from 'react'
import { Icon } from './Icon'

interface DialogHeaderProps {
  titleId?: string
  title: string
  description?: ReactNode
  onClose(): void
}

/** The title and close button of a dialog, or of the details beside a list. */
export const DialogHeader = ({ titleId, title, description, onClose }: DialogHeaderProps) => (
  <header className="mb-5 flex items-start gap-3">
    <div className="min-w-0 flex-1">
      <h2 id={titleId} className="num text-[22px] leading-[1.23] font-bold tracking-[-0.65px] wrap-anywhere md:text-2xl">
        {title}
      </h2>
      {description && <p className="mt-1 text-[13px] text-fg-muted">{description}</p>}
    </div>
    <button type="button" onClick={onClose} aria-label="Close" className="grid size-[34px] shrink-0 place-items-center rounded-full bg-subtle hover:brightness-95">
      <Icon name="close" />
    </button>
  </header>
)
