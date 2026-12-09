import type { Discovery, FeedPost, LeaderboardEntry, Restaurant, Spot, User, UserStats } from './types';

export interface SpotRepository {
  list(): Promise<Spot[]>;
  get(id: string): Promise<Spot | null>;
  /** Everyone who has discovered this spot. */
  explorers(id: string): Promise<User[]>;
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
  updateProfile(userId: string, input: { displayName: string; bio: string }): Promise<User>;
}

/** Per-user sets of ids: saved spots, liked posts, followed users. */
export type UserListName = 'saved' | 'liked' | 'following';

export interface UserListRepository {
  get(userId: string, list: UserListName): Promise<string[]>;
  /** Returns true if the id is now in the list. */
  toggle(userId: string, list: UserListName, id: string): Promise<boolean>;
}

export interface UserRepository {
  get(id: string): Promise<User | null>;
  stats(id: string): Promise<UserStats>;
}

export interface DiscoveryRepository {
  listForUser(userId: string): Promise<Discovery[]>;
  /** Idempotent: returns the existing discovery if the spot was already discovered. */
  discover(userId: string, spotId: string): Promise<Discovery>;
}

export interface NewPost {
  author: User;
  spotId: string;
  caption: string;
  imageUri: string;
}

export interface FeedRepository {
  /** Newest first. */
  list(): Promise<FeedPost[]>;
  create(input: NewPost): Promise<FeedPost>;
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
  lists: UserListRepository;
  users: UserRepository;
}
