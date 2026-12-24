import type { Session } from '@shared/api/types';
import { useStore } from '@shared/hooks';
import { createStore } from '@shared/store';
import * as SecureStore from 'expo-secure-store';

const STORAGE_KEY = 'session';

const store = createStore<Session | null>(null);

/**
 * The single source of truth for the signed-in session. The API client reads and refreshes it, React
 * subscribes to it, and every change is kept in SecureStore. Setting it to null signs the user out.
 */
export const sessionStore = {
  ...store,

  async set(session: Session | null): Promise<void> {
    store.set(session);
    if (session) await SecureStore.setItemAsync(STORAGE_KEY, JSON.stringify(session));
    else await SecureStore.deleteItemAsync(STORAGE_KEY);
  },

  /** Loads the saved session on launch. A corrupt value is treated as signed out. */
  async restore(): Promise<void> {
    const raw = await SecureStore.getItemAsync(STORAGE_KEY);
    try {
      store.set(raw ? (JSON.parse(raw) as Session) : null);
    } catch {
      store.set(null);
    }
  },
};

export const signOut = () => sessionStore.set(null);

export const useSession = () => useStore(sessionStore);
