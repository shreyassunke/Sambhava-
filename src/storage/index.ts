import AsyncStorage from '@react-native-async-storage/async-storage';

import { createQueue, createStore, type Lock } from './store';

const queue = createQueue();

/** In browsers, Web Locks also cover other tabs. They need HTTPS or localhost. */
const lock: Lock = (task) => {
  const locks = typeof navigator === 'undefined' ? undefined : navigator.locks;
  return queue(async () => (locks ? await locks.request('sambhava', task) : await task()));
};

export const store = createStore(AsyncStorage, lock, () => new Date());

/** Asks the browser not to clear saved data when space runs low. Does nothing on iOS native. */
export async function requestPersistence(): Promise<void> {
  try {
    if (typeof navigator !== 'undefined') await navigator.storage?.persist?.();
  } catch {
    // Best effort: the app works the same either way.
  }
}

export { parseSavedData, StorageError } from './format';
export type { DayEntry, SavedData, StoredRuleset } from './format';
export { rulesetForDate, rulesetForLogging } from './store';
export { pickTextFile, saveTextFile } from './files';
