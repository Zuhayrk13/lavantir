import 'react-native-url-polyfill/auto';
import './webCrypto';

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

import type { SupabaseConfig } from './config';
import { secureStorage } from './secureStorage';

let client: SupabaseClient | null = null;

export function getSupabase(config: SupabaseConfig): SupabaseClient {
  if (client) return client;
  client = createClient(config.url, config.anonKey, {
    auth: {
      storage: secureStorage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
      // Emailed links carry a one-time code that only works in the app that asked for it, never the login itself.
      flowType: 'pkce',
    },
  });
  // Only refresh the login while the app is open (Supabase's recommendation for mobile).
  const c = client;
  AppState.addEventListener('change', (state) => {
    if (state === 'active') c.auth.startAutoRefresh();
    else c.auth.stopAutoRefresh();
  });
  return client;
}
