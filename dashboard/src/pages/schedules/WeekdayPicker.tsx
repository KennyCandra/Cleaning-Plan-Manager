import { WEEKDAYS } from '@shared/time'

/** Picks weekdays as numbers, 0 = Sunday … 6 = Saturday, always in order. */
export function WeekdayPicker({ value, onChange }: { value: number[]; onChange(value: number[]): void }) {
  const toggle = (day: number) => onChange(value.includes(day) ? value.filter((d) => d !== day) : [...value, day].sort((a, b) => a - b))

  return (
    <div className="grid grid-cols-7 gap-[5px]">
      {WEEKDAYS.map((name, day) => {
        const selected = value.includes(day)
        return (
          <button
            key={name}
            type="button"
            aria-pressed={selected}
            onClick={() => toggle(day)}
            className={`min-h-[42px] rounded-lg text-xs font-semibold transition-colors ${selected ? 'bg-primary text-on-primary' : 'bg-subtle hover:brightness-95'}`}
          >
            {name}
          </button>
        )
      })}
    </div>
  )
}
