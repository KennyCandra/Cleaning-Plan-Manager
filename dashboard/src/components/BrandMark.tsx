/** The logo: a door opening. It takes the text colour; size it with `className`. */
export const BrandMark = ({ className = 'size-[35px]' }: { className?: string }) => (
  <svg viewBox="0 0 40 40" fill="none" aria-hidden="true" className={`shrink-0 ${className}`}>
    <path d="M4 36V4h8v32H4ZM16 36V12a24 24 0 0 1 20 24Z" fill="currentColor" />
    <path d="M17 4c10 1 18 7 20 17" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" />
  </svg>
)
