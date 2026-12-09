import type { User } from '@/data/types';

import { SEED_SPOTS } from './spots';

const names: [string, string][] = [
  ['Anaïs L.', '#FF6F59'], ['Kevin R.', '#0FB5AE'], ['Priya D.', '#1F5C46'], ['Jean-Marc P.', '#B5654A'],
  ['Shreya B.', '#6C5CE7'], ['Yannick T.', '#E17055'], ['Leila M.', '#00A8A8'], ['Ravi S.', '#2E8B57'],
  ['Emma W.', '#D63384'], ['Noah K.', '#F2A541'],
];
const counts = [14, 11, 11, 9, 7, 6, 4, 3, 2, 1];
const bios = [
  'Chasing every waterfall on the island 🌊',
  'Weekend hiker, weekday engineer.',
  'Born in Curepipe, still discovering it.',
  'Photographer. Sunrise > sunset.',
  'Here for the views and the dholl puri.',
  'Trail runner from Moka.',
  'Beach first, questions later.',
  'Just moved back to Mauritius!',
  'Tourist on a mission: see it all.',
  'Slowly ticking off the south.',
];
const followers = [1840, 920, 760, 1310, 410, 260, 530, 95, 140, 38];

export const SEED_USERS: User[] = names.map(([displayName, avatarColor], i) => ({
  id: `seed-user-${i + 1}`,
  displayName,
  email: `sample${i + 1}@laventir.example`,
  avatarColor,
  bio: bios[i],
}));

export const SEED_FOLLOWERS: Record<string, number> = Object.fromEntries(SEED_USERS.map((u, i) => [u.id, followers[i]]));

export const SEED_USER_DISCOVERIES: Record<string, string[]> = Object.fromEntries(
  SEED_USERS.map((u, i) => [u.id, SEED_SPOTS.slice(i % 3, (i % 3) + counts[i]).map((s) => s.id)]),
);
