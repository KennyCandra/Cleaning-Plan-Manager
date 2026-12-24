const VARIANTS = {
  primary: 'border border-transparent bg-primary text-on-primary not-disabled:hover:brightness-90',
  secondary: 'border border-line bg-surface text-fg not-disabled:hover:bg-subtle',
  danger: 'border border-transparent bg-danger text-surface not-disabled:hover:brightness-90',
  /** Reads as a link. */
  text: 'text-primary not-disabled:hover:underline',
} as const

const SIZES = {
  sm: 'min-h-[34px] rounded-lg px-3 text-xs',
  md: 'min-h-[42px] rounded-control px-3.5 text-[13px]',
  lg: 'min-h-[50px] rounded-control px-3.5 text-[15px]',
  icon: 'size-10 rounded-control',
  /** For the text variant, which has no box to fill. */
  inline: 'min-h-8 rounded-sm text-[13px]',
} as const

export type ButtonVariant = keyof typeof VARIANTS
export type ButtonSize = keyof typeof SIZES

/** The look of a button, for links that should match one. */
export const buttonClass = (variant: ButtonVariant = 'secondary', size: ButtonSize = variant === 'text' ? 'inline' : 'md') =>
  `inline-flex shrink-0 items-center justify-center gap-2 font-semibold whitespace-nowrap transition active:translate-y-px disabled:translate-y-0 disabled:cursor-default disabled:opacity-55 ${VARIANTS[variant]} ${SIZES[size]}`
