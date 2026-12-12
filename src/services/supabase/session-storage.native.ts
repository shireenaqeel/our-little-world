import Constants, { ExecutionEnvironment } from 'expo-constants';

import type { SessionStorage } from './session-storage.types';

// Expo Go doesn't include MMKV, so when the app runs there the session is
// kept in memory only (sign in again after a full restart). Installed builds
// always use the encrypted store, which is only loaded when needed.
function memoryStorage(): SessionStorage {
  const items = new Map<string, string>();
  return {
    async getItem(name) {
      return items.get(name) ?? null;
    },
    async setItem(name, value) {
      items.set(name, value);
    },
    async removeItem(name) {
      items.delete(name);
    },
  };
}

type EncryptedModule = typeof import('./encrypted-session-storage');

function encryptedStorage(): SessionStorage {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const mod: EncryptedModule = require('./encrypted-session-storage');
  return mod.encryptedSessionStorage;
}

export const sessionStorage: SessionStorage =
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient
    ? memoryStorage()
    : encryptedStorage();
