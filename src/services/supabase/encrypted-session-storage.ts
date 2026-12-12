import {
  AESEncryptionKey,
  AESKeySize,
  AESSealedData,
  aesDecryptAsync,
  aesEncryptAsync,
} from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { createMMKV } from 'react-native-mmkv';

import type { SessionStorage } from './session-storage.types';

// The auth session is encrypted with AES-256-GCM. The key lives in the
// Android Keystore (via SecureStore); only ciphertext is written to MMKV.
// SecureStore alone can't hold a full session (≈2 KB value limit).

const KEY_NAME = 'olw.session-key.v1';
const store = createMMKV({ id: 'olw-session' });
const encoder = new TextEncoder();
const decoder = new TextDecoder();

let keyPromise: Promise<AESEncryptionKey> | null = null;

function getKey(): Promise<AESEncryptionKey> {
  keyPromise ??= (async () => {
    const existing = await SecureStore.getItemAsync(KEY_NAME);
    if (existing) return AESEncryptionKey.import(existing, 'base64');

    const key = await AESEncryptionKey.generate(AESKeySize.AES256);
    await SecureStore.setItemAsync(KEY_NAME, await key.encoded('base64'), {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    return key;
  })().catch((error: unknown) => {
    keyPromise = null;
    throw error;
  });
  return keyPromise;
}

export const encryptedSessionStorage: SessionStorage = {
  async getItem(name) {
    const sealed = store.getString(name);
    if (!sealed) return null;
    try {
      const plaintext = await aesDecryptAsync(AESSealedData.fromCombined(sealed), await getKey(), {
        output: 'bytes',
      });
      return decoder.decode(plaintext);
    } catch {
      // Unreadable (e.g. key lost after reinstall): drop it and sign in again.
      store.remove(name);
      return null;
    }
  },
  async setItem(name, value) {
    const sealed = await aesEncryptAsync(encoder.encode(value), await getKey());
    store.set(name, await sealed.combined('base64'));
  },
  async removeItem(name) {
    store.remove(name);
  },
};
