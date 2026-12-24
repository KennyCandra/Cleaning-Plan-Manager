import { ICONS, type IconName } from './icons'

interface IconProps {
  name: IconName
  size?: number
  className?: string
}

/** Decorative: give the control around it a text label or an `aria-label`. */
export function Icon({ name, size = 18, className = '' }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`shrink-0 ${className}`}
    >
      <path d={ICONS[name]} />
    </svg>
  )
}
