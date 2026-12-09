const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** Each returns null when valid, otherwise a message to show the user. */
export function validateEmail(s: string): string | null {
  return EMAIL.test(s.trim()) ? null : 'Enter a valid email address.';
}

export function validatePassword(s: string): string | null {
  return s.length >= 8 ? null : 'Use at least 8 characters.';
}

export function validateDisplayName(s: string): string | null {
  const n = s.trim().length;
  return n >= 2 && n <= 30 ? null : 'Your name should be 2 to 30 characters.';
}
