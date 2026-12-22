# Connecting Laventir to Supabase

Without these steps the app runs in **demo mode**: everything is fake and stays on your phone.
This takes about 15 minutes, once.

## 1. Create the project

1. Sign up at [supabase.com](https://supabase.com) (free) and click **New project**.
2. Name it `laventir`. Choose a strong **database password** and save it in a password manager.
3. For the region, pick the one closest to Mauritius that's offered (for example South Africa or
   Mumbai). Closer means a faster app.

## 2. Put the keys in `.env`

In the Supabase dashboard, open **Project Settings → API Keys** (older dashboards: **Settings → API**). Copy:

- the **Project URL** (looks like `https://abcdefgh.supabase.co`)
- the **anon / publishable** key

Add them to your `.env` next to the Mapbox token:

```
EXPO_PUBLIC_SUPABASE_URL=https://abcdefgh.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-key
```

Never put the **service_role / secret** key in `.env` or in the app. It bypasses every rule.

For cloud builds, give EAS the same two values:

```bash
npx eas-cli@latest env:create --name EXPO_PUBLIC_SUPABASE_URL --value https://abcdefgh.supabase.co --environment development --visibility plaintext
```

```bash
npx eas-cli@latest env:create --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value your-anon-key --environment development --visibility plaintext
```

## 3. Create the tables

From the project folder:

```bash
npx supabase login
```

```bash
npx supabase link --project-ref abcdefgh
```

(`abcdefgh` is the part of your Project URL before `.supabase.co`. It asks for the database password.)

```bash
npx supabase db push --remote --include-seed
```

This creates the tables, security rules, photo storage and all the places. `--remote` matters: without
it, recent versions of the tool look for a database on your own computer.

**Already set up before version 1.2?** Run the same command again. It only adds what is new: step 7 lets
the app send unlocks that were made without signal, with the time people were really there. Until you do,
those unlocks still arrive, but count as made at the moment the phone got signal back.

**If a command doesn't work,** do it by hand instead. In the dashboard, open **SQL Editor**. Paste
and run each file from `supabase/migrations/` in order of their number (`…01_core` to `…07_offline_unlocks`),
then `supabase/seed/places.sql`.

Do not run `supabase config push`. The settings in `supabase/config.jsonc` are for local testing and
would turn off email confirmation in your real project.

## 4. Make email links open the app

In **Authentication → URL Configuration**:

- **Site URL:** `laventir://auth-callback`
- **Redirect URLs:** add `laventir://**`, and for the website also its address, for example
  `https://laventir.expo.app/auth-callback`

Without this, the "confirm your email" and "reset password" links open a broken web page.

Email confirmation is on by default. Keep it on. Supabase's built-in email sender only sends
a few emails per hour, which is fine for testing. Before launch, connect a real email service
under **Authentication → Emails → SMTP Settings** ([Resend](https://resend.com) has a free tier).

### Password and login safety

The app already asks for 8 characters with a letter and a number, but only these settings enforce it for
everyone. The exact names can differ a little in the dashboard:

- **Authentication → Sign In / Providers → Email:** minimum password length **8**, and require
  **letters and digits**. Turn on leaked password protection if your plan includes it.
- **Authentication → Rate Limits:** keep the defaults or lower them.
- Turn on two-step login for your own Supabase, GitHub and Expo accounts. Whoever gets into those
  gets past every rule in the app.

## 5. Make yourself admin

1. Sign up in the app with your own email and confirm it.
2. In **SQL Editor**, run (with your email):

   ```sql
   update public.profiles set is_admin = true
   where id = (select id from auth.users where email = 'you@example.com');
   ```

3. Log out and back in. **Settings → Admin → Review queue** now appears.

Nobody can make themselves admin from the app. Only this SQL can do it.

## 6. Update the places

Step 3 already loaded the places. They come from a hand-picked list in `scripts/places/catalog.js`,
with entry fees in `scripts/places/fees.js`. After changing either file, look up the exact positions
and districts again in OpenStreetMap:

```bash
npm run import:places
```

It writes `supabase/seed/places.sql`. Load it with
`npx supabase db push --remote --include-seed`, or paste it into the SQL Editor. Places an admin has
already checked are left as they are.

New places are live straight away but marked **not checked**. They show up in **Admin →
Check**, where you can confirm the pin, fix it, write a description, or remove the place.

OpenStreetMap data requires a credit line. The app shows it under **Settings → About**.

## Running the database tests (optional)

`npm run db:test` checks every security rule against a local PostgreSQL with PostGIS and pgTAP
(on Ubuntu: `sudo apt install postgresql-16 postgresql-16-postgis-3 postgresql-16-pgtap libtap-parser-sourcehandler-pgtap`).
You don't need this to use the app.
