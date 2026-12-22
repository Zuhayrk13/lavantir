import { SEED_USERS } from '@/data/mock/seed/users';

import { contrast, darkEnoughForWhite, textOn } from '../contrast';

test('initials are readable on every profile colour, and white is readable on the darkened version', () => {
  const colors = [...SEED_USERS.map((u) => u.avatarColor), '#0FB5AE', '#FF6F59', '#1F5C46', '#B5654A', '#6C5CE7', '#F2A541', '#FFFFFF'];
  for (const c of colors) {
    expect([c, contrast(textOn(c), c) >= 4.2]).toEqual([c, true]);
    expect([c, contrast('#FFFFFF', darkEnoughForWhite(c)) >= 4.5]).toEqual([c, true]);
  }
  expect(darkEnoughForWhite('#08797A')).toBe('#08797A');
});
