# Laventir

*Laventir* means "adventure" in Kreol. It's a mobile app that gets Mauritians and
visitors out exploring the island. Every account starts with a grey map of
Mauritius, and the only way to colour it in is to go to the spots in person.

## Stage 1 (current)

- A 3D terrain map of Mauritius that starts grey and gets a 1.5 km circle of colour around each spot you discover
- Animated spot pins, a camera that flies to a spot when you tap it, and a slide-up card with details and small local restaurants nearby
- GPS unlocks within 200 m of a spot, with an animation and a vibration
- Sign up and log in (accounts are fake and stored on the phone for now)
- Feed, leaderboard and profile screens filled with sample data
- 15 preset spots. Restaurants are **fictional samples** and spot photos are gradient placeholders

There's no backend yet. All data goes through the interfaces in `src/data/repositories.ts`.
The fake versions are in `src/data/mock/`. To connect a real backend, write new versions
of those interfaces and pass them to `DataProvider` (`src/data/DataProvider.tsx`). Screens
don't need to change.

## Setup

1. Install [Node.js](https://nodejs.org) 20 or newer.
2. Install dependencies:
   ```bash
   npm install
   ```
3. Create a free [Mapbox](https://account.mapbox.com) account, copy your **default
   public token** (it starts with `pk.`), then:
   ```bash
   cp .env.example .env
   ```
   and paste the token after `EXPO_PUBLIC_MAPBOX_TOKEN=`.

## Running on your phone

The 3D map uses native code that the **Expo Go app doesn't include**, so you need a
*development build*, which is your own version of Expo Go with Laventir's native code
built in. You only rebuild it when native libraries change. Day-to-day code changes
reload instantly.

**Option A: build in the cloud with EAS (no Android Studio or Xcode needed)**
```bash
npx eas-cli@latest login
npx eas-cli@latest env:create --name EXPO_PUBLIC_MAPBOX_TOKEN --value pk.your-token --environment development --visibility plaintext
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

### Testing unlocks without leaving home
In development builds, each spot's card has a **"Simulate being here (dev)"** button.

## Scripts

| Command | What it does |
|---|---|
| `npm start` | Start the dev server |
| `npm test` | Run the unit tests |
| `npm run typecheck` | Run the TypeScript checks |
| `npm run lint` | Run the linter |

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
