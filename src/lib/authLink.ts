export type AuthLink = {
  accessToken?: string;
  refreshToken?: string;
  /** signup, recovery (password reset), magiclink… */
  type?: string;
  code?: string;
  error?: string;
};

/** Reads what Supabase puts on the link in its emails (confirm account, reset password). */
export function parseAuthLink(url: string): AuthLink {
  const params = new Map<string, string>();
  const [beforeHash, hash = ''] = url.split('#');
  const query = beforeHash.includes('?') ? beforeHash.slice(beforeHash.indexOf('?') + 1) : '';
  for (const part of [query, hash]) {
    for (const pair of part.split('&')) {
      if (!pair) continue;
      const [k, v = ''] = pair.split('=');
      params.set(decodeURIComponent(k), decodeURIComponent(v.replace(/\+/g, ' ')));
    }
  }
  return {
    accessToken: params.get('access_token'),
    refreshToken: params.get('refresh_token'),
    type: params.get('type'),
    code: params.get('code'),
    error: params.get('error_description') ?? params.get('error') ?? undefined,
  };
}
