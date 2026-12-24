import { Icon } from './Icon'
import type { IconName } from './icons'

interface Option<T extends string> {
  value: T
  label: string
  icon?: IconName
  count?: number
}

const LOOKS = {
  segments: {
    group: 'gap-0.5 rounded-control bg-subtle p-1',
    option: 'min-h-8 justify-center gap-[7px] rounded-tag px-2.5 md:px-[13px]',
    selected: 'bg-surface text-primary shadow-sm',
    count: '',
    countSelected: '',
  },
  /** Underlined, over the whole width: switches what the page lists. */
  tabs: {
    group: 'gap-[18px] border-b border-line md:gap-6',
    option: 'gap-2 border-b-3 py-3 md:text-sm',
    selected: 'border-primary text-primary',
    count: 'rounded-[5px] px-[7px] py-px',
    countSelected: 'bg-primary-soft',
  },
} as const

interface SegmentedControlProps<T extends string> {
  label: string
  // T comes from `value` alone, so a state setter can be passed as `onChange`.
  options: readonly Option<NoInfer<T>>[]
  value: T
  onChange(value: NoInfer<T>): void
  look?: keyof typeof LOOKS
}

export function SegmentedControl<T extends string>({ label, options, value, onChange, look = 'segments' }: SegmentedControlProps<T>) {
  const styles = LOOKS[look]
  return (
    <div role="radiogroup" aria-label={label} className={`flex ${styles.group}`}>
      {options.map(({ value: option, label: name, icon, count }) => {
        const selected = option === value
        return (
          <button
            key={option}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(option)}
            className={`flex items-center text-[13px] font-semibold whitespace-nowrap transition-colors ${styles.option} ${
              selected ? styles.selected : 'border-transparent text-fg-muted hover:text-fg'
            }`}
          >
            {icon && <Icon name={icon} className="max-md:hidden" />}
            {name}
            {count !== undefined && <span className={`num ${styles.count} ${selected ? styles.countSelected : 'bg-subtle'}`}>{count}</span>}
          </button>
        )
      })}
    </div>
  )
}
