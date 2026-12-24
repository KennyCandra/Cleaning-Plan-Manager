import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useSession } from '../auth/session'
import { useThemeToggle } from '../lib/theme'
import { Avatar } from './Avatar'
import { BrandMark } from './BrandMark'
import { Corridor } from './Corridor'
import { Icon } from './Icon'
import { PAGES } from './navigation'
import { OverdueBadge } from './OverdueBadge'
import { SignOutModal } from './SignOutModal'

/** 216 px wide on a desktop, an 88 px rail on a tablet. Phones get the MobileHeader instead. */
export function Sidebar() {
  const session = useSession()
  const theme = useThemeToggle()
  const [isSigningOut, setIsSigningOut] = useState(false)

  return (
    <aside className="sticky top-0 isolate hidden h-dvh w-22 shrink-0 flex-col gap-3 overflow-y-auto bg-nav px-1.5 pt-6 pb-3.5 text-white md:flex xl:w-54 xl:px-[15px] xl:pt-[30px] xl:pb-[18px] [&_:focus-visible]:outline-white">
      <div className="num mb-1.5 flex items-center justify-center gap-2.5 text-xl leading-[1.1] font-bold tracking-[-0.9px] xl:mx-[7px] xl:mb-[34px] xl:justify-start">
        <BrandMark />
        <span className="hidden xl:inline">Cleaning Plan</span>
      </div>

      <p className="caps hidden px-3.5 pb-1 text-white/70 xl:block">Workspace</p>
      <nav aria-label="Main" className="flex flex-col gap-1.5">
        {PAGES.map(({ to, label, icon }) => (
          <NavLink
            key={to}
            to={to}
            end
            className={({ isActive }) =>
              `relative flex min-h-12 flex-col items-center justify-center gap-1.5 rounded-control px-px py-2.5 text-xs transition-colors xl:flex-row xl:justify-start xl:gap-[13px] xl:px-3.5 xl:text-sm ${
                isActive ? 'bg-white font-semibold text-brand' : 'font-medium text-white/90 hover:bg-white/10 hover:text-white'
              }`
            }
          >
            <Icon name={icon} />
            {label}
            {to === '/' && <OverdueBadge className="max-xl:absolute max-xl:top-[3px] max-xl:right-1.5 xl:ml-auto" />}
          </NavLink>
        ))}
      </nav>

      <div className="relative -z-10 -mx-[15px] mt-auto hidden h-[clamp(128px,29vh,320px)] shrink-[3] overflow-hidden xl:block">
        <Corridor className="absolute bottom-0 w-full" />
      </div>

      <button
        type="button"
        onClick={theme.toggle}
        aria-label={theme.label}
        className="flex min-h-[42px] items-center justify-center gap-3 rounded-control px-2.5 text-sm font-medium text-white/90 hover:bg-white/10 hover:text-white max-xl:mt-auto xl:justify-start"
      >
        <Icon name={theme.icon} />
        <span className="hidden xl:inline">{theme.label}</span>
      </button>
      {session && (
        <div className="flex flex-col items-center gap-2.5 border-t border-white/20 pt-[18px] xl:flex-row xl:px-[5px] xl:pt-5">
          <Avatar name={session.user.name} />
          <div className="hidden min-w-0 flex-1 flex-col xl:flex">
            <span className="truncate text-[13px] font-semibold">{session.user.name}</span>
            <span className="text-xs text-white/80">Administrator</span>
          </div>
          <button
            type="button"
            onClick={() => setIsSigningOut(true)}
            aria-label="Sign out"
            title="Sign out"
            className="grid size-8 shrink-0 place-items-center rounded-lg hover:bg-white/10"
          >
            <Icon name="signOut" />
          </button>
        </div>
      )}
      {isSigningOut && <SignOutModal onClose={() => setIsSigningOut(false)} />}
    </aside>
  )
}
