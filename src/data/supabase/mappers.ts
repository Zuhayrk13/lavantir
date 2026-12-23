import { CATEGORY_GRADIENTS } from '@/data/mock/seed/spots';
import { AuthError, OfflineError, RefusedError, type AdminReport, type ReportReason } from '@/data/repositories';
import type {
  Challenge,
  ChallengeGoal,
  ChallengeStanding,
  Difficulty,
  EntryFee,
  FeedPost,
  Restaurant,
  ReviewStatus,
  SponsoredAction,
  SponsoredPost,
  Spot,
  SpotCategory,
  User,
} from '@/data/types';

export type Bucket = 'avatars' | 'spot-photos' | 'post-photos';

/** Public URL of a stored photo (all Laventir buckets are public-read). */
export function publicUrl(baseUrl: string, bucket: Bucket, path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  const encoded = path.split('/').map(encodeURIComponent).join('/');
  return `${baseUrl.replace(/\/$/, '')}/storage/v1/object/public/${bucket}/${encoded}`;
}

export type ProfileRow = {
  id: string;
  display_name: string;
  bio: string | null;
  avatar_path: string | null;
  avatar_color: string;
};

export function userFromProfile(baseUrl: string, row: ProfileRow): User {
  return {
    id: row.id,
    displayName: row.display_name,
    email: '',
    avatarColor: row.avatar_color,
    bio: row.bio ?? undefined,
    avatarUrl: publicUrl(baseUrl, 'avatars', row.avatar_path),
  };
}

/** A lighter user (from leaderboard / explorers / feed rows). */
export function userFromSummary(
  baseUrl: string,
  row: { user_id: string; display_name: string; avatar_path: string | null; avatar_color: string },
): User {
  return userFromProfile(baseUrl, {
    id: row.user_id,
    display_name: row.display_name,
    bio: null,
    avatar_path: row.avatar_path,
    avatar_color: row.avatar_color,
  });
}

export type SpotRow = {
  id: string;
  name: string;
  region: string;
  category: SpotCategory;
  difficulty: Difficulty;
  description: string;
  entry_fee: EntryFee;
  fee_note: string;
  lng: number;
  lat: number;
  status: ReviewStatus;
  rejection_reason: string | null;
  verified: boolean;
  created_by: string | null;
  spot_photos?: { path: string; position: number }[];
};

export const SPOT_COLUMNS =
  'id, name, region, category, difficulty, description, entry_fee, fee_note, lng, lat, status, rejection_reason, verified, created_by, spot_photos(path, position)';

export function spotFromRow(baseUrl: string, row: SpotRow): Spot {
  const photos = [...(row.spot_photos ?? [])].sort((a, b) => a.position - b.position);
  return {
    id: row.id,
    name: row.name,
    region: row.region,
    category: row.category,
    description: row.description,
    coordinate: [row.lng, row.lat],
    difficulty: row.difficulty,
    gradient: CATEGORY_GRADIENTS[row.category] ?? CATEGORY_GRADIENTS.nature,
    entryFee: row.entry_fee,
    feeNote: row.fee_note || undefined,
    status: row.status,
    rejectionReason: row.rejection_reason ?? undefined,
    verified: row.verified,
    createdBy: row.created_by ?? undefined,
    photoUrls: photos.length ? photos.map((p) => publicUrl(baseUrl, 'spot-photos', p.path)!) : undefined,
  };
}

export type RestaurantRow = {
  id: string;
  spot_id: string;
  name: string;
  cuisine: string;
  price_level: 1 | 2 | 3;
  note: string;
  lng: number;
  lat: number;
  status: ReviewStatus;
  rejection_reason: string | null;
  created_by: string | null;
};

export function restaurantFromRow(row: RestaurantRow): Restaurant {
  return {
    id: row.id,
    spotId: row.spot_id,
    name: row.name,
    cuisine: row.cuisine,
    priceLevel: row.price_level,
    note: row.note,
    coordinate: [row.lng, row.lat],
    status: row.status,
    rejectionReason: row.rejection_reason ?? undefined,
    createdBy: row.created_by ?? undefined,
  };
}

export type FeedRow = {
  id: string;
  author_id: string;
  author_name: string;
  author_avatar_path: string | null;
  author_avatar_color: string;
  spot_id: string;
  spot_name: string;
  caption: string;
  created_at: string;
  like_count: number;
  liked_by_me: boolean;
  photo_paths: string[];
};

/**
 * `likes` excludes my own like: the screens show `likes + (liked ? 1 : 0)` so a tap updates instantly.
 */
export function postFromFeedRow(baseUrl: string, row: FeedRow): FeedPost {
  return {
    id: row.id,
    author: userFromSummary(baseUrl, {
      user_id: row.author_id,
      display_name: row.author_name,
      avatar_path: row.author_avatar_path,
      avatar_color: row.author_avatar_color,
    }),
    spotId: row.spot_id,
    caption: row.caption,
    createdAt: row.created_at,
    likes: Math.max(0, row.like_count - (row.liked_by_me ? 1 : 0)),
    gradient: CATEGORY_GRADIENTS.nature,
    imageUris: row.photo_paths.map((p) => publicUrl(baseUrl, 'post-photos', p)!),
  };
}

export type AdminReportRow = {
  report_id: string;
  post_id: string;
  reason: ReportReason;
  details: string | null;
  reported_at: string;
  report_count: number;
  post_caption: string;
  post_author_id: string;
  post_author_name: string;
  spot_id: string;
  photo_paths: string[];
};

