import type { ReactNode } from 'react'

export function PageHeader({ title, subtitle, actions }: { title: string; subtitle?: ReactNode; actions?: ReactNode }) {
  return (
    <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2.5">
      <div>
        <h1 className="num text-[29px] leading-[1.13] font-bold tracking-[-1.6px] md:text-4xl">{title}</h1>
        {subtitle && <p className="mt-[5px] text-xs text-fg-muted md:text-sm">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
    </header>
  )
}
