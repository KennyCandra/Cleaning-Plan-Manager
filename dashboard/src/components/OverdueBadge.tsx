import { useOverdueCount } from './navigation'

export function OverdueBadge({ className = '' }: { className?: string }) {
  const overdue = useOverdueCount()
  if (overdue === 0) return null
  return (
    <span className={`min-w-[22px] rounded-md bg-danger-soft px-[7px] py-px text-center text-xs font-semibold text-danger ${className}`}>
      {overdue}
      <span className="sr-only"> overdue now</span>
    </span>
  )
}
