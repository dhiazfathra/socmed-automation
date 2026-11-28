# ADR-001: One Hono app for Vercel and Cloudflare

## Status
Accepted

## Date
2026-11-29

## Context
The app has to deploy to Vercel now and to Cloudflare Workers later, as a full-stack app, from one codebase.

## Decision
All API routes live in one Hono app (`src/server/app.ts`, mounted at `/api`). Each platform gets a thin entry:
- Vercel: `api/index.ts` wraps it with `hono/vercel` on the Edge runtime. `vercel.json` rewrites `/api/*` to it and everything else to the SPA.
- Cloudflare: `src/server/worker.ts` sends `/api/*` to Hono, serves `dist/` through Workers Assets, and runs a `scheduled()` cron handler.

The server code uses Web APIs only (fetch, WebCrypto) so it runs unchanged on both.

## Alternatives Considered
- **Next.js:** works on Vercel, but Cloudflare needs an adapter (OpenNext/vinext). Rejected because Hono was a stated requirement and runs natively on both.
- **Separate API and frontend deployments:** this adds CORS and cross-site cookies. Rejected: one origin keeps auth simple.

## Consequences
- No Node-only libraries on the server. Password hashing uses WebCrypto PBKDF2, capped at 100k iterations because that is the Workers limit.
- Env vars come from `c.env` on Cloudflare and `process.env` on Vercel. `getEnv()` reads both.
