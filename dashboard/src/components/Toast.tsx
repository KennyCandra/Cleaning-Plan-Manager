import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Icon } from './Icon'
import { ToastContext, type ToastTone } from './useToast'

interface ToastMessage {
  id: number
  tone: ToastTone
  message: string
}

const DURATION_MS = 4500

const LOOKS: Record<ToastTone, string> = {
  success: 'bg-fg text-ground',
  error: 'bg-danger text-surface',
}

/**
 * Short confirmations ("Schedule saved") and errors, stacked at the bottom centre. The stack is a popover because
 * only the browser's top layer is above an open <dialog>, such as the drawer a schedule was saved from.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastMessage[]>([])
  const nextId = useRef(0)
  const stack = useRef<HTMLDivElement>(null)

  const show = useCallback((message: string, tone: ToastTone = 'success') => {
    const id = nextId.current++
    setToasts((current) => [...current, { id, tone, message }])
    window.setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), DURATION_MS)
  }, [])

  // Opening it again puts it above a dialog that opened in the meantime.
  useEffect(() => {
    stack.current?.hidePopover()
    if (toasts.length > 0) stack.current?.showPopover()
  }, [toasts])

  const value = useMemo(() => ({ show, error: (error: Error) => show(error.message, 'error') }), [show])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        ref={stack}
        popover="manual"
        className="pointer-events-none fixed inset-x-0 top-auto bottom-6 w-full flex-col items-center gap-2 overflow-visible bg-transparent px-4 open:flex print:hidden!"
      >
        {toasts.map(({ id, tone, message }) => (
          <div
            key={id}
            role={tone === 'error' ? 'alert' : 'status'}
            className={`flex items-center gap-3 rounded-xl px-[18px] py-[15px] font-medium shadow-overlay ${LOOKS[tone]}`}
          >
            <Icon name={tone === 'error' ? 'alert' : 'check'} size={20} />
            {message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  )
}
