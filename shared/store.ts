export interface Store<T> {
  get(): T;
  set(next: T): void;
  /** Returns the unsubscribe function, so a store works directly with React's `useSyncExternalStore`. */
  subscribe(listener: () => void): () => void;
}

/** A minimal observable value, readable inside and outside React. */
export function createStore<T>(initial: T): Store<T> {
  let value = initial;
  const listeners = new Set<() => void>();
  return {
    get: () => value,
    set(next) {
      value = next;
      listeners.forEach((listener) => listener());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
  };
}
