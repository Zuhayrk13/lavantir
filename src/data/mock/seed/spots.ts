import type { Spot, SpotCategory } from '@/data/types';

/** Gradient placeholders per category (until licensed photos exist). */
export const CATEGORY_GRADIENTS: Record<SpotCategory, [string, string]> = {
  waterfall: ['#0FB5AE', '#1F5C46'],
  beach: ['#0FB5AE', '#F4E7D3'],
  viewpoint: ['#FF6F59', '#F4E7D3'],
  hike: ['#1F5C46', '#8FBF7F'],
  nature: ['#2E8B57', '#0FB5AE'],
  heritage: ['#B5654A', '#F4E7D3'],
};

type SeedSpot = Omit<Spot, 'gradient'>;

// Coordinates are approximate and must be verified before release.
const spots: SeedSpot[] = [
  { id: 'chamarel-waterfall', name: 'Chamarel Waterfall', region: 'Black River', category: 'waterfall', difficulty: 'easy', coordinate: [57.3848, -20.4433], description: 'A 100 m drop of the St Denis river into a lush green gorge, best seen from the upper viewpoint after rain.' },
  { id: 'seven-coloured-earth', name: 'Seven Coloured Earth', region: 'Black River', category: 'nature', difficulty: 'easy', coordinate: [57.3733, -20.44], description: 'Rolling dunes of volcanic sand in red, brown, violet and blue-green that never mix, even after rain.' },
  { id: 'le-morne-brabant', name: 'Le Morne Brabant', region: 'Black River', category: 'hike', difficulty: 'hard', coordinate: [57.3226, -20.453], description: 'A UNESCO-listed mountain and symbol of freedom. The hike ends with a view over the lagoon and the underwater "waterfall".' },
  { id: 'black-river-gorges-viewpoint', name: 'Black River Gorges Viewpoint', region: 'Savanne', category: 'viewpoint', difficulty: 'easy', coordinate: [57.429, -20.418], description: 'A sweeping view over the national park’s gorges down to the west coast. Look out for tropicbirds.' },
  { id: 'tamarind-falls', name: 'Tamarind Falls (7 Cascades)', region: 'Plaines Wilhems', category: 'waterfall', difficulty: 'moderate', coordinate: [57.47, -20.35], description: 'Seven waterfalls stepping down through the forest. Go with a local guide; the trail is slippery after rain.' },
  { id: 'alexandra-falls', name: 'Alexandra Falls', region: 'Savanne', category: 'waterfall', difficulty: 'easy', coordinate: [57.433, -20.428], description: 'A short walk to a lookout over a waterfall framed by native forest, with views to the south coast.' },
  { id: 'trou-aux-cerfs', name: 'Trou aux Cerfs Crater', region: 'Curepipe', category: 'viewpoint', difficulty: 'easy', coordinate: [57.5089, -20.3157], description: 'A dormant volcanic crater in the middle of Curepipe, with a loop path and a 360° view of the island.' },
  { id: 'grand-bassin', name: 'Grand Bassin (Ganga Talao)', region: 'Savanne', category: 'heritage', difficulty: 'easy', coordinate: [57.4925, -20.4182], description: 'A sacred crater lake surrounded by temples and statues, the heart of the Maha Shivaratri pilgrimage.' },
  { id: 'pieter-both', name: 'Pieter Both', region: 'Moka', category: 'hike', difficulty: 'hard', coordinate: [57.56, -20.195], description: 'The mountain with a boulder balanced on its summit. The lower trail is a solid hike; the top needs climbing gear.' },
  { id: 'le-pouce', name: 'Le Pouce', region: 'Moka', category: 'hike', difficulty: 'moderate', coordinate: [57.5285, -20.1977], description: 'A thumb-shaped peak with one of the best views of Port Louis and the north. A good first mountain hike.' },
  { id: 'ile-aux-cerfs', name: 'Île aux Cerfs', region: 'Flacq', category: 'beach', difficulty: 'easy', coordinate: [57.8, -20.27], description: 'An island of white sand and turquoise water off the east coast, reached by boat from Trou d’Eau Douce.' },
  { id: 'pointe-aux-canonniers', name: 'Pointe aux Canonniers', region: 'Pamplemousses', category: 'beach', difficulty: 'easy', coordinate: [57.515, -20.007], description: 'A quiet point with old cannons, a lighthouse and calm water, away from the Grand Baie crowds.' },
  { id: 'gris-gris', name: 'Gris Gris', region: 'Savanne', category: 'viewpoint', difficulty: 'easy', coordinate: [57.528, -20.524], description: 'Wild southern cliffs where there is no reef and the ocean crashes straight onto the rocks. Do not swim here.' },
  { id: 'rochester-falls', name: 'Rochester Falls', region: 'Savanne', category: 'waterfall', difficulty: 'moderate', coordinate: [57.526, -20.49], description: 'A small waterfall over rectangular basalt columns, hidden among sugar cane fields near Souillac.' },
  { id: 'eureka-house', name: 'Eureka House', region: 'Moka', category: 'heritage', difficulty: 'easy', coordinate: [57.513, -20.212], description: 'A colonial Creole mansion with 109 doors, gardens and a path down to a river waterfall.' },
];

export const SEED_SPOTS: Spot[] = spots.map((s) => ({ ...s, gradient: CATEGORY_GRADIENTS[s.category] }));
