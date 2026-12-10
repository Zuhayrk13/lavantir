import { parseAuthLink } from '@/lib/authLink';

test('reads tokens from the link fragment', () => {
  expect(parseAuthLink('laventir://auth-callback#access_token=a1&refresh_token=r1&type=recovery&expires_in=3600')).toEqual({
    accessToken: 'a1', refreshToken: 'r1', type: 'recovery', code: undefined, error: undefined,
  });
});

test('reads a PKCE code from the query', () => {
  expect(parseAuthLink('laventir://auth-callback?code=xyz').code).toBe('xyz');
});

test('reports expired links in plain words', () => {
  const link = parseAuthLink('laventir://auth-callback#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired');
  expect(link.error).toBe('Email link is invalid or has expired');
});

test('ignores unrelated links', () => {
  expect(parseAuthLink('laventir://spot/abc')).toEqual({
    accessToken: undefined, refreshToken: undefined, type: undefined, code: undefined, error: undefined,
  });
});
