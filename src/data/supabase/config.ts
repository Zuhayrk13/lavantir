export type SupabaseConfig = { url: string; anonKey: string };

/** Read from .env (EXPO_PUBLIC_ values are built into the app). Null means demo mode. */
export function getSupabaseConfig(): SupabaseConfig | null {
  const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
  const anonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '';
  return url && anonKey ? { url, anonKey } : null;
}

export const isDemoMode = () => getSupabaseConfig() === null;