export function reportFromRow(baseUrl: string, row: AdminReportRow): AdminReport {
  return {
    id: row.report_id,
    postId: row.post_id,
    reason: row.reason,
    details: row.details ?? undefined,
    reportCount: row.report_count,
    reportedAt: row.reported_at,
    caption: row.post_caption,
    author: { id: row.post_author_id, displayName: row.post_author_name },
    spotId: row.spot_id,
    imageUris: row.photo_paths.map((p) => publicUrl(baseUrl, 'post-photos', p)!),
  };
}

export type ChallengeRow = {
  id: string;
  name: string;
  goal: ChallengeGoal;
  target: number | null;
  code: string;
  starts_at: string;
  ends_at: string;
  creator_id: string;
  creator_name: string;
  my_status: 'invited' | 'joined';
  joined_count: number;
  spot_ids: string[] | null;
  visited_ids: string[];
};

export function challengeFromRow(row: ChallengeRow): Challenge {
  return {
    id: row.id,
    name: row.name,
    goal: row.goal,
    target: row.target ?? undefined,
    code: row.code,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    creatorId: row.creator_id,
    creatorName: row.creator_name,
    myStatus: row.my_status,
    joinedCount: row.joined_count,
    spotIds: row.spot_ids,
    visitedIds: row.visited_ids,
  };
}

export type StandingRow = Parameters<typeof userFromSummary>[1] & {
  status: 'invited' | 'joined';
  visited: number;
  finished_at: string | null;
  rank: number;
};

export function standingFromRow(baseUrl: string, row: StandingRow): ChallengeStanding {
  return {
    user: userFromSummary(baseUrl, row),
    status: row.status,
    visited: row.visited,
    finishedAt: row.finished_at ?? undefined,
    rank: row.rank,
  };
}

export type SponsoredRow = {
  id: string;
  business_name: string;
  body: string;
  photo_path: string;
  action: SponsoredAction;
  target: string;
  spot_id: string | null;
  starts_on: string;
  ends_on: string;
  paused: boolean;
};

export function sponsoredFromRow(baseUrl: string, row: SponsoredRow): SponsoredPost {
  return {
    id: row.id,
    businessName: row.business_name,
    body: row.body,
    photoUrl: publicUrl(baseUrl, 'post-photos', row.photo_path)!,
    action: row.action,
    target: row.target,
    spotId: row.spot_id ?? undefined,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    paused: row.paused,
  };
}

type ErrorLike = { message?: string; code?: string; status?: number; name?: string };

export function authErrorFrom(error: ErrorLike): AuthError {
  const msg = (error.message ?? '').toLowerCase();
  // Never tell someone who is offline that their password is wrong.
  if (error.name === 'AuthRetryableFetchError' || /network request failed|fetch failed|failed to fetch/.test(msg)) {
    return new AuthError('network');
  }
  if (error.status === 429 || error.code === 'over_request_rate_limit' || msg.includes('rate limit')) return new AuthError('rate-limited');
  if (error.code === 'weak_password' || msg.includes('password should')) return new AuthError('weak-password');
  if (msg.includes('not confirmed')) return new AuthError('email-not-confirmed');
  if (msg.includes('already registered') || error.code === 'user_already_exists') return new AuthError('email-taken');
  return new AuthError('invalid-credentials');
}

const FRIENDLY: [RegExp, string][] = [
  [/too_far/, 'You need to be within 200 m of the spot to unlock it.'],
  [/too_fast/, 'That was very quick! You just checked in somewhere far away. Try again in a little while.'],
  [/daily_limit/, 'You have done this a lot today. Please try again tomorrow.'],
  [/post_not_found/, 'This post is not available any more.'],
  [/login_again/, 'Please enter your password again.'],
  [/spot_not_found/, 'This spot is not available any more.'],
  [/discover_first/, 'You can only post spots you have discovered.'],
  [/within 5 km/, 'The restaurant must be within 5 km of the spot.'],
  [/1 to 3 photos/, 'Add between 1 and 3 photos.'],
  [/1 to 4 photos/, 'Add between 1 and 4 photos.'],
  [/rejection needs a reason/, 'Add a reason so the person knows why.'],
  [/challenge_not_found/, 'No challenge found. Check the code, or ask your friend to invite you again.'],
  [/challenge_over/, 'This challenge has already finished.'],
  [/challenge_full/, 'This challenge is full (20 people).'],
  [/not_friends/, 'You can only invite people you follow or who follow you.'],
  [/too_many_challenges/, 'You already have 10 challenges running. Finish or delete one first.'],
  [/target_too_high/, 'The target is higher than the number of places allowed.'],
  [/no_places/, 'Choose at least one place.'],
  [/admins only/, 'Only admins can do this.'],
  [/too_old/, 'This unlock was made too long ago. Unlocks without signal are kept for three days.'],
  [/sponsored.*schema cache/i, 'The online database needs its latest update first. See docs/sponsored-posts.md.'],
  [/not_signed_in|JWT/i, 'Please log in again.'],
];

const NO_CONNECTION = /network request failed|fetch failed|failed to fetch|request timed out|timeout/i;
/** The database looked at the unlock and said no: sending it again cannot change that. */
const REFUSED = /too_far|too_fast|too_old|spot_not_found/;

/** An Error whose message can be shown to people. */
export function friendlyError(error: ErrorLike): Error {
  const msg = error.message ?? '';
  if (NO_CONNECTION.test(msg)) return new OfflineError();
  for (const [re, text] of FRIENDLY) if (re.test(msg)) return REFUSED.test(msg) ? new RefusedError(text) : new Error(text);
  return new Error('Something went wrong. Please try again.');
}
