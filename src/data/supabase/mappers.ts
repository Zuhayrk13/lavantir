import { CATEGORY_GRADIENTS } from '@/data/mock/seed/spots';
import { AuthError, type AdminReport, type ReportReason } from '@/data/repositories';
import type { Difficulty, FeedPost, Restaurant, ReviewStatus, Spot, SpotCategory, User } from '@/data/types';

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
  is_admin?: boolean;
};

export function userFromProfile(baseUrl: string, row: ProfileRow, email = ''): User {
  return {
    id: row.id,
    displayName: row.display_name,
    email,
    avatarColor: row.avatar_color,
    bio: row.bio ?? undefined,
    avatarUrl: publicUrl(baseUrl, 'avatars', row.avatar_path),
    isAdmin: row.is_admin ?? false,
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
  lng: number;
  lat: number;
  status: ReviewStatus;
  rejection_reason: string | null;
  verified: boolean;
  created_by: string | null;
  spot_photos?: { path: string; position: number }[];
};

export const SPOT_COLUMNS =
  'id, name, region, category, difficulty, description, lng, lat, status, rejection_reason, verified, created_by, spot_photos(path, position)';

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
  [/spot_not_found/, 'This spot is not available any more.'],
  [/discover_first/, 'You can only post spots you have discovered.'],
  [/within 5 km/, 'The restaurant must be within 5 km of the spot.'],
  [/1 to 3 photos/, 'Add between 1 and 3 photos.'],
  [/1 to 4 photos/, 'Add between 1 and 4 photos.'],
  [/rejection needs a reason/, 'Add a reason so the person knows why.'],
  [/admins only/, 'Only admins can do this.'],
  [/not_signed_in|JWT/i, 'Please log in again.'],
  [/network request failed|fetch failed/i, 'No internet connection. Please try again.'],
];

/** An Error whose message can be shown to people. */
export function friendlyError(error: ErrorLike): Error {
  const msg = error.message ?? '';
  for (const [re, text] of FRIENDLY) if (re.test(msg)) return new Error(text);
  return new Error('Something went wrong. Please try again.');
}
