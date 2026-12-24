import type { ReactNode } from 'react'
import { BrandMark } from './BrandMark'
import { Corridor } from './Corridor'

/** The frame of the pages shown without a session: the corridor on the left, a form on the right. */
export function AuthPage({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <main className="grid min-h-dvh min-[900px]:grid-cols-[44%_1fr]">
      <div className="relative hidden overflow-hidden bg-nav text-white min-[900px]:block">
        <Corridor className="absolute bottom-0 w-full" />
        <div className="num absolute top-[8%] left-[9%] flex items-center gap-2.5 text-[26px] font-bold tracking-[-0.9px]">
          <BrandMark />
          Cleaning Plan
        </div>
      </div>

      <div className="m-auto flex w-full max-w-md flex-col gap-5 px-4 py-[30px] sm:px-6">
        <div className="num mb-3 flex items-center gap-2 text-xl font-bold tracking-[-0.9px] text-primary min-[900px]:hidden">
          <BrandMark className="size-8" />
          Cleaning Plan
        </div>
        <div className="flex flex-col gap-2">
          <h1 className="num text-[32px] leading-[1.13] font-bold tracking-[-1.6px]">{title}</h1>
          <p className="text-[13px] text-fg-muted">{subtitle}</p>
        </div>
        {children}
      </div>
    </main>
  )
}
