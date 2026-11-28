# ADR-005: OAuth networks ship as code, switched on by env

## Status
Accepted. Supersedes the "locked" part of ADR-003.

## Date
2026-11-29

## Context
ADR-003 left eight networks locked. Only their developer-app credentials need the owner. The authorize redirect, token exchange, refresh and publish calls can all be written now.

## Decision
`src/server/providers/oauth.ts` holds one config per network: auth and token URLs, scopes, PKCE, token endpoint auth style, `identify()` and `publish()`. A network turns on when `<ID>_CLIENT_ID` and `<ID>_CLIENT_SECRET` are set, for example `LINKEDIN_CLIENT_ID`. Register `<APP_URL>/api/oauth/<id>/callback` as the redirect URI.

The OAuth state is stored in `oauth_states` with the PKCE verifier. It can be used once (`DELETE … RETURNING`), expires after 15 minutes, and must match the signed-in user. Tokens refresh automatically when they have less than 2 minutes left, and the new tokens are encrypted back into the channel row.

## Consequences
- These adapters have not been tested against the live APIs, because no app credentials exist yet. Expect small fixes the first time each network is connected.
- Instagram, Pinterest, YouTube and TikTok only publish media, so the post needs an image or video URL. YouTube downloads the video and uploads it. TikTok pulls the video from its URL, which only works after the URL's domain is verified in TikTok's developer portal.
