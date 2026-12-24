import { File, Paths } from 'expo-file-system';

/**
 * A JSON value in the app's private folder. Reads are synchronous, so a saved theme or queue is there
 * on the first frame. Secrets do not belong here: the session is in SecureStore.
 */
export function jsonFile<T>(name: string, fallback: T) {
  const file = new File(Paths.document, `${name}.json`);
  return {
    read(): T {
      try {
        return file.exists ? (JSON.parse(file.textSync()) as T) : fallback;
      } catch {
        return fallback;
      }
    },
    write(value: T): void {
      file.write(JSON.stringify(value));
    },
  };
}

/** Photos waiting to be uploaded. Only the name is stored: the app's folder can move after an update. */
export const photoFiles = {
  get: (name: string) => new File(Paths.document, name),

  /** Copies a camera picture out of the cache, which the system may empty at any time. */
  async keep(uri: string): Promise<string> {
    const name = `photo-${Date.now()}.jpg`;
    await new File(uri).copy(new File(Paths.document, name));
    return name;
  },

  remove(name: string): void {
    const file = new File(Paths.document, name);
    if (file.exists) file.delete();
  },
};
