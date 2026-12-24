import type { InputHTMLAttributes, ReactNode, SelectHTMLAttributes } from 'react'
import { floorsOf } from '@shared/cleaning'
import { Icon } from './Icon'
import { Notice } from './Notice'

/** `form` stands out for filling in, `filter` sits above a list, `small` inside a panel's header. */
const LOOKS = {
  form: 'min-h-11 rounded-control border-line-strong text-sm',
  auth: 'min-h-[50px] rounded-control border-line-strong text-[15px]',
  filter: 'min-h-[42px] rounded-control border-line text-[13px]',
  small: 'min-h-[34px] rounded-lg border-line text-xs',
} as const

type Look = keyof typeof LOOKS

const controlClass = (look: Look) => `min-w-0 max-w-full border bg-surface text-fg disabled:opacity-55 ${LOOKS[look]}`

interface FieldProps {
  label: string
  hint?: ReactNode
  className?: string
  children: ReactNode
}

/** A labelled form control. The label wraps the control, so no ids are needed. */
export function Field({ label, hint, className = '', children }: FieldProps) {
  return (
    <label className={`flex min-w-0 flex-col gap-1.5 ${className}`}>
      <span className="text-[13px] font-semibold">{label}</span>
      {children}
      {hint && <span className="text-xs text-fg-muted">{hint}</span>}
    </label>
  )
}

/** The same look for a group of controls, which a single label cannot name. */
export function FieldGroup({ label, children }: Pick<FieldProps, 'label' | 'children'>) {
  return (
    <fieldset className="min-w-0">
      <legend className="mb-1.5 text-[13px] font-semibold">{label}</legend>
      {children}
    </fieldset>
  )
}

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  look?: Look
}

export function Input({ look = 'form', className = 'px-3.5', ...props }: InputProps) {
  return <input className={`${controlClass(look)} ${className}`} {...props} />
}

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  look?: Look
}

export function Select({ look = 'form', className = '', ...props }: SelectProps) {
  return <select className={`${controlClass(look)} pr-8 pl-3 font-medium ${className}`} {...props} />
}

interface OptionSelectProps extends SelectProps {
  /** The empty choice: "All rooms" in a filter, "Choose a room" in a form. */
  placeholder: string
  options: { id: string; name: string }[] | undefined
}

/** Picks a room or a staff member. With `required`, the placeholder cannot be chosen again. */
export function OptionSelect({ placeholder, options = [], ...props }: OptionSelectProps) {
  return (
    <Select {...props}>
      <option value="" disabled={props.required}>
        {placeholder}
      </option>
      {options.map(({ id, name }) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </Select>
  )
}

interface FloorSelectProps extends Omit<OptionSelectProps, 'placeholder' | 'options'> {
  /** The rooms or cleanings to offer the floors of. */
  items: readonly { floor: number }[]
}

export const FloorSelect = ({ items, ...props }: FloorSelectProps) => (
  <OptionSelect
    aria-label="Floor"
    placeholder="All floors"
    options={floorsOf(items).map((floor) => ({ id: String(floor), name: `Floor ${floor}` }))}
    {...props}
  />
)

export function SearchField({ label, value, onChange }: { label: string; value: string; onChange(value: string): void }) {
  return (
    <label className="relative flex min-w-40 flex-1 basis-full md:max-w-[380px] md:basis-0">
      <span className="sr-only">{label}</span>
      <Icon name="search" className="pointer-events-none absolute top-3 left-[13px] text-fg-muted" />
      <Input
        type="search"
        look="filter"
        placeholder={label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full pr-3.5 pl-10 placeholder:text-fg-muted"
      />
    </label>
  )
}

/** An inline error, shown exactly as the API worded it. */
export const FormError = ({ error }: { error: Error | null }) =>
  error && (
    <Notice tone="bad" role="alert">
      {error.message}
    </Notice>
  )
