# ADR-004: Scheduling with a cron tick endpoint

## Status
Accepted

## Date
2026-11-29

## Context
Scheduled posts have to go out without anyone opening the app. Vercel Hobby only allows daily crons.

## Decision
One idempotent endpoint, `GET /api/cron/tick`, protected by `CRON_SECRET`. It publishes due posts and syncs the inbox, which also runs automations. Three things call it:
- GitHub Actions every 5 minutes (`.github/workflows/cron.yml`)
- Vercel Cron daily, as a backstop
- the Cloudflare `scheduled()` handler every 5 minutes

Before publishing, a post is claimed with `UPDATE … WHERE status IN (…)`, so overlapping ticks never publish it twice. Inbox rows are unique on `(channel_id, external_id)`, so an automation replies to a message at most once.

## Consequences
- A post can go out up to about 5 minutes late. GitHub's scheduler can add more delay at busy times.
- "Publish now" in the UI skips the wait entirely.
