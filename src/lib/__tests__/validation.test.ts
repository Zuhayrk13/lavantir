import { validateDisplayName, validateEmail, validatePassword } from '@/lib/validation';

test('email', () => {
  expect(validateEmail('a@b.co')).toBeNull();
  expect(validateEmail('  a@b.co ')).toBeNull();
  expect(validateEmail('ab')).toEqual(expect.any(String));
  expect(validateEmail('')).toEqual(expect.any(String));
});

test('password needs at least 8 characters', () => {
  expect(validatePassword('1234567')).toEqual(expect.any(String));
  expect(validatePassword('12345678')).toBeNull();
});

test('display name needs 2 to 30 characters after trimming', () => {
  expect(validateDisplayName(' A ')).toEqual(expect.any(String));
  expect(validateDisplayName('Zuhayr')).toBeNull();
  expect(validateDisplayName('x'.repeat(31))).toEqual(expect.any(String));
});
