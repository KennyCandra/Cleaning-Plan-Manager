import { Outlet } from 'react-router-dom'
import { useLiveUpdates } from '../lib/realtime'
import { MobileHeader } from './MobileHeader'
import { Sidebar } from './Sidebar'

export function Layout() {
  useLiveUpdates()

  return (
    <div className="min-h-dvh md:flex">
      <Sidebar />
      <MobileHeader />
      <main className="mx-auto flex w-full max-w-[1680px] min-w-0 flex-1 flex-col gap-5 px-3.5 pt-4 pb-9 md:gap-6 md:p-[18px] md:pt-6 md:pb-12 lg:px-6 2xl:px-8 2xl:pt-[30px] 3xl:px-11 3xl:pt-[38px]">
        <Outlet />
      </main>
    </div>
  )
}
