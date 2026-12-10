import type { Difficulty, EntryFee, SpotCategory } from '@/data/types';

export const CATEGORY_LABEL: Record<SpotCategory, string> = {
  waterfall: 'Waterfalls',
  beach: 'Beaches',
  viewpoint: 'Viewpoints',
  hike: 'Hikes',
  nature: 'Nature',
  heritage: 'Heritage',
};

export const CATEGORY_SINGULAR: Record<SpotCategory, string> = {
  waterfall: 'Waterfall',
  beach: 'Beach',
  viewpoint: 'Viewpoint',
  hike: 'Hike',
  nature: 'Nature',
  heritage: 'Heritage',
};

export const CATEGORY_ORDER: SpotCategory[] = ['beach', 'waterfall', 'hike', 'viewpoint', 'nature', 'heritage'];

export const DIFFICULTY_LABEL: Record<Difficulty, string> = { easy: 'Easy', moderate: 'Moderate', hard: 'Hard' };

/** Rough time to enjoy a spot, shown on cards. */
export const VISIT_TIME: Record<Difficulty, string> = { easy: '30–60 min', moderate: '2–3 h', hard: '4–6 h' };

export const FEE_LABEL: Record<EntryFee, string> = { free: 'Free entry', paid: 'Entry fee', unknown: 'Check entry fee' };

export type MapFilter = 'all' | 'saved' | 'undiscovered' | SpotCategory;
