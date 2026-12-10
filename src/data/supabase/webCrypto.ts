import { CryptoDigestAlgorithm, digest, getRandomValues } from 'expo-crypto';

/**
 * React Native has no built-in web crypto. Without it the Supabase client falls back to guessable random
 * numbers for its login links, so give it the phone's secure ones.
 */
const g = globalThis as { crypto?: unknown };
g.crypto ??= {
  getRandomValues,
  subtle: {
    digest: (algorithm: string, data: BufferSource) => {
      if (algorithm !== 'SHA-256') throw new Error(`Unsupported digest: ${algorithm}`);
      return digest(CryptoDigestAlgorithm.SHA256, data);
    },
  },
};
