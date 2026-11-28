# ADR-002: Turso (libSQL) as the database

## Status
Accepted

## Date
2026-11-29

## Context
Both runtimes need the same durable database, reachable over HTTP from edge functions.

## Decision
Turso, accessed with `@libsql/client/web`. The tables are created idempotently on the first query (`CREATE TABLE IF NOT EXISTS` in `src/server/db.ts`). There is no migration tool yet.

## Alternatives Considered
- **Cloudflare D1:** Workers-only, so Vercel can't reach it. Rejected.
- **Vercel Postgres/Neon:** works on both, but needs a driver plus pooling setup. Turso was already provisioned and is SQLite-simple.

## Consequences
- Schema changes need care. Add a migration step before the first column change.
- `file:` URLs don't work with the web client. Local dev points at a real Turso database or at `turso dev`.
