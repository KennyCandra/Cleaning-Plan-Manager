import { initials } from '@shared/text'

const SIZES = { sm: 'size-[25px] border-2 border-surface text-[9px]', md: 'size-8 text-xs' } as const

const COLOURS = [
  'bg-person-1 text-person-1-fg',
  'bg-person-2 text-person-2-fg',
  'bg-person-4 text-person-4-fg',
  'bg-person-3 text-person-3-fg',
] as const

/** The same person has the same colour everywhere, since it follows from the name. */
const colourOf = (name: string) => COLOURS[[...name].reduce((hash, letter) => (hash * 31 + letter.charCodeAt(0)) % 997, 0) % COLOURS.length]

export function Avatar({ name, size = 'md' }: { name: string; size?: keyof typeof SIZES }) {
  return (
    <span
      aria-hidden="true"
      title={name}
      className={`grid shrink-0 place-items-center rounded-full font-semibold tracking-[-0.25px] ${SIZES[size]} ${colourOf(name)}`}
    >
      {initials(name)}
    </span>
  )
}

export const Person = ({ name }: { name: string }) => (
  <span className="flex min-w-0 items-center gap-2">
    <Avatar name={name} />
    <span className="min-w-0 wrap-anywhere">{name}</span>
  </span>
)
