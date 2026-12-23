import type {
  Challenge,
  ChallengeGoal,
  ChallengeStanding,
  Difficulty,
  Discovery,
  FeedPost,
  LeaderboardEntry,
  LngLat,
  Restaurant,
  SponsoredPost,
  SponsoredReport,
  Spot,
  SpotCategory,
  User,
  UserStats,
} from './types';

export interface SpotRepository {
  list(): Promise<Spot[]>;
  get(id: string): Promise<Spot | null>;
  /** Everyone who has discovered this spot. */
  explorers(id: string): Promise<User[]>;
}

export interface RestaurantRepository {
  listForSpot(spotId: string): Promise<Restaurant[]>;
}

export type AuthErrorCode =
  | 'email-taken'
  | 'invalid-credentials'
  | 'confirm-email'
  | 'email-not-confirmed'
  | 'weak-password'
  | 'rate-limited'
  | 'network';

const AUTH_MESSAGES: Record<AuthErrorCode, string> = {
  'email-taken': 'An account with this email already exists.',
  'invalid-credentials': 'Wrong email or password.',
  'confirm-email': 'Check your email: we sent you a link to confirm your account.',
  'email-not-confirmed': 'Confirm your email first. Check your inbox for the link we sent.',
  'weak-password': 'Choose a stronger password (at least 8 characters, with a letter and a number).',
  'rate-limited': 'Too many attempts. Please wait a minute and try again.',
  network: 'No internet connection. Check your connection and try again.',
};

/** confirm-email is not a failure: sign-up worked and the account waits for the emailed link. */
export class AuthError extends Error {
  constructor(public readonly code: AuthErrorCode) {
    super(AUTH_MESSAGES[code]);
    this.name = 'AuthError';
  }
}

/** No connection: the same request can work later. */
export class OfflineError extends Error {
  constructor(message = 'No internet connection. Please try again.') {
    super(message);
    this.name = 'OfflineError';
  }
}

/** The backend understood an unlock and said no (too far, too fast…). Trying again will not help. */
export class RefusedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'RefusedError';
  }
}

export interface AuthRepository {
  current(): Promise<User | null>;
  signUp(input: { displayName: string; email: string; password: string }): Promise<User>;
  signIn(input: { email: string; password: string }): Promise<User>;
  signOut(): Promise<void>;
  updateProfile(userId: string, input: { displayName: string; bio: string }): Promise<User>;
  /** Upload a new profile photo (a local file) and return the updated user. */
  updateAvatar(userId: string, localUri: string): Promise<User>;
  /** Email a password-reset link. */
  resetPassword(email: string): Promise<void>;
  /** Finish sign-in from an emailed link (account confirmation or password reset). Backend only. */
  completeFromLink?(url: string): Promise<{ user: User; recovery: boolean }>;
  /** Set a new password for the signed-in user (after a reset link). Backend only. */
  setNewPassword?(password: string): Promise<void>;
  /** Delete the account and everything personal in it, after checking the password. Backend only. */
  deleteAccount?(email: string, password: string): Promise<void>;
  /** Called with null when the login ends on its own (expired, signed out elsewhere). */
  subscribe?(listener: (signedIn: boolean) => void): () => void;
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
  /**
   * Idempotent: returns the existing discovery if the spot was already discovered.
   * Being there also scores in your running challenges, even for places you already knew.
   * `at` is where the user is; the backend checks it is within 200 m of the spot.
   * `when` is the time they were there, for unlocks sent later (ISO). Now when left out.
   */
  discover(userId: string, spotId: string, at?: LngLat, when?: string): Promise<Discovery>;
}

export interface NewPost {
  author: User;
  spotId: string;
  caption: string;
  /** 1–4 local photo files. */
  imageUris: string[];
}

export type FeedScope = 'everyone' | 'following';

export interface FeedQuery {
  scope?: FeedScope;
  /** Only posts older than this ISO time (paging). */
  before?: string;
  /** Only this person's posts. */
  authorId?: string;
  /** Only posts about this spot. */
  spotId?: string;
}

export interface FeedRepository {
  /** Newest first. Never includes removed posts or people you blocked (or who blocked you). */
  list(query?: FeedQuery): Promise<FeedPost[]>;
  create(input: NewPost): Promise<FeedPost>;
  /** Delete your own post. */
  remove(postId: string): Promise<void>;
}

export interface NewSpotInput {
  name: string;
  category: SpotCategory;
  difficulty: Difficulty;
  description: string;
  region: string;
  coordinate: LngLat;
  /** 1–3 local photo files. */
  photoUris: string[];
}

