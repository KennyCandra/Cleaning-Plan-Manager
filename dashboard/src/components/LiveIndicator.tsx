import { useLiveStatus, type LiveStatus } from '../lib/realtime'

const STATES: Record<LiveStatus, { label: string; className: string }> = {
  live: { label: 'Live', className: 'text-done before:ring-4 before:ring-done-soft' },
  connecting: { label: 'Connecting', className: 'text-fg-muted' },
  offline: { label: 'Not live', className: 'text-fg-muted' },
}

export function LiveIndicator() {
  const { label, className } = STATES[useLiveStatus()]
  return (
    <span
      role="status"
      className={`flex items-center gap-2 text-xs font-semibold before:size-[7px] before:rounded-full before:bg-current ${className}`}
    >
      {label}
    </span>
  )
}
