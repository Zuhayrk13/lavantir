# Laventir: Stage 2 design (Supabase backend)

## Intent

Stage 1 ran on fake on-device data. Stage 2 moves Laventir onto a real backend
(Supabase) so real people can sign up, discover spots, appear on a real
leaderboard, submit new places, and share discoveries in a real social feed.
This is the step that makes the app usable by friends and, later, publishable
on the Play Store and App Store.

The owner chose option **C: everything** (accounts, discoveries, leaderboard,
user-submitted spots and restaurants with admin approval, real feed with photos,
follows and likes), and asked to work through it without further questions.

## Decisions by the owner

- Backend: **Supabase** (free plan).
- Scope: everything listed above, in one stage.
- **Submitting a spot does not require being there.** The submitter drops a pin
  anywhere; an admin verifies.
- **Submitting does not count toward the leaderboard.** An approved spot is not
  auto-discovered for its submitter.
- **No comments** for now.
- Seed the database with as many real places in Mauritius as possible.

## Decisions agreed in conversation (proposed by Claude, not objected to)

- The app talks to Supabase directly. Permissions live in the database (Row Level
  Security); sensitive actions run as database functions. No custom server.
- The schema lives in the repo as migrations (`supabase/migrations`), tested
  locally, applied by the owner with one command.
- Unlocks are checked **in the database**: within 200 m of the spot, spot approved.
  The "Simulate being here" button only exists in development builds.
- Email + password with email confirmation. Google / Apple sign-in come with store
  release.
- Profile: name, optional photo, short bio. Admin is a flag set by hand; the app
  cannot set it.
- Spot submission: name, type, difficulty, description, 1–3 photos, optional
  restaurants. Visible as "Waiting for approval" to its submitter only; approve
  or reject-with-reason by an admin.
- Restaurants can be suggested for any approved spot; same approval queue.
- Feed: post only spots you discovered; 1–4 photos, shrunk on the phone before
  upload; tabs **Following** / **Everyone**; likes; follow from profiles.
- Store-required safety: **report** post, **block** user (both directions hidden),
  admin removes reported posts, users delete their own posts.
- Places data from **Wikidata** (CC0) with OpenStreetMap filling gaps (ODbL,
  attribution). Never Google Maps / TripAdvisor. Imported spots are marked
  **unverified** for the admin. No restaurants seeded; fictional samples removed.

## Goals

1. Supabase schema with RLS, PostGIS, storage buckets and functions, covered by
   database tests (pgTAP).
2. A Supabase implementation of the app's repository interfaces; the existing mock
   implementation stays (used in tests and when Supabase isn't configured), so the
   app runs with or without a backend.
3. New screens: submit spot, suggest restaurant, admin review, check-your-email,
   report/block actions, feed tabs, multi-photo posts.
4. A places import script that produces seed data from Wikidata/OSM.
5. Setup guide for the owner: create project, set keys, apply migrations, make
   themselves admin.

## Non-goals

Comments; push notifications; Google/Apple sign-in; offline mode; paid plan
features; real-time feed updates (pull to refresh is enough for now).

## Anti-goals

- Any rule enforced only in the app. If a modified app could bypass it, it must
  be enforced in the database.
- Shipping the Supabase **service_role** key in the app or the repo.
- Copying data or text from sources whose terms forbid it.
- Breaking the existing mock mode (tests and Supabase-less development rely on it).

## Constraints

- This development sandbox cannot reach Supabase, Wikidata or OpenStreetMap.
  Database code is tested against a local PostgreSQL 16 + PostGIS + pgTAP with a
  small shim of Supabase's `auth` / `storage` schemas; the owner applies the real
  migrations. The places import runs on the owner's machine.
- Supabase free plan: 500 MB database, 1 GB storage → photos compressed to about
  1280 px / JPEG 0.7 before upload.

## Approaches considered

- **Direct client + RLS + database functions. Chosen.** Least code to run, rules
  can't be bypassed, standard Supabase practice.
- Own API server (or Edge Functions for everything) between app and database:
  more code and hosting for no gain at this size.
- Configure tables by hand in the Supabase dashboard: not reviewable or
  repeatable.

## Builder's calls (Claude, open to change)

- Spot ids stay text (slugs for seeded spots, UUID text for submitted ones) so
  existing ids keep working.
- Config: `EXPO_PUBLIC_SUPABASE_URL` and `EXPO_PUBLIC_SUPABASE_ANON_KEY` in `.env`.
  If either is missing the app uses mock data and shows a small "Demo mode" note
  in Settings.
- The leaderboard counts discoveries per user via a database function; ties share
  rank.
- Saved spots stay a per-user table (`saved_spots`), private to the user.
- Feed is paged (20 posts per page, newest first).
- Report reasons: spam, inappropriate, wrong place, other.
- Photo storage buckets are public-read (URLs are unguessable UUID paths); uploads
  only into the uploader's own folder.
