/** [longitude, latitude], the order Mapbox and GeoJSON use. */
export type LngLat = [number, number];

export type Difficulty = 'easy' | 'moderate' | 'hard';
export type SpotCategory = 'waterfall' | 'beach' | 'viewpoint' | 'hike' | 'nature' | 'heritage';
export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export interface Spot {
  id: string;
  name: string;
  region: string;
  category: SpotCategory;
  description: string;
  coordinate: LngLat;
  difficulty: Difficulty;
  gradient: [string, string];
  /** Absent means approved (preset spots). */
  status?: ReviewStatus;
  rejectionReason?: string;
  /** False for imported places an admin has not checked yet. */
  verified?: boolean;
  createdBy?: string;
  /** Real photos (user submissions); without them the app shows an aerial image. */
  photoUrls?: string[];
}

export interface Restaurant {
  id: string;
  spotId: string;
  name: string;
  cuisine: string;
  priceLevel: 1 | 2 | 3;
  note: string;
  coordinate: LngLat;
  /** Fictional placeholders used only in demo mode. */
  isSample?: boolean;
  status?: ReviewStatus;
  rejectionReason?: string;
  createdBy?: string;
}

export interface User {
  id: string;
  displayName: string;
  email: string;
  avatarColor: string;
  bio?: string;
  avatarUrl?: string;
  isAdmin?: boolean;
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
  /** 1–4 photos (local files in demo mode, URLs with Supabase). Seed posts have none and show the spot. */
  imageUris?: string[];
}

export interface UserStats {
  discoveredSpotIds: string[];
  followers: number;
  following: number;
  posts?: number;
}

export interface LeaderboardEntry {
  user: User;
  discoveredCount: number;
  rank: number;
}
