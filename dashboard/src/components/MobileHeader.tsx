import { useState } from 'react'
import { NavLink } from 'react-router-dom'
import { useThemeToggle } from '../lib/theme'
import { BrandMark } from './BrandMark'
import { Icon } from './Icon'
import { Modal } from './Modal'
import { PAGES } from './navigation'
import { OverdueBadge } from './OverdueBadge'
import { SignOutModal } from './SignOutModal'

const ITEM = 'flex min-h-[50px] w-full items-center gap-3 border-t border-line px-1 text-left font-medium first:border-t-0'

/** The bar and menu that replace the sidebar on a phone. */
export function MobileHeader() {
  const [open, setOpen] = useState<'menu' | 'signOut' | null>(null)
  const theme = useThemeToggle()
  const close = () => setOpen(null)

  return (
    <header className="flex items-center justify-between bg-nav px-[15px] py-2.5 text-white md:hidden">
      <span className="num flex items-center gap-2.5 text-lg font-bold tracking-[-0.9px]">
        <BrandMark />
        Cleaning Plan
      </span>
      <button type="button" onClick={() => setOpen('menu')} className="flex min-h-10 items-center gap-2.5 rounded-lg px-1.5 font-semibold focus-visible:outline-white">
        <Icon name="menu" />
        Menu
      </button>

      {open === 'menu' && (
        <Modal title="Cleaning Plan" onClose={close}>
          <nav aria-label="Main">
            {PAGES.map(({ to, label, icon }) => (
              <NavLink key={to} to={to} end onClick={close} className={({ isActive }) => `${ITEM} ${isActive ? 'font-semibold text-primary' : ''}`}>
                <Icon name={icon} />
                {label}
                {to === '/' && <OverdueBadge className="ml-auto" />}
              </NavLink>
            ))}
          </nav>
          <div className="border-t border-line">
            <button type="button" onClick={theme.toggle} className={ITEM}>
              <Icon name={theme.icon} />
              {theme.label}
            </button>
            <button type="button" onClick={() => setOpen('signOut')} className={ITEM}>
              <Icon name="signOut" />
              Sign out
            </button>
          </div>
        </Modal>
      )}
      {open === 'signOut' && <SignOutModal onClose={close} />}
    </header>
  )
}
