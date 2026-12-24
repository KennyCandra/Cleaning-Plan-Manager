/**
 * React hooks both apps use. React is the one package shared code may import: each app
 * resolves it from its own node_modules (Vite `resolve.dedupe`, Metro `nodeModulesPaths`).
 */
import { useEffect, useState, useSyncExternalStore } from 'react';

import type { Store } from './store';

/** The store's current value, re-rendering when it changes. */
export const useStore = <T,>(store: Store<T>): T => useSyncExternalStore(store.subscribe, store.get);

/** The current time, updated every `intervalMs`, so "Closed 20 min ago" keeps counting. */
export function useNow(intervalMs: number): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), intervalMs);
    return () => clearInterval(timer);
  }, [intervalMs]);
  return now;
}
