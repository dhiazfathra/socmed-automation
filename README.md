# Orbit: social media automation

Orbit schedules posts to several networks, pulls mentions into one inbox, and replies automatically when a message matches a keyword rule. It is one Hono app that deploys to Vercel or Cloudflare Workers. eksis.io was the reference for features and flow.

Live: https://socmed-automation-rose.vercel.app

## Features
- **Channels:** Bluesky, Mastodon, DEV, Telegram and Discord connect with a token. Instagram, Facebook, YouTube, LinkedIn, TikTok, Threads, Pinterest and X show as locked because each one needs an OAuth developer app ([ADR-003](docs/decisions/ADR-003-token-networks-first.md)).
- **Posts:** a composer with a character counter for each target network, a live preview, an image URL field and AI caption drafts. You can save a draft, schedule, or publish now.
- **Calendar:** month, week and list views, filtered by status or channel. Drag a post to another day to reschedule it.
- **Inbox:** Bluesky and Mastodon mentions and replies, answered from inside the app.
- **Automations:** keyword rules that reply with a template (`{author}` is replaced with the sender). Each message gets at most one automatic reply.
- **Analytics:** post counts by status, posts per day for the last 30 days, and delivery success per channel.
- **Settings:** profile, timezone, a "run publisher now" button, and account deletion.

## Quick start
```bash
pnpm install
cp .env.example .env   # fill in your Turso URL and token, plus the secrets
pnpm dev               # Vite on :5173, API on :8787
pnpm test
```

## Deploy
**Vercel** (current):
```bash
vercel env add TURSO_DATABASE_URL production   # repeat for TURSO_AUTH_TOKEN, JWT_SECRET, CRON_SECRET
vercel deploy --prod
```
The 5-minute scheduler is a GitHub Action. It needs the repo secret `CRON_SECRET` and the repo variable `APP_URL`.

**Cloudflare Workers:**
```bash
wrangler secret put TURSO_DATABASE_URL   # repeat for each secret
pnpm deploy:cf
```
Its cron trigger (`*/5 * * * *`) lives in `wrangler.toml`.

## Layout
```
api/index.ts            Vercel entry (hono/vercel, Edge)
src/server/app.ts       every /api route
src/server/worker.ts    Cloudflare entry: assets, API, scheduled()
src/server/engine.ts    publish, inbox sync, automations
src/server/providers/   one adapter per network
src/shared/providers.ts network catalog (shared with the UI)
src/client/             React + Tailwind v4 SPA
docs/decisions/         ADRs
```

## Decisions
- [ADR-001](docs/decisions/ADR-001-hono-single-app-two-runtimes.md): one Hono app, two runtimes
- [ADR-002](docs/decisions/ADR-002-turso-libsql.md): Turso as the database
- [ADR-003](docs/decisions/ADR-003-token-networks-first.md): token-based networks first
- [ADR-004](docs/decisions/ADR-004-scheduling-via-cron-tick.md): cron tick scheduling
