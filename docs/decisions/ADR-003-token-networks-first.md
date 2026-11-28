# ADR-003: Token-based networks first, OAuth networks gated

## Status
Accepted

## Date
2026-11-29

## Context
eksis.io lists 12 networks. Instagram, Facebook, YouTube, LinkedIn, TikTok, Threads, Pinterest and X need a registered developer app, app review, and in X's case paid API access. None of that can be done without the owner.

## Decision
Ship working publishers for Bluesky, Mastodon, DEV, Telegram and Discord. Users connect these by pasting a token, an app password or a webhook. The OAuth networks show in the catalog as locked.

Credentials are AES-GCM encrypted at rest with a key derived from `JWT_SECRET`.

## Consequences
- Rotating `JWT_SECRET` logs everyone out and makes stored channel credentials unreadable, so channels must be reconnected.
- Adding an OAuth network means: a provider in `src/server/providers`, an OAuth callback route, and `mode: 'direct'` in the catalog.
