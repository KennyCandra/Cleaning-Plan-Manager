import { Select } from './Form'

const twoDigits = (count: number) => Array.from({ length: count }, (_, n) => String(n).padStart(2, '0'))
const HOURS = twoDigits(24)
const MINUTES = twoDigits(60)

interface TimeInputProps {
  /** Names the hour and minute lists for screen readers, e.g. "Window opens". */
  label: string
  /** `HH:MM`, or empty when no time is chosen. */
  value: string
  onChange(value: string): void
  required?: boolean
}

/** A 24-hour time picker. The browser's own picker follows the system setting and may show AM/PM. */
export function TimeInput({ label, value, onChange, required = false }: TimeInputProps) {
  const [hour = '', minute = ''] = value.split(':')

  return (
    <span className="flex items-center gap-1">
      <Select
        aria-label={`${label} hour`}
        className="num w-0 flex-1"
        required={required}
        value={hour}
        onChange={(e) => onChange(e.target.value && `${e.target.value}:${minute || '00'}`)}
      >
        {!(required && hour) && <option value="">--</option>}
        {HOURS.map((h) => (
          <option key={h}>{h}</option>
        ))}
      </Select>
      <span aria-hidden>:</span>
      <Select
        aria-label={`${label} minute`}
        className="num w-0 flex-1"
        disabled={!hour}
        value={minute}
        onChange={(e) => onChange(`${hour}:${e.target.value}`)}
      >
        {!hour && <option value="">--</option>}
        {MINUTES.map((m) => (
          <option key={m}>{m}</option>
        ))}
      </Select>
    </span>
  )
}
