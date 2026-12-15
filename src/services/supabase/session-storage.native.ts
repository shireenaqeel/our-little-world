import Constants, { ExecutionEnvironment } from 'expo-constants';
import { TurboModuleRegistry } from 'react-native';

import type { SessionStorage } from './session-storage.types';

// Expo Go doesn't include MMKV (or the Nitro module it runs on), so there the
// session is kept in memory only (sign in again after a full restart).
// Installed builds use the encrypted store, which is only loaded when its
// native module is present. Android's Expo Go doesn't always report itself as
// Expo Go, so the native module is checked directly as well.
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

const canEncrypt =
  Constants.executionEnvironment !== ExecutionEnvironment.StoreClient &&
  TurboModuleRegistry.get('NitroModules') != null;

export const sessionStorage: SessionStorage = canEncrypt ? encryptedStorage() : memoryStorage();
