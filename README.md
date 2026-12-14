# GymLog

A fast, offline-friendly workout tracker for solo lifters. Web (PWA) + iOS + Android via Capacitor.

**Stack:** React 19 · Vite · Supabase (auth + Postgres) · Capacitor 8 · Sentry

## Features
- Live workout logger with steppers, rest timer (per-exercise, tap ⏱ to change) and background rest notifications
- Works with no signal: sets are saved on the phone first and synced when the connection returns
- Personal records by estimated 1RM (so more reps at the same weight counts), bodyweight PRs by reps
- "Last time" and volume comparison per exercise, plateau ("stuck") detection
- Progress charts: estimated 1RM, max weight, volume
- Repeat a past workout or start from a saved template
- Weekly goal, streaks, milestones, shareable workout card
- CSV export of all data, account deletion

## Setup
```bash
npm install
cp .env.example .env   # fill in VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, VITE_SENTRY_DSN (optional)
npm run dev
```
Database: run `supabase-schema.sql` in the Supabase SQL editor (new project), or the files in
`supabase-migrations/` (existing project) in date order.

## Scripts
| Command | What it does |
|---|---|
| `npm run dev` | Dev server |
| `npm test` | Unit tests (Vitest) |
| `npm run lint` | ESLint |
| `npm run build` | Production web build into `dist/` |
| `npm run ios` / `npm run android` | Build, sync and open the native project |

## How offline sync works
All writes during a workout go through `src/lib/syncQueue.js`. Rows get ids generated on the
device and are written with upsert, so a retry after a flaky connection never creates duplicates.
The queue lives in localStorage and flushes on reconnect, when the app returns to the foreground,
and every 30 seconds. Post-workout bookkeeping (streaks, milestones) waits until the workout has
uploaded — see `src/lib/completion.js`.

## Deploying the web app (Cloudflare)
The web/PWA version is hosted as static files on Cloudflare Workers; Supabase stays the backend.
Config: `wrangler.jsonc` (SPA routing) and `public/_headers` (caching + security headers).

**First time**
1. `npx wrangler login` (opens the browser to sign in to Cloudflare)
2. `npm run deploy` — builds with your local `.env` and uploads `dist/`
3. In Supabase → Authentication → URL Configuration, add the new address
   (e.g. `https://gymlog.<your-subdomain>.workers.dev` or your own domain) to **Site URL** / **Redirect URLs**,
   otherwise Google sign-in won't return to the site.
4. Optional: add a custom domain in the Cloudflare dashboard (Workers → gymlog → Settings → Domains & Routes).

**After that:** `npm run deploy` for every release.

Deploying from GitHub instead (Cloudflare dashboard → Workers → Import a repository) works too:
build command `npm run build`, deploy command `npx wrangler deploy`, and set
`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` (and `VITE_SENTRY_DSN`) as **build** variables —
they're baked into the bundle at build time. The anon key is meant to be public; RLS protects the data.

Privacy policy and terms are served at `/privacy` and `/terms` (use these URLs in App Store Connect and Google Play).
