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

// A sample of supabase/seed/places.sql, for demo mode and tests. Positions © OpenStreetMap contributors.
const spots: SeedSpot[] = [
  { id: 'chamarel-waterfall', name: "Chamarel Waterfall", region: "Black River", category: 'waterfall', difficulty: 'easy', entryFee: 'paid', feeNote: "Inside the Chamarel geopark: one ticket also covers the Seven Coloured Earth.", coordinate: [57.383727, -20.443237], description: "A waterfall of about 100 m dropping into a lush green gorge, seen from the lookout. Best after rain." },
  { id: 'seven-coloured-earth', name: "Seven Coloured Earth", region: "Black River", category: 'nature', difficulty: 'easy', entryFee: 'paid', feeNote: "Inside the Chamarel geopark: one ticket also covers Chamarel Waterfall.", coordinate: [57.373494, -20.440313], description: "Rolling dunes of volcanic earth in red, brown, violet and blue-green that stay separated, even after rain." },
  { id: 'le-morne-brabant', name: "Le Morne Brabant", region: "Black River", category: 'hike', difficulty: 'hard', entryFee: 'free', feeNote: "Free to hike. Guides are optional and paid.", coordinate: [57.324954, -20.454245], description: "A UNESCO-listed mountain and symbol of freedom. The pin marks the cross high above the lagoon, where the hike usually ends." },
  { id: 'black-river-gorges-viewpoint', name: "Black River Gorges Viewpoint", region: "Savanne", category: 'viewpoint', difficulty: 'easy', entryFee: 'free', coordinate: [57.429621, -20.422993], description: "A sweeping view over the national park's gorges down to the west coast. Look out for tropicbirds." },
  { id: 'tamarind-falls', name: "Tamarind Falls (7 Cascades)", region: "Plaines Wilhems", category: 'waterfall', difficulty: 'hard', entryFee: 'free', feeNote: "Free to visit, but you pay for a guide if you take one (recommended).", coordinate: [57.46352, -20.351525], description: "A chain of waterfalls stepping down through the forest. Go with a local guide; the trail is steep and slippery after rain." },
  { id: 'alexandra-falls', name: "Alexandra Falls", region: "Savanne", category: 'waterfall', difficulty: 'easy', entryFee: 'free', coordinate: [57.457327, -20.434108], description: "A short walk to a lookout over a waterfall framed by native forest, with views to the south coast." },
  { id: 'trou-aux-cerfs', name: "Trou aux Cerfs Crater", region: "Plaines Wilhems", category: 'viewpoint', difficulty: 'easy', entryFee: 'free', coordinate: [57.511497, -20.317908], description: "A dormant volcanic crater in Curepipe, with a loop path around the rim and a wide view of the island." },
  { id: 'grand-bassin', name: "Grand Bassin (Ganga Talao)", region: "Savanne", category: 'heritage', difficulty: 'easy', entryFee: 'free', coordinate: [57.493544, -20.41773], description: "A sacred crater lake surrounded by temples and giant statues, the heart of the Maha Shivaratri pilgrimage." },
  { id: 'pieter-both', name: "Pieter Both", region: "Pamplemousses", category: 'hike', difficulty: 'hard', entryFee: 'free', feeNote: "Free to hike. Climbing the top with a guide is paid.", coordinate: [57.556115, -20.191316], description: "The mountain with a boulder balanced on its summit. The lower trail is a solid hike; the top needs a guide and climbing gear." },
  { id: 'le-pouce', name: "Le Pouce", region: "Moka", category: 'hike', difficulty: 'moderate', entryFee: 'free', coordinate: [57.528817, -20.198113], description: "A thumb-shaped peak of 812 m with one of the best views of Port Louis and the north. A good first mountain hike." },
  { id: 'ile-aux-cerfs', name: "Île aux Cerfs", region: "Flacq", category: 'beach', difficulty: 'easy', entryFee: 'paid', feeNote: "You need a boat trip to get there, which you pay for.", coordinate: [57.8038, -20.272035], description: "An island of white sand and turquoise water off the east coast, reached by boat from Trou d'Eau Douce." },
  { id: 'pointe-aux-canonniers', name: "Pointe aux Canonniers", region: "Pamplemousses", category: 'beach', difficulty: 'easy', entryFee: 'free', coordinate: [57.555513, -20.003945], description: "A quiet headland between Mont Choisy and Grand Baie with calm, shallow water." },
  { id: 'gris-gris', name: "Gris Gris", region: "Savanne", category: 'viewpoint', difficulty: 'easy', entryFee: 'free', coordinate: [57.532185, -20.52452], description: "Wild southern cliffs where there is no reef and the ocean crashes onto the rocks. Do not swim here." },
  { id: 'rochester-falls', name: "Rochester Falls", region: "Savanne", category: 'waterfall', difficulty: 'moderate', entryFee: 'free', coordinate: [57.516959, -20.502582], description: "A small waterfall over rectangular basalt columns, hidden among sugar cane fields near Souillac." },
  { id: 'eureka-house', name: "Eureka House", region: "Moka", category: 'heritage', difficulty: 'easy', entryFee: 'paid', feeNote: "You need a ticket to get in.", coordinate: [57.497472, -20.218559], description: "A colonial Creole mansion in Moka with gardens and a path down to the river waterfalls." },
];

export const SEED_SPOTS: Spot[] = spots.map((s) => ({ ...s, gradient: CATEGORY_GRADIENTS[s.category] }));
