import { useEffect, useId, useRef, type ReactNode } from 'react'
import { DialogHeader } from './DialogHeader'

const LOOKS = {
  dialog: 'm-auto max-h-[90dvh] w-[min(480px,calc(100vw-2rem))] rounded-dialog p-5 md:p-[26px]',
  wide: 'm-auto max-h-[90dvh] w-[min(690px,calc(100vw-2rem))] rounded-dialog p-5 md:p-[26px]',
  /** Full height, on the right edge. */
  drawer: 'mr-0 ml-auto h-dvh max-h-dvh w-[min(450px,100vw)] max-w-screen p-5 md:p-[26px]',
} as const

interface ModalProps {
  title: string
  description?: ReactNode
  look?: keyof typeof LOOKS
  onClose(): void
  children: ReactNode
}

/**
 * A modal dialog built on the native <dialog>: focus trapping, Escape and the backdrop come from the browser.
 * It opens when mounted, so render it conditionally.
 */
export function Modal({ title, description, look = 'dialog', onClose, children }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null)
  const opener = useRef<Element | null>(null)
  const titleId = useId()

  useEffect(() => {
    const dialog = ref.current
    if (dialog && !dialog.open) {
      opener.current = document.activeElement
      dialog.showModal()
    }
    // The browser only returns the focus when a dialog is closed, and this one is removed instead.
    return () => {
      if (!dialog?.isConnected && opener.current instanceof HTMLElement) opener.current.focus({ preventScroll: true })
    }
  }, [])

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      aria-labelledby={titleId}
      className={`overscroll-contain border border-line bg-surface text-fg shadow-overlay backdrop:bg-overlay motion-safe:animate-rise ${LOOKS[look]}`}
    >
      <DialogHeader titleId={titleId} title={title} description={description} onClose={onClose} />
      {children}
    </dialog>
  )
}

/** The row of buttons that closes a dialog, with an optional one kept to the left. */
export const Actions = ({ aside, children }: { aside?: ReactNode; children: ReactNode }) => (
  <div className="mt-1.5 flex flex-wrap items-center justify-end gap-2.5 max-md:[&>button]:grow">
    {aside && <div className="mr-auto">{aside}</div>}
    {children}
  </div>
)
