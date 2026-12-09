/** [longitude, latitude], the order Mapbox and GeoJSON use. */
export type LngLat = [number, number];

export type Difficulty = 'easy' | 'moderate' | 'hard';
export type SpotCategory = 'waterfall' | 'beach' | 'viewpoint' | 'hike' | 'nature' | 'heritage';

export interface Spot {
  id: string;
  name: string;
  region: string;
  category: SpotCategory;
  description: string;
  coordinate: LngLat;
  difficulty: Difficulty;
  gradient: [string, string];
}

export interface Restaurant {
  id: string;
  spotId: string;
  name: string;
  cuisine: string;
  priceLevel: 1 | 2 | 3;
  note: string;
  coordinate: LngLat;
  /** Stage 1 restaurants are fictional placeholders. */
  isSample: true;
}

export interface User {
  id: string;
  displayName: string;
  email: string;
  avatarColor: string;
  bio?: string;
}

export interface Discovery {
  spotId: string;
  userId: string;
  /** ISO timestamp */
  discoveredAt: string;
}

export interface FeedPost {
  id: string;
  author: User;
  spotId: string;
  caption: string;
  createdAt: string;
  likes: number;
  gradient: [string, string];
  /** Local photo for user uploads; seed posts use the gradient instead. */
  imageUri?: string;
}

export interface UserStats {
  discoveredSpotIds: string[];
  followers: number;
  following: number;
}

export interface LeaderboardEntry {
  user: User;
  discoveredCount: number;
  rank: number;
}
