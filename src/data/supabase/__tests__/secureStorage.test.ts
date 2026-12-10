import AsyncStorage from '@react-native-async-storage/async-storage';

import { secureStorage } from '@/data/supabase/secureStorage';

const mockKeys = new Map<string, string>();
jest.mock('expo-secure-store', () => ({
  AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY: 1,
  getItemAsync: async (k: string) => mockKeys.get(k) ?? null,
  setItemAsync: async (k: string, v: string) => void mockKeys.set(k, v),
}));
// Real AES from Node behind the same interface as expo-crypto.
jest.mock('expo-crypto', () => {
  const node = jest.requireActual('crypto');
  class Key {
    raw: Buffer;
    constructor(raw: Buffer) {
      this.raw = raw;
    }
    static generate = async () => new Key(node.randomBytes(32));
    static import = async (s: string) => new Key(Buffer.from(s, 'hex'));
    encoded = async () => this.raw.toString('hex');
  }
  class Sealed {
    all: Buffer;
    constructor(all: Buffer) {
      this.all = all;
    }
    static fromCombined = (s: string) => new Sealed(Buffer.from(s, 'base64'));
    combined = async () => this.all.toString('base64');
  }
  return {
    AESEncryptionKey: Key,
    AESSealedData: Sealed,
    aesEncryptAsync: async (data: Uint8Array, key: Key) => {
      const iv = node.randomBytes(12);
      const c = node.createCipheriv('aes-256-gcm', key.raw, iv);
      const body = Buffer.concat([c.update(data), c.final()]);
      return new Sealed(Buffer.concat([iv, body, c.getAuthTag()]));
    },
    aesDecryptAsync: async ({ all }: Sealed, key: Key) => {
      const d = node.createDecipheriv('aes-256-gcm', key.raw, all.subarray(0, 12));
      d.setAuthTag(all.subarray(-16));
      return new Uint8Array(Buffer.concat([d.update(all.subarray(12, -16)), d.final()]));
    },
  };
});

beforeEach(() => AsyncStorage.clear());

test('the login is readable by the app but not in the stored file', async () => {
  await secureStorage.setItem('login', '{"refresh_token":"sécret"}');
  expect(await AsyncStorage.getItem('login')).not.toContain('refresh_token');
  expect(await secureStorage.getItem('login')).toBe('{"refresh_token":"sécret"}');
  await secureStorage.removeItem('login');
  expect(await secureStorage.getItem('login')).toBeNull();
});

test('a login saved by an older version keeps working and is encrypted', async () => {
  await AsyncStorage.setItem('login', '{"refresh_token":"old"}');
  expect(await secureStorage.getItem('login')).toBe('{"refresh_token":"old"}');
  expect(await AsyncStorage.getItem('login')).not.toContain('old');
  expect(await secureStorage.getItem('login')).toBe('{"refresh_token":"old"}');
});

test('a changed file means logging in again, not a crash', async () => {
  await secureStorage.setItem('login', 'x');
  await AsyncStorage.setItem('login', `${await AsyncStorage.getItem('login')}`.replace(/.{6}$/, 'AAAAAA'));
  expect(await secureStorage.getItem('login')).toBeNull();
});
