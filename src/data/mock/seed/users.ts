import type { User } from '@/data/types';

import { SEED_SPOTS } from './spots';

const names: [string, string][] = [
  ['Anaïs L.', '#FF6F59'], ['Kevin R.', '#0FB5AE'], ['Priya D.', '#1F5C46'], ['Jean-Marc P.', '#B5654A'],
  ['Shreya B.', '#6C5CE7'], ['Yannick T.', '#E17055'], ['Leila M.', '#00A8A8'], ['Ravi S.', '#2E8B57'],
  ['Emma W.', '#D63384'], ['Noah K.', '#F2A541'],
];
const counts = [14, 11, 11, 9, 7, 6, 4, 3, 2, 1];

export const SEED_USERS: User[] = names.map(([displayName, avatarColor], i) => ({
  id: `seed-user-${i + 1}`,
  displayName,
  email: `sample${i + 1}@laventir.example`,
  avatarColor,
}));

export const SEED_USER_DISCOVERIES: Record<string, string[]> = Object.fromEntries(
  SEED_USERS.map((u, i) => [u.id, SEED_SPOTS.slice(i % 3, (i % 3) + counts[i]).map((s) => s.id)]),
);
