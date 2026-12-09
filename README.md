# MatchMind Predictor

Free, mobile-first Bangla football score-prediction app for MatchMind FC fans. Predict scores, earn points, share a card to Facebook, WhatsApp, Messenger or Instagram. Free to play: no betting, no entry fees.

**Stack:** Next.js 16 (App Router) · TypeScript · Tailwind CSS 4 · Drizzle ORM + node-postgres · Neon (Postgres, Auth, Object Storage, Functions, Realtime) · Vercel.

## Neon services

| Service | Declared in `neon.ts` | Used for | Code |
| --- | --- | --- | --- |
| Postgres | always | All app data (11 tables) | `src/db/*`, `drizzle/` |
| Auth (Managed Better Auth) | `auth: true` | Email/password accounts, Google later, password reset by emailed code | `src/lib/auth/*`, `src/app/api/auth/[...path]`, `src/proxy.ts` |
| Object Storage | `buckets.media` (public_read) | Team, league, sponsor and prize images uploaded from `/admin` | `src/lib/storage.ts` |
| Functions | `functions.stats` | Public stats API (players, predictions, shares) for `/matchmind` and the media kit | `functions/stats.ts`, `src/lib/stats.ts` |
| Realtime (beta) | `preview.realtime` | Live "সবার প্রেডিকশন" split on the match page | `src/lib/realtime.ts`, `src/components/LiveSplit.tsx` |

Guest players (name + Bangladeshi mobile number, no password) are the default. They're stored in `users` with `is_guest = true` and remembered on the phone through a signed `guest_token` cookie. Signing up later with the same number moves their predictions and points into the account.

## Setup

```bash
npm install
npm i -g neon@latest          # or use npx neon@latest
neon login                    # or set NEON_API_KEY
neon deploy                   # provisions neon.ts services and writes .env.local
```

Then add the app's own settings to `.env.local`:

```bash
NEON_AUTH_COOKIE_SECRET=$(openssl rand -base64 32)   # 32+ chars
APP_SECRET=$(openssl rand -base64 32)                # signs guest cookies
ADMIN_EMAILS=you@example.com                          # comma-separated
NEXT_PUBLIC_SITE_URL=http://localhost:3000
# optional
NEXT_PUBLIC_YOUTUBE_URL=https://www.youtube.com/@...
NEXT_PUBLIC_FACEBOOK_URL=https://www.facebook.com/...
NEXT_PUBLIC_CONTACT_WHATSAPP=8801XXXXXXXXX
NEXT_PUBLIC_CONTACT_EMAIL=you@example.com
NEXT_PUBLIC_GOOGLE_LOGIN=1     # only after Google OAuth is configured in Neon Auth
```

Database:

```bash
npm run db:migrate   # applies drizzle/ migrations (uses DATABASE_URL_UNPOOLED)
npm run db:seed      # 5 competitions + 28 clubs (no logos; upload them in /admin/teams)
npm run dev
```

Sign up with an email listed in `ADMIN_EMAILS` to get `/admin`.

## Scoring

5 = exact score · 3 = right winner/draw and goal difference · 2 = right outcome · 0 = wrong. 90 minutes plus stoppage time only. Ties on the leaderboard: more exact scores, then more matches predicted, then earlier sign-up. Weeks start Friday 06:00 Dhaka time. `setResult` recalculates every prediction for a match in one transaction, so correcting a score is safe.

Predictions lock on the database clock (`now() < kickoff_at` inside the insert) and `UNIQUE(user_id, match_id)` blocks duplicates.

## Share cards

`/p/[id]/og` (1200×630 link preview), `/api/card/[id]?format=story|square` (downloads). `/api/card/sample` renders demo data.

Satori can't shape Bangla conjuncts, so cards only print digits (Bangla digits are single glyphs), English team names and Latin usernames. Fixed Bangla lines are PNGs in `assets/card-text/`, rendered with real text shaping by `scripts/render-card-text.py` (Playwright + Chrome). Re-run it after changing those lines.

## Deploying to Vercel

Vercel reserves `AWS_*` variable names, so set the storage values as `NEON_S3_ENDPOINT`, `NEON_S3_REGION`, `NEON_S3_ACCESS_KEY_ID` and `NEON_S3_SECRET_ACCESS_KEY` there (`src/lib/storage.ts` reads either). Put the Vercel project in the same region as the Neon project. Add every variable from `.env.local` to the Vercel project, set `NEXT_PUBLIC_SITE_URL` to the production URL, and add that origin as a Neon Auth trusted domain (`neon neon-auth domain add https://…`) and to `preview.realtime.allowedOrigins` in `neon.ts`, then `neon deploy`.

## Demo data

`python3 scripts/demo-data.py` writes `scripts/demo-data.sql` (12 matches, 14 players, ~120 predictions, a demo sponsor and weekly prize) and `scripts/demo-clear.sql`. Demo rows are tagged: match slugs start with `demo-`, player phones with `0199900`, sponsor and prize names end with `(ডেমো)`. Run `scripts/demo-clear.sql` against the database before launch to remove them all.

## Run it locally

```bash
bash scripts/setup-local.sh   # once: Node check, npm install, git, .env.local from the Neon "development" branch
npm run dev                   # http://localhost:3000
```

Local work uses the Neon branch `development` (a copy of production with demo data), never the live site.
Reload demo data there: `python3 scripts/demo-data.py`, then run `scripts/demo-data.sql` on that branch.

## Admin MCP server

Everything the admin panel does is also available as MCP tools, so you can run the app from Claude
(or any MCP client): `https://matchmindfc.vercel.app/api/mcp/<MCP_TOKEN>`.

- `MCP_TOKEN` (Vercel env, Sensitive) is the secret part of the URL. Anyone with the full URL has admin
  rights, so keep it private. To revoke it, set a new value in Vercel and redeploy.
- Tools: `get_overview`, `get_traffic`, `sync_results`, `list_matches`, `get_match`, `create_match`, `update_match`, `set_result`,
  `delete_match`, `list_batches`, `create_batch`, `update_batch`, `delete_batch`, `list_teams`, `create_team`,
  `update_team` (logo from a URL), `list_leagues`, `upsert_league`, `list_sponsors`, `upsert_sponsor`,
  `add_sponsor_slot`, `remove_sponsor_slot`, `list_prizes`, `upsert_prize`, `list_videos`,
  `upsert_video`, `get_leaderboard`, `find_users`, `set_user_banned`, `list_messages`,
  `set_message_status`.
- Writes reuse the admin server actions (`src/app/actions/admin.ts`), so validation, slugs, image upload
  and cache busting behave exactly like the panel. Code: `src/app/api/mcp/[token]/route.ts`,
  `src/lib/mcp/tools.ts`.


## Auto results

`src/lib/auto-results.ts` pulls scores from football-data.org (free tier, set `FOOTBALL_DATA_TOKEN` in Vercel).
A match is checked every 10 minutes from kickoff until one hour after it finishes; the 90-minute score is used.
Results typed in by the admin are never overwritten. The schedule is `.github/workflows/auto-results.yml`
calling `/api/cron/results` (set `CRON_SECRET` in both Vercel and GitHub secrets to lock the endpoint; without it the
endpoint is open but throttled). Admin → ফলাফল has an "এখনই ফলাফল আনো" button.
