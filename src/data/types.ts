/** [longitude, latitude], the order Mapbox and GeoJSON use. */
export type LngLat = [number, number];

export type Difficulty = 'easy' | 'moderate' | 'hard';
export type SpotCategory = 'waterfall' | 'beach' | 'viewpoint' | 'hike' | 'nature' | 'heritage';
/** unknown: we are not sure, so the app says "check before you go". */
export type EntryFee = 'free' | 'paid' | 'unknown';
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
  entryFee?: EntryFee;
  /** Why it costs something, or what to know before going. */
  feeNote?: string;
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

/** What the button of a sponsored post does. The app writes the label itself. */
export type SponsoredAction = 'website' | 'menu' | 'book' | 'whatsapp' | 'call';

/** A small ad from a local business, always marked "Sponsored". */
export interface SponsoredPost {
  id: string;
  businessName: string;
  body: string;
  photoUrl: string;
  action: SponsoredAction;
  /** https:// address, or a phone number like +23051234567. */
  target: string;
  /** The place it is near. Without one it only appears in the feed. */
  spotId?: string;
  /** First and last day it runs, YYYY-MM-DD in Mauritius. */
  startsOn: string;
  endsOn: string;
  paused: boolean;
}

/** For admins: how often it was seen and tapped, at most once a day per phone. */
export interface SponsoredReport extends SponsoredPost {
  views: number;
  taps: number;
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

/** most: the most places wins. race: the first to visit `target` places wins. */
export type ChallengeGoal = 'most' | 'race';

export interface Challenge {
  id: string;
  name: string;
  goal: ChallengeGoal;
  target?: number;
  /** Friends can join with this. */
  code: string;
  startsAt: string;
  endsAt: string;
  creatorId: string;
  creatorName: string;
  myStatus: 'invited' | 'joined';
  joinedCount: number;
  /** The places that count, or null when every place does. */
  spotIds: string[] | null;
  /** Places I have visited for this challenge. */
  visitedIds: string[];
}

export interface ChallengeStanding {
  user: User;
  status: 'invited' | 'joined';
  visited: number;
  /** When they reached the target of a race. */
  finishedAt?: string;
  rank: number;
}