export interface NewRestaurantInput {
  spotId: string;
  name: string;
  cuisine: string;
  priceLevel: 1 | 2 | 3;
  note: string;
  coordinate: LngLat;
}

export interface SubmissionRepository {
  /** Sends a new spot for approval. It never counts as discovered for its author. */
  submitSpot(userId: string, input: NewSpotInput): Promise<Spot>;
  suggestRestaurant(userId: string, input: NewRestaurantInput): Promise<Restaurant>;
  /** Spots this person submitted, with their review status. */
  mine(userId: string): Promise<Spot[]>;
}

export type ReportReason = 'spam' | 'inappropriate' | 'wrong_place' | 'other';

export interface ModerationRepository {
  report(postId: string, reason: ReportReason, details?: string): Promise<void>;
  block(userId: string, otherId: string): Promise<void>;
  unblock(userId: string, otherId: string): Promise<void>;
  blocked(userId: string): Promise<string[]>;
}

export interface AdminReport {
  id: string;
  postId: string;
  reason: ReportReason;
  details?: string;
  reportCount: number;
  reportedAt: string;
  caption: string;
  author: { id: string; displayName: string };
  spotId: string;
  imageUris: string[];
}

export type SpotPatch = Partial<Pick<Spot, 'name' | 'region' | 'category' | 'difficulty' | 'description' | 'coordinate' | 'entryFee' | 'feeNote'>>;

/** Only works for admins; the backend refuses everyone else. */
export interface AdminRepository {
  pendingSpots(): Promise<Spot[]>;
  pendingRestaurants(): Promise<Restaurant[]>;
  /** Approved but not yet checked (imported places). */
  unverifiedSpots(): Promise<Spot[]>;
  reports(): Promise<AdminReport[]>;
  /** Rejecting needs a reason, which the submitter sees. Approving also marks the spot verified. */
  reviewSpot(spotId: string, approve: boolean, reason?: string): Promise<void>;
  reviewRestaurant(restaurantId: string, approve: boolean, reason?: string): Promise<void>;
  resolveReport(reportId: string, removePost: boolean): Promise<void>;
  updateSpot(spotId: string, patch: SpotPatch): Promise<void>;
}

export interface NewChallenge {
  name: string;
  goal: ChallengeGoal;
  /** Number of places to visit (race only). */
  target?: number;
  /** ISO time; now when left out. */
  startsAt?: string;
  /** 1 hour to 90 days. */
  hours: number;
  /** Places that count, or null for every place. */
  spotIds: string[] | null;
  inviteIds: string[];
}

export interface ChallengeRepository {
  /** People you can invite: you follow them or they follow you. */
  friends(userId: string): Promise<User[]>;
  /** Challenges I joined or am invited to. */
  mine(userId: string): Promise<Challenge[]>;
  standings(userId: string, id: string): Promise<ChallengeStanding[]>;
  /** Returns the new challenge's id. */
  create(userId: string, input: NewChallenge): Promise<string>;
  invite(id: string, userIds: string[]): Promise<void>;
  /** Join with a friend's code. Returns the challenge's id. */
  join(userId: string, code: string): Promise<string>;
  accept(userId: string, id: string): Promise<void>;
  /** Decline or leave. When the creator leaves, the challenge is deleted. */
  leave(userId: string, id: string): Promise<void>;
  /** Creator only. */
  removeMember(id: string, userId: string): Promise<void>;
}

export type SponsoredInput = Omit<SponsoredPost, 'id' | 'photoUrl' | 'paused'> & {
  /** A new local photo. Left out when an existing ad keeps its photo. */
  photoUri?: string;
};

export interface SponsoredRepository {
  /** Ads running today. */
  active(): Promise<SponsoredPost[]>;
  /** Adds one view or tap to today's total. Never says who. */
  count(id: string, tapped: boolean): Promise<void>;
  /** Admins only, like everything below: every ad with its numbers, newest first. */
  all(): Promise<SponsoredReport[]>;
  /** Adds an ad, or changes the one with this id. */
  save(userId: string, input: SponsoredInput, id?: string): Promise<void>;
  setPaused(id: string, paused: boolean): Promise<void>;
  remove(id: string): Promise<void>;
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
  submissions: SubmissionRepository;
  moderation: ModerationRepository;
  admin: AdminRepository;
  challenges: ChallengeRepository;
  sponsored: SponsoredRepository;
  /** Sends what was done without signal. Only for backends that need a connection. */
  sync?(userId: string): Promise<void>;
}
