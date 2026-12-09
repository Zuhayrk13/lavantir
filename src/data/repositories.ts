import type { Discovery, FeedPost, LeaderboardEntry, Restaurant, Spot, User } from './types';

export interface SpotRepository {
  list(): Promise<Spot[]>;
  get(id: string): Promise<Spot | null>;
}

export interface RestaurantRepository {
  listForSpot(spotId: string): Promise<Restaurant[]>;
}

export type AuthErrorCode = 'email-taken' | 'invalid-credentials';

export class AuthError extends Error {
  constructor(public readonly code: AuthErrorCode) {
    super(code === 'email-taken' ? 'An account with this email already exists.' : 'Wrong email or password.');
    this.name = 'AuthError';
  }
}

export interface AuthRepository {
  current(): Promise<User | null>;
  signUp(input: { displayName: string; email: string; password: string }): Promise<User>;
  signIn(input: { email: string; password: string }): Promise<User>;
  signOut(): Promise<void>;
}

export interface DiscoveryRepository {
  listForUser(userId: string): Promise<Discovery[]>;
  /** Idempotent: returns the existing discovery if the spot was already discovered. */
  discover(userId: string, spotId: string): Promise<Discovery>;
}

export interface FeedRepository {
  list(): Promise<FeedPost[]>;
}

export interface LeaderboardRepository {
  list(): Promise<LeaderboardEntry[]>;
}

export interface Repositories {
  spots: SpotRepository;
  restaurants: RestaurantRepository;
  auth: AuthRepository;
  discoveries: DiscoveryRepository;
  feed: FeedRepository;
  leaderboard: LeaderboardRepository;
}
