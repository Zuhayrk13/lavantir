# Laventir

*Laventir* means "adventure" in Kreol. It's a mobile app that gets Mauritians and
visitors out exploring the island. Every account starts with a grey map of
Mauritius, and the only way to colour it in is to go to the spots in person.

## What's in the app

Runs on Android, iPhone and [in a browser](docs/website.md).

- A 3D map of Mauritius that starts grey and colours in around every spot you discover in person (GPS, within 200 m, checked by the database)
- **Works without signal:** you stay logged in with your places, and unlocks are kept on the phone and sent later
- **Passport:** a dated stamp for every place, and pictures of your island to share
- **Plan my day:** a round trip of new places that fits the time you have and ends before sunset
- Spot pages with photos, safety tips for hikes and waterfalls, nearby small local restaurants, and who else discovered it
- **Add a spot:** anyone can send a new place (with 1–3 photos). An admin approves it before it appears. Adding doesn't count as discovering.
- **Suggest a restaurant** near any spot, also approved by an admin
- **Feed:** post spots you discovered (up to 4 photos), with Following / Everyone tabs, likes and follows
- **Safety:** report posts and block people. Reported posts go to the admin queue.
- **Admin screen:** review new spots, restaurants and reports, and check imported places
- Leaderboard, badges, profile photos, settings

## Backend

The app runs on **Supabase**. Follow [docs/supabase-setup.md](docs/supabase-setup.md) to connect your project.

Until then it runs in **demo mode**, with sample data that stays on the phone. In demo mode every
account is an admin, so you can try the review screens.

- Database tables, security rules and functions: `supabase/migrations/`
- Places: `supabase/seed/places.sql`, made by `npm run import:places` from the hand-picked list in `scripts/places/`
- Ads from local businesses: [docs/sponsored-posts.md](docs/sponsored-posts.md)

## Setup

1. Install [Node.js](https://nodejs.org) 20 or newer.
2. Install dependencies:
   ```bash
   npm install
   ```
3. (Optional) Connect Supabase: see [docs/supabase-setup.md](docs/supabase-setup.md).
The map needs no account or key. It uses [MapLibre](https://maplibre.org) with free maps from
[OpenFreeMap](https://openfreemap.org) (OpenStreetMap data), drawn in Laventir's own style
(`src/features/map/basemap.ts`). The mountains come from `public/heights`, made by `scripts/make-heights.py`.
The credits on the map must stay visible.

## Running on your phone

The 3D map uses native code that the **Expo Go app doesn't include**, so you need a
*development build*, which is your own version of Expo Go with Laventir's native code
built in. You only rebuild it when native libraries change. Day-to-day code changes
reload instantly.

**Option A: build in the cloud with EAS (no Android Studio or Xcode needed)**
```bash
npx eas-cli@latest login
npx eas-cli@latest build --profile development --platform android
```
Install the APK from the link EAS gives you, then start the dev server and scan the QR code:
```bash
npx expo start
```
For iOS, use `--platform ios`. You need an Apple Developer account for that.

**Option B: build locally** (needs Android Studio, or Xcode on a Mac)
```bash
npx expo run:android
npx expo run:ios
```

### The standalone app, and sending out changes
There are two apps, and both can be on the same phone:

| App | Build it with | Use it for |
|---|---|---|
| **Laventir Dev** | `npm run build:dev` | Testing changes. Needs the dev server on your laptop. |
| **Laventir** | `npm run build:preview` | Friends and everyday use. Works without a laptop. |

To send changes in screens, text or features to everyone who has **Laventir**, without a new build:
```bash
npm run update:preview -- --message "What changed"
```
Phones download it when the app opens and show it the next time the app is opened.

After a change to native code (a new native package, permission, icon or plugin), raise `version` in
`app.config.ts` and make new builds instead. Updates only reach builds with the same version.

### Testing unlocks without leaving home
In development builds, each spot's card has a **"Simulate being here (dev)"** button.

## Scripts

| Command | What it does |
|---|---|
| `npm start` | Start the dev server |
| `npm test` | Run the unit tests |
| `npm run typecheck` | Run the TypeScript checks |
| `npm run lint` | Run the linter |
| `npm run db:test` | Test the database rules against a local PostgreSQL (see the setup guide) |
| `npm run import:places` | Look up the positions of the places in `scripts/places/` and write `supabase/seed/places.sql` |

## Project layout

```
src/
  app/            screens (Expo Router: (auth) and (tabs) groups)
  data/           types, repository interfaces, hooks, session store
    mock/         fake implementations + seed data
  features/       map, feed, leaderboard, profile, auth, navigation
  lib/            pure logic: geo, unlock rules, validation, progress
  ui/             design system: theme tokens and core components
docs/superpowers/ design documents and implementation plans
```

## Before release

- Check the spot coordinates on the ground (they're approximate).
- Replace the gradient placeholders with licensed photos.
- Replace the sample restaurants and fake accounts with a real backend.
