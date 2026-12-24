import { createStore } from '@shared/store'
import { useStore } from '@shared/hooks'

type Theme = 'light' | 'dark'

// The same key is read by the inline script in index.html before first paint.
const STORAGE_KEY = 'cleaning-plan.theme'

const themeStore = createStore<Theme>(localStorage.getItem(STORAGE_KEY) === 'dark' ? 'dark' : 'light')

function toggle() {
  const next = themeStore.get() === 'dark' ? 'light' : 'dark'
  localStorage.setItem(STORAGE_KEY, next)
  document.documentElement.classList.toggle('dark', next === 'dark')
  themeStore.set(next)
}

/** The button that switches to the other theme. */
export const useThemeToggle = () =>
  useStore(themeStore) === 'dark'
    ? ({ label: 'Light theme', icon: 'sun', toggle } as const)
    : ({ label: 'Dark theme', icon: 'moon', toggle } as const)
