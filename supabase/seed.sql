-- Starter spots (approved). Coordinates are approximate: verify them in the admin screen.
-- The full island import goes in supabase/seed/places.sql (see scripts/import-places.mjs).
insert into public.spots (id, name, region, category, difficulty, description, lng, lat, status, verified, source)
select id, name, region, category, difficulty, description, lng, lat, 'approved', false, 'seed'
from (values
  ('chamarel-waterfall', 'Chamarel Waterfall', 'Black River', 'waterfall', 'easy', 'A 100 m drop of the St Denis river into a lush green gorge, best seen from the upper viewpoint after rain.', 57.3848, -20.4433),
  ('seven-coloured-earth', 'Seven Coloured Earth', 'Black River', 'nature', 'easy', 'Rolling dunes of volcanic sand in red, brown, violet and blue-green that never mix, even after rain.', 57.3733, -20.44),
  ('le-morne-brabant', 'Le Morne Brabant', 'Black River', 'hike', 'hard', 'A UNESCO-listed mountain and symbol of freedom. The hike ends with a view over the lagoon and the underwater "waterfall".', 57.3226, -20.453),
  ('black-river-gorges-viewpoint', 'Black River Gorges Viewpoint', 'Savanne', 'viewpoint', 'easy', 'A sweeping view over the national park’s gorges down to the west coast. Look out for tropicbirds.', 57.429, -20.418),
  ('tamarind-falls', 'Tamarind Falls (7 Cascades)', 'Plaines Wilhems', 'waterfall', 'moderate', 'Seven waterfalls stepping down through the forest. Go with a local guide; the trail is slippery after rain.', 57.47, -20.35),
  ('alexandra-falls', 'Alexandra Falls', 'Savanne', 'waterfall', 'easy', 'A short walk to a lookout over a waterfall framed by native forest, with views to the south coast.', 57.433, -20.428),
  ('trou-aux-cerfs', 'Trou aux Cerfs Crater', 'Curepipe', 'viewpoint', 'easy', 'A dormant volcanic crater in the middle of Curepipe, with a loop path and a 360° view of the island.', 57.5089, -20.3157),
  ('grand-bassin', 'Grand Bassin (Ganga Talao)', 'Savanne', 'heritage', 'easy', 'A sacred crater lake surrounded by temples and statues, the heart of the Maha Shivaratri pilgrimage.', 57.4925, -20.4182),
  ('pieter-both', 'Pieter Both', 'Moka', 'hike', 'hard', 'The mountain with a boulder balanced on its summit. The lower trail is a solid hike; the top needs climbing gear.', 57.56, -20.195),
  ('le-pouce', 'Le Pouce', 'Moka', 'hike', 'moderate', 'A thumb-shaped peak with one of the best views of Port Louis and the north. A good first mountain hike.', 57.5285, -20.1977),
  ('ile-aux-cerfs', 'Île aux Cerfs', 'Flacq', 'beach', 'easy', 'An island of white sand and turquoise water off the east coast, reached by boat from Trou d’Eau Douce.', 57.8, -20.27),
  ('pointe-aux-canonniers', 'Pointe aux Canonniers', 'Pamplemousses', 'beach', 'easy', 'A quiet point with old cannons, a lighthouse and calm water, away from the Grand Baie crowds.', 57.515, -20.007),
  ('gris-gris', 'Gris Gris', 'Savanne', 'viewpoint', 'easy', 'Wild southern cliffs where there is no reef and the ocean crashes straight onto the rocks. Do not swim here.', 57.528, -20.524),
  ('rochester-falls', 'Rochester Falls', 'Savanne', 'waterfall', 'moderate', 'A small waterfall over rectangular basalt columns, hidden among sugar cane fields near Souillac.', 57.526, -20.49),
  ('eureka-house', 'Eureka House', 'Moka', 'heritage', 'easy', 'A colonial Creole mansion with 109 doors, gardens and a path down to a river waterfall.', 57.513, -20.212)
) as v (id, name, region, category, difficulty, description, lng, lat)
on conflict (id) do nothing;
