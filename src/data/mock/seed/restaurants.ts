import type { LngLat, Restaurant } from '@/data/types';

import { SEED_SPOTS } from './spots';

type Entry = { name: string; cuisine: string; priceLevel: 1 | 2 | 3; note: string; offset: LngLat };

// Fictional sample places. Real restaurants will be added by users in a later stage.
const TEMPLATES: Entry[] = [
  { name: 'Ti Kaz Dholl Puri', cuisine: 'Street food', priceLevel: 1, note: 'Dholl puri with rougaille and chutney, made to order.', offset: [0.008, 0.005] },
  { name: 'Lakaz Mamie', cuisine: 'Creole home cooking', priceLevel: 2, note: 'Family table, daily curry and fresh palm heart salad.', offset: [-0.01, 0.009] },
  { name: 'Lor Lagon', cuisine: 'Seafood', priceLevel: 2, note: 'Octopus curry and grilled fish of the day.', offset: [0.012, -0.008] },
  { name: 'Boutik Mine Frit', cuisine: 'Sino-Mauritian', priceLevel: 1, note: 'Fried noodles and boulettes in a tiny roadside shop.', offset: [-0.007, -0.011] },
  { name: 'Lavann Dite', cuisine: 'Café', priceLevel: 1, note: 'Vanilla tea, gato pima and coconut cake.', offset: [0.004, 0.013] },
  { name: 'Ti Resto Bord Larivier', cuisine: 'Creole', priceLevel: 2, note: 'Venison curry by the river, weekends only.', offset: [-0.013, 0.002] },
];

export const SEED_RESTAURANTS: Restaurant[] = SEED_SPOTS.flatMap((spot, i) => {
  const picks = [TEMPLATES[i % TEMPLATES.length], TEMPLATES[(i + 2) % TEMPLATES.length], TEMPLATES[(i + 4) % TEMPLATES.length]];
  const count = i % 2 === 0 ? 3 : 2;
  return picks.slice(0, count).map((t, j) => ({
    id: `${spot.id}--r${j + 1}`,
    spotId: spot.id,
    name: t.name,
    cuisine: t.cuisine,
    priceLevel: t.priceLevel,
    note: t.note,
    coordinate: [spot.coordinate[0] + t.offset[0], spot.coordinate[1] + t.offset[1]] as LngLat,
    isSample: true as const,
  }));
});
