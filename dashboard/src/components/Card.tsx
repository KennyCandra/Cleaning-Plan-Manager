import type { ReactNode } from 'react'

interface CardProps {
  title?: ReactNode
  aside?: ReactNode
  className?: string
  children: ReactNode
}

/** The rounded panel around every section. Children bring their own padding, so tables can fill it. */
export function Card({ title, aside, className = '', children }: CardProps) {
  return (
    <section className={`min-w-0 overflow-hidden rounded-panel border border-line bg-surface ${className}`}>
      {(title || aside) && (
        <header className="flex flex-wrap items-center justify-between gap-3 p-3.5 md:min-h-[78px] md:px-[21px] md:py-4">
          {title && <h2 className="num text-lg font-bold tracking-[-0.65px] md:text-xl">{title}</h2>}
          {aside}
        </header>
      )}
      {children}
    </section>
  )
}

/** The note or pager along the bottom of a panel. */
export const CardFooter = ({ children }: { children: ReactNode }) => (
  <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3.5 text-[13px] text-fg-muted">{children}</footer>
)
