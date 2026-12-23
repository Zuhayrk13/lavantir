# Sponsored posts

Small ads from local businesses. Only admins can make them: **Me → Settings → Sponsored posts**.

## Do this once

Update the online database (it adds two tables and changes nothing that exists):

```bash
npx supabase db push --remote
```

Until then the app works as before, without ads.

## Where they show

- **Feed, "For you":** one after every 8 posts, each at most once. A feed with fewer than 8 posts shows none.
- **Place pages:** one "Partner nearby", when the ad is linked to a place within 10 km.
- Never on the map, in "Following", in the passport or during an unlock.

They always say "Sponsored". People can hide an ad, which is remembered on their device only.

## The numbers

A view counts after about a second on screen. Views and taps count at most once a day per ad on each device, and visits
by admins do not count. Only daily totals are stored, never who saw or tapped an ad.

The rules are in `src/lib/sponsored.ts` and `supabase/migrations/20261223000008_sponsored_posts.sql`.
