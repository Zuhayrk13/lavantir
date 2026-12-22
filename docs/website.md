# The website

The same app, running in a browser. It uses the same Supabase database, so accounts and discoveries are shared
with the phone app.

## Put it online

Log in once with `npx eas-cli@latest login`, then:

```bash
npm run deploy:web
```

This builds the site with the settings stored on Expo (the `preview` environment) and publishes it on Expo's hosting.
The first time it asks for the address, for example `laventir` for `https://laventir.expo.app`. Run the same command
again after every change.

## Do this once

1. **Email links:** in Supabase, **Authentication > URL Configuration > Redirect URLs**, add
   `https://laventir.expo.app/auth-callback` (your own address). Without it, links in emails open the phone app.
2. **Android button:** store the link to the Android app on Expo as `EXPO_PUBLIC_ANDROID_APP_URL`. People who open the
   site on an Android phone then see "Get the Android app". Without it, the button is hidden.

## What is different in a browser

- The mountains are raised in 3D. The phone app shades them instead, because its map library cannot raise them.
  Slow computers get the shaded version too.
- It needs a connection to open. Only the phone app opens without signal.
- Browsers give a less exact position than the app, and computers are often far off. The 200 m rule is the same.
- On iPhone: Share > Add to Home Screen puts Laventir there with its own icon.

## For developers

Files ending in `.web.ts(x)` replace the file with the same name in browsers. Both must have the same ending
(`.ts` with `.web.ts`, `.tsx` with `.web.tsx`), otherwise the phone version is silently used.
