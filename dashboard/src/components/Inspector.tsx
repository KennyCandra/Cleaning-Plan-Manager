import type { ReactNode } from 'react'
import { useMediaQuery } from '../lib/useMediaQuery'
import { DialogHeader } from './DialogHeader'
import { Modal } from './Modal'

interface InspectorProps {
  title: string
  description: string
  /** Set to false on a page without a list to sit beside, so it is always a drawer. */
  isBesideList?: boolean
  onClose(): void
  children: ReactNode
}

/** Names a section of the details. */
export const InspectorHeading = ({ children }: { children: ReactNode }) => (
  <h3 className="text-[15px] font-semibold tracking-[-0.25px]">{children}</h3>
)

/** The details of one row: beside the list when there is room for both, otherwise a drawer over it. */
export function Inspector({ isBesideList = true, ...props }: InspectorProps) {
  const isWide = useMediaQuery('(min-width: 90rem)')
  if (!isWide || !isBesideList) return <Modal look="drawer" {...props} />

  const { children, ...header } = props
  return (
    <aside
      aria-label={props.title}
      className="sticky top-5 max-h-[calc(100dvh-40px)] w-[393px] shrink-0 overflow-y-auto rounded-panel border border-line bg-surface p-[22px]"
    >
      <DialogHeader {...header} />
      {children}
    </aside>
  )
}
