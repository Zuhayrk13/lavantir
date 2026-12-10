import type { Difficulty, LngLat, SpotCategory } from '@/data/types';

import { distanceMeters, isInMauritius } from './geo';

export type SpotForm = {
  name: string;
  category: SpotCategory;
  difficulty: Difficulty;
  description: string;
  coordinate: LngLat | null;
  photoUris: string[];
};

/** Field → message for every problem; empty when the form can be sent. Mirrors the database rules. */
export function validateSpotForm(f: SpotForm): Partial<Record<'name' | 'coordinate' | 'photos' | 'description', string>> {
  const errors: Partial<Record<'name' | 'coordinate' | 'photos' | 'description', string>> = {};
  const name = f.name.trim();
  if (name.length < 2 || name.length > 80) errors.name = 'Give the spot a name (2 to 80 characters).';
  if (!f.coordinate) errors.coordinate = 'Place the pin on the spot.';
  else if (!isInMauritius(f.coordinate)) errors.coordinate = 'The pin must be in Mauritius.';
  if (f.photoUris.length < 1) errors.photos = 'Add at least one photo so the admin can check the place.';
  else if (f.photoUris.length > 3) errors.photos = 'You can add up to 3 photos.';
  if (f.description.length > 1000) errors.description = 'Keep the description under 1000 characters.';
  return errors;
}

export type RestaurantForm = { name: string; cuisine: string; note: string; coordinate: LngLat | null };

export function validateRestaurantForm(
  f: RestaurantForm,
  spot: LngLat,
): Partial<Record<'name' | 'coordinate' | 'note', string>> {
  const errors: Partial<Record<'name' | 'coordinate' | 'note', string>> = {};
  const name = f.name.trim();
  if (name.length < 2 || name.length > 60) errors.name = 'Add the name of the place (2 to 60 characters).';
  if (!f.coordinate) errors.coordinate = 'Place the pin on the restaurant.';
  else if (distanceMeters(f.coordinate, spot) > 5000) errors.coordinate = 'It must be within 5 km of the spot.';
  if (f.note.length > 280) errors.note = 'Keep the note under 280 characters.';
  return errors;
}
