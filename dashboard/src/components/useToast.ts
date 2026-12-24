import { createContext, useContext } from 'react'

export type ToastTone = 'success' | 'error'

interface Toasts {
  show(message: string, tone?: ToastTone): void
  /** Shows a failed action; fits a mutation's `onError`. */
  error(error: Error): void
}

export const ToastContext = createContext<Toasts | null>(null)

export function useToast() {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used inside <ToastProvider>')
  return context
}
