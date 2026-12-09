import type { FeedPost } from '@/data/types';

import { SEED_SPOTS } from './spots';
import { SEED_USERS } from './users';

const captions: [string, string][] = [
  ['chamarel-waterfall', 'Went after two days of rain. The falls were roaring 🌊'],
  ['le-morne-brabant', 'Started at 5am, worth every step for this view.'],
  ['gris-gris', 'The wildest side of the island. Stay away from the edge!'],
  ['trou-aux-cerfs', 'Sunset loop around the crater with the whole island below.'],
  ['ile-aux-cerfs', 'Took the early boat, had the sandbank to ourselves.'],
  ['rochester-falls', 'Hidden in the cane fields, I almost drove past it.'],
  ['le-pouce', 'First mountain hike done ✅ Port Louis looks tiny from up here.'],
  ['eureka-house', '109 doors and a waterfall at the bottom of the garden.'],
  ['seven-coloured-earth', 'Still can’t believe the colours don’t mix.'],
];

const spotGradient = (id: string) => SEED_SPOTS.find((s) => s.id === id)!.gradient;

export const SEED_FEED: FeedPost[] = captions.map(([spotId, caption], i) => ({
  id: `seed-post-${i + 1}`,
  author: SEED_USERS[i % SEED_USERS.length],
  spotId,
  caption,
  createdAt: new Date(Date.UTC(2026, 11, 8 - i, 9 + i)).toISOString(),
  likes: 12 + ((i * 37) % 140),
  gradient: spotGradient(spotId),
}));
