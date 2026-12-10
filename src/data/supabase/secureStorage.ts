import AsyncStorage from '@react-native-async-storage/async-storage';
import { AESEncryptionKey, aesDecryptAsync, aesEncryptAsync, AESSealedData } from 'expo-crypto';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

/**
 * Keeps the login encrypted on the phone. The key sits in the phone's own secure storage (Android Keystore /
 * iOS Keychain), which holds only small values, so the login itself is stored encrypted next to it.
 */
const KEY_NAME = 'laventir.session-key';
const PREFIX = 'enc1:';
const KEY_OPTIONS: SecureStore.SecureStoreOptions = {
  // Never leaves this phone, not even in a backup.
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
};

let key: Promise<AESEncryptionKey> | null = null;

function getKey(): Promise<AESEncryptionKey> {
  key ??= (async () => {
    const saved = await SecureStore.getItemAsync(KEY_NAME, KEY_OPTIONS);
    if (saved) return AESEncryptionKey.import(saved, 'hex');
    const fresh = await AESEncryptionKey.generate();
    await SecureStore.setItemAsync(KEY_NAME, await fresh.encoded('hex'), KEY_OPTIONS);
    return fresh;
  })().catch((e) => {
    key = null; // Try again next time.
    throw e;
  });
  return key;
}

async function setItem(name: string, value: string): Promise<void> {
  const sealed = await aesEncryptAsync(new TextEncoder().encode(value), await getKey());
  await AsyncStorage.setItem(name, PREFIX + (await sealed.combined('base64')));
}

async function getItem(name: string): Promise<string | null> {
  const raw = await AsyncStorage.getItem(name);
  if (raw === null) return null;
  if (!raw.startsWith(PREFIX)) {
    // Saved by an older version without encryption: encrypt it now, so people stay logged in.
    await setItem(name, raw);
    return raw;
  }
  const secret = await getKey();
  try {
    const bytes = await aesDecryptAsync(AESSealedData.fromCombined(raw.slice(PREFIX.length)), secret);
    return new TextDecoder().decode(bytes as Uint8Array);
  } catch {
    // The key is gone or the data was changed: log in again.
    await AsyncStorage.removeItem(name);
    return null;
  }
}

export const secureStorage =
  Platform.OS === 'web' ? AsyncStorage : { getItem, setItem, removeItem: (name: string) => AsyncStorage.removeItem(name) };
