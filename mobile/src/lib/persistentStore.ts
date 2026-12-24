import { createStore, type Store } from '@shared/store';

import { jsonFile } from './storage';

/** A store whose value survives closing the app. `name` is also its file name. */
export function createPersistentStore<T>(name: string, fallback: T): Store<T> {
  const file = jsonFile(name, fallback);
  const store = createStore(file.read());
  return {
    ...store,
    set(next) {
      store.set(next);
      file.write(next);
    },
  };
}
