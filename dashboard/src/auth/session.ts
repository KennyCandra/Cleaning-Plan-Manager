import type { Session } from '@shared/api/types'
import { useStore } from '@shared/hooks'
import { createStore } from '@shared/store'

const STORAGE_KEY = 'cleaning-plan.session'

function readStoredSession(): Session | null {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Session | null
  } catch {
    return null
  }
}

const store = createStore<Session | null>(readStoredSession())

/** The signed-in session, persisted to localStorage. Shared by the API client, realtime and React. */
export const sessionStore = {
  ...store,
  set(session: Session | null) {
    if (session) localStorage.setItem(STORAGE_KEY, JSON.stringify(session))
    else localStorage.removeItem(STORAGE_KEY)
    store.set(session)
  },
}

export const useSession = () => useStore(sessionStore)

export const signOut = () => sessionStore.set(null)

// Keep tabs in sync: signing out (or a token refresh) in one tab applies to all of them.
window.addEventListener('storage', (event) => {
  if (event.key === STORAGE_KEY) store.set(readStoredSession())
})
