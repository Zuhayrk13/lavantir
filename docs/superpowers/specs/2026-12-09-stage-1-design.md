# Laventir: Stage 1 design

## Intent

Laventir ("adventure" in Kreol) encourages Mauritians and tourists to discover
Mauritius. Every new account starts with a grey island; the only way to colour
it in is to physically visit spots. Long term it ships on the Play Store and the
App Store, so stage 1 is built as the real foundation, not a prototype.

The owner wants it to feel like **a polished modern app, not a game**, and was
burned before by Expo apps that looked plain. Visual quality and smooth motion
are first-class requirements, not polish to add later.

## Goals for stage 1

- The app runs on Android and iOS (dev build) with **no backend**: all data
  comes from local mock data behind interfaces that a real backend (likely
  Supabase) will implement later without screen rewrites.
- A design system (colours, type, spacing, motion, core components) that every
  screen uses. Light and dark mode.
- The map experience:
  - Real Mapbox map of Mauritius with **3D terrain** (Mapbox DEM), sky, pitch.
  - Whole island greyed out; a **1.5 km radius circle** around each discovered
    spot shows in full colour.
  - Cinematic fly-in over the island when the map opens.
  - Custom animated pins: undiscovered spots visible but muted; discovered
    spots glow in colour.
  - Tap a pin: camera tilts and flies to the spot; a bottom sheet slides up
    (photo, name, short description, distance, difficulty, nearby hidden-gem
    restaurants); the sheet expands to full screen for details.
  - **Unlock**: when the user's GPS is within **200 m** of an undiscovered
    spot, they can unlock it. Unlock moment = colour spreading outward from the
    spot over the grey (animated radius), haptics, a short celebration.
  - A hidden dev-only "simulate being here" action to test unlocks remotely.
- About 15 preset real spots with approximate real coordinates, each with a few
  linked restaurants.
- Sign-up / log-in screens working against fake local accounts.
- Feed, leaderboard and profile screens that look finished, filled with
  sample data.

## Non-goals (later stages)

Real backend and auth; user-created spots and admin approval; posting,
following and likes doing anything real; adding restaurants; push
notifications; store submission; offline map downloads; 360° photos.

## Anti-goals

- Looking like a game (no cartoon HUD, XP bars, or game chrome).
- Looking like a default component kit.
- Screens that talk to mock data directly, which would make the backend swap a
  rewrite.
- Jank: animations must run on the UI thread.

## Constraints

- Expo (managed workflow with a **development build**; `@rnmapbox/maps` does not
  run in Expo Go).
- A free Mapbox account; public token supplied via `EXPO_PUBLIC_MAPBOX_TOKEN`
  (never committed).
- Development happens in a cloud container without a phone: correctness is
  verified by type checks, unit tests and a JS bundle export; on-device look
  and feel is checked by the owner.

## Approaches considered (map)

- **A. Real Mapbox map, greyed out, colour revealed around discoveries. Chosen.**
  Real roads, directions, distances; reads as a serious app; 3D terrain is
  built in.
- B. Illustrated stylised island split into regions. Beautiful but no real
  streets; users would leave the app to navigate.
- C. Both (illustrated progress screen + real map). Nicest, about double the
  map work; may be added later on top of A.

Stack: Expo + React Native was chosen over Flutter/native because one
TypeScript codebase covers both stores and the owner already knows Expo; the
"boring UI" problem is addressed by the design system and motion libraries,
not by changing framework.

## Decided by the owner

- Map approach A, with 3D terrain (not 3D models or 360° photos).
- "An app, not a game."
- Stage 1 scope as listed above; database later.

## Builder's calls (made in this design, open to change)

- **Libraries:** Expo Router (file-based navigation, tabs), TypeScript strict,
  `@rnmapbox/maps`, `react-native-reanimated`, `react-native-gesture-handler`,
  `@gorhom/bottom-sheet`, `expo-haptics`, `expo-blur`,
  `expo-linear-gradient`, `expo-location`, `expo-image`, `zustand` for
  state, `@turf/*` for geometry, Jest via `jest-expo` for tests.
- **Fog technique:** the map uses a full-colour base style; above it sits a
  grey fill layer whose polygon is a box covering Mauritius with circular
  holes at discovered spots. The unlock animation grows one hole's radius from
  0 to 1.5 km over ~1.2 s.
- **Palette:** lagoon turquoise (primary), sand, deep green, coral (accent),
  with neutral greys; fonts Plus Jakarta Sans (UI) + a display serif for
  headings.
- **Photos:** stage 1 uses designed gradient placeholders rather than real
  photos, because store release needs properly licensed images.
- **Restaurants:** fictional sample restaurants, clearly marked as sample data,
  so no real business is misrepresented. Real ones come from users later.
- **Spot coordinates:** approximate, to be verified before release.
- **Local persistence:** discoveries and the fake session survive app restarts
  (AsyncStorage).
- **Data layer:** `src/data/` defines repository interfaces (`SpotRepository`,
  `RestaurantRepository`, `AuthRepository`, `DiscoveryRepository`,
  `FeedRepository`, `LeaderboardRepository`); `src/data/mock/` implements them.
  Screens only use the interfaces through hooks.
- **Tabs:** Map, Feed, Leaderboard, Profile.

## Left to the builder

Exact component breakdown, animation timings, sample content wording, and
file layout beyond the data-layer boundary above.
