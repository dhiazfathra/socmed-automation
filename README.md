# Orbit: social media automation

Orbit schedules posts to several networks, pulls mentions into one inbox, and replies automatically when a message matches a keyword rule. It is one Hono app that deploys to Vercel or Cloudflare Workers. eksis.io was the reference for its features and flow.

Live: https://socmed-automation-rose.vercel.app

## Features
- Channels: Bluesky, Mastodon, DEV, Telegram and Discord connect with a token. Instagram, Facebook, YouTube, LinkedIn, TikTok, Threads, Pinterest and X connect through OAuth once you set `<NETWORK>_CLIENT_ID` and `<NETWORK>_CLIENT_SECRET` ([ADR-005](docs/decisions/ADR-005-oauth-networks-env-gated.md)).
- Posts: a composer with a character counter for each network, a live preview, an image or video URL field, snippets from Studio, and AI caption drafts. You can save a draft, schedule, or publish right away. `/app/posts?compose=1` opens the composer directly.
- Calendar: month, week and list views, filtered by status or channel. Drag a post to another day to reschedule it.
- Inbox: mentions and replies from Bluesky and Mastodon, answered from inside the app.
- Automations: keyword rules that reply with a template, where `{author}` becomes the sender's handle. Each message gets at most one automatic reply.
- AI Agent: give it a goal and it plans up to 14 days of posts using your Knowledge entries, then saves them to the calendar as drafts.
- Studio: saved templates, hashtag sets and signatures you can insert from the composer.
- Knowledge: facts about your brand that the AI Agent reads when it plans.
- Research: trending Bluesky topics, trending Mastodon hashtags with 7-day usage, and the top public posts for any hashtag.
- Engagement: live likes, reposts and replies on your published Bluesky and Mastodon posts.
- Analytics: post counts by status, posts per day for the last 30 days, and delivery success per channel.
- Settings: profile, timezone, a "run publisher now" button, and account deletion.

Captions and plans come from Claude when `ANTHROPIC_API_KEY` is set. Without it, Orbit uses built-in templates.

## Quick start
```bash
pnpm install
cp .env.example .env   # add your Turso URL and token, plus the secrets
pnpm dev               # Vite on :5173, API on :8787
pnpm test
```

## Deploy
Vercel (current):
```bash
vercel env add TURSO_DATABASE_URL production   # repeat for TURSO_AUTH_TOKEN, JWT_SECRET, CRON_SECRET
vercel deploy --prod
```
A GitHub Action runs the scheduler every 5 minutes. It needs the repo secret `CRON_SECRET` and the repo variable `APP_URL`.

Cloudflare Workers:
```bash
wrangler secret put TURSO_DATABASE_URL   # repeat for each secret
pnpm deploy:cf
```
`wrangler.toml` sets a cron trigger (`*/5 * * * *`).

## Layout
```
api/index.ts            Vercel entry (hono/vercel, Edge)
src/server/app.ts       core /api routes
src/server/routes/      OAuth, research, engagement, studio, knowledge, agent
src/server/worker.ts    Cloudflare entry: assets, API, scheduled()
src/server/engine.ts    publishing, inbox sync, automations
src/server/providers/   token adapters (index.ts) and OAuth adapters (oauth.ts)
src/shared/providers.ts network catalog, shared with the UI
src/client/             React + Tailwind v4 single-page app
docs/decisions/         ADRs
```

## Decisions
- [ADR-001](docs/decisions/ADR-001-hono-single-app-two-runtimes.md): one Hono app, two runtimes
- [ADR-002](docs/decisions/ADR-002-turso-libsql.md): Turso as the database
- [ADR-003](docs/decisions/ADR-003-token-networks-first.md): token-based networks first
- [ADR-004](docs/decisions/ADR-004-scheduling-via-cron-tick.md): scheduling with a cron tick
- [ADR-005](docs/decisions/ADR-005-oauth-networks-env-gated.md): OAuth networks switched on by env
