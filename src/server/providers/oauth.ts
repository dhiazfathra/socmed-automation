import type { Creds, PublishInput, PublishResult } from './index'

/**
 * OAuth2 networks. Each one switches on when <ID>_CLIENT_ID and <ID>_CLIENT_SECRET are set,
 * e.g. LINKEDIN_CLIENT_ID. Redirect URI to register: <APP_URL>/api/oauth/<id>/callback
 */
export type OAuthTokens = { access_token: string; refresh_token?: string; expires_at?: number }
type Cfg = {
  authUrl: string
  tokenUrl: string
  scopes: string[]
  scopeSep?: string
  pkce?: boolean
  /** how the client authenticates at the token endpoint */
  tokenAuth: 'basic' | 'body'
  clientIdParam?: string
  extraAuth?: Record<string, string>
  identify(t: OAuthTokens): Promise<{ name: string; handle: string; extra?: Record<string, string> }>
  publish(c: Creds, p: PublishInput): Promise<PublishResult>
}

async function j(res: Response) {
  const text = await res.text()
  if (!res.ok) throw new Error(`${res.status} ${text.slice(0, 300)}`)
  return text ? JSON.parse(text) : {}
}
const bearer = (t: string) => ({ authorization: `Bearer ${t}` })
const needImage = (p: PublishInput, net: string) => {
  if (!p.mediaUrl) throw new Error(`${net} needs an image or video URL on the post`)
  return p.mediaUrl
}

export const OAUTH: Record<string, Cfg> = {
  linkedin: {
    authUrl: 'https://www.linkedin.com/oauth/v2/authorization',
    tokenUrl: 'https://www.linkedin.com/oauth/v2/accessToken',
    scopes: ['openid', 'profile', 'w_member_social'], tokenAuth: 'body',
    async identify(t) {
      const u = await j(await fetch('https://api.linkedin.com/v2/userinfo', { headers: bearer(t.access_token) }))
      return { name: u.name, handle: u.email ?? u.name, extra: { urn: `urn:li:person:${u.sub}` } }
    },
    async publish(c, p) {
      const r = await fetch('https://api.linkedin.com/v2/ugcPosts', {
        method: 'POST', headers: { ...bearer(c.access_token), 'content-type': 'application/json', 'x-restli-protocol-version': '2.0.0' },
        body: JSON.stringify({
          author: c.urn, lifecycleState: 'PUBLISHED',
          specificContent: { 'com.linkedin.ugc.ShareContent': { shareCommentary: { text: p.content }, shareMediaCategory: 'NONE' } },
          visibility: { 'com.linkedin.ugc.MemberNetworkVisibility': 'PUBLIC' },
        }),
      })
      await j(r)
      const id = r.headers.get('x-restli-id') ?? ''
      return { id, url: id ? `https://www.linkedin.com/feed/update/${id}` : undefined }
    },
  },
  x: {
    authUrl: 'https://x.com/i/oauth2/authorize',
    tokenUrl: 'https://api.x.com/2/oauth2/token',
    scopes: ['tweet.read', 'tweet.write', 'users.read', 'offline.access'], pkce: true, tokenAuth: 'basic',
    async identify(t) {
      const { data } = await j(await fetch('https://api.x.com/2/users/me', { headers: bearer(t.access_token) }))
      return { name: data.name, handle: `@${data.username}`, extra: { username: data.username } }
    },
    async publish(c, p) {
      const { data } = await j(await fetch('https://api.x.com/2/tweets', {
        method: 'POST', headers: { ...bearer(c.access_token), 'content-type': 'application/json' }, body: JSON.stringify({ text: p.content }),
      }))
      return { id: data.id, url: `https://x.com/${c.username}/status/${data.id}` }
    },
  },
  threads: {
    authUrl: 'https://threads.net/oauth/authorize',
    tokenUrl: 'https://graph.threads.net/oauth/access_token',
    scopes: ['threads_basic', 'threads_content_publish'], scopeSep: ',', tokenAuth: 'body',
    async identify(t) {
      const u = await j(await fetch(`https://graph.threads.net/v1.0/me?fields=id,username&access_token=${t.access_token}`))
      return { name: u.username, handle: `@${u.username}`, extra: { uid: u.id, username: u.username } }
    },
    async publish(c, p) {
      const q = new URLSearchParams({ access_token: c.access_token, text: p.content, media_type: p.mediaUrl ? 'IMAGE' : 'TEXT' })
      if (p.mediaUrl) q.set('image_url', p.mediaUrl)
      const box = await j(await fetch(`https://graph.threads.net/v1.0/${c.uid}/threads?${q}`, { method: 'POST' }))
      const r = await j(await fetch(`https://graph.threads.net/v1.0/${c.uid}/threads_publish?creation_id=${box.id}&access_token=${c.access_token}`, { method: 'POST' }))
      return { id: r.id, url: `https://www.threads.net/@${c.username}` }
    },
  },
  facebook: {
    authUrl: 'https://www.facebook.com/v21.0/dialog/oauth',
    tokenUrl: 'https://graph.facebook.com/v21.0/oauth/access_token',
    scopes: ['pages_show_list', 'pages_manage_posts', 'pages_read_engagement'], scopeSep: ',', tokenAuth: 'body',
    async identify(t) {
      const { data } = await j(await fetch(`https://graph.facebook.com/v21.0/me/accounts?access_token=${t.access_token}`))
      const page = data?.[0]
      if (!page) throw new Error('You do not manage any Facebook Page')
      return { name: page.name, handle: page.id, extra: { pageId: page.id, pageToken: page.access_token } }
    },
    async publish(c, p) {
      const body = new URLSearchParams({ access_token: c.pageToken })
      let r
      if (p.mediaUrl) {
        body.set('url', p.mediaUrl); body.set('caption', p.content)
        r = await j(await fetch(`https://graph.facebook.com/v21.0/${c.pageId}/photos`, { method: 'POST', body }))
      } else {
        body.set('message', p.content)
        r = await j(await fetch(`https://graph.facebook.com/v21.0/${c.pageId}/feed`, { method: 'POST', body }))
      }
      const id = r.post_id ?? r.id
      return { id, url: `https://www.facebook.com/${id}` }
    },
  },
  instagram: {
    authUrl: 'https://www.instagram.com/oauth/authorize',
    tokenUrl: 'https://api.instagram.com/oauth/access_token',
    scopes: ['instagram_business_basic', 'instagram_business_content_publish'], scopeSep: ',', tokenAuth: 'body',
    async identify(t) {
      const u = await j(await fetch(`https://graph.instagram.com/v21.0/me?fields=user_id,username&access_token=${t.access_token}`))
      return { name: u.username, handle: `@${u.username}`, extra: { igId: u.user_id ?? u.id } }
    },
    async publish(c, p) {
      const img = needImage(p, 'Instagram')
      const video = /\.(mp4|mov)(\?|$)/i.test(img)
      const q = new URLSearchParams({ access_token: c.access_token, caption: p.content, ...(video ? { media_type: 'REELS', video_url: img } : { image_url: img }) })
      const box = await j(await fetch(`https://graph.instagram.com/v21.0/${c.igId}/media?${q}`, { method: 'POST' }))
      const r = await j(await fetch(`https://graph.instagram.com/v21.0/${c.igId}/media_publish?creation_id=${box.id}&access_token=${c.access_token}`, { method: 'POST' }))
      return { id: r.id }
    },
  },
  pinterest: {
    authUrl: 'https://www.pinterest.com/oauth/',
    tokenUrl: 'https://api.pinterest.com/v5/oauth/token',
    scopes: ['user_accounts:read', 'boards:read', 'pins:write'], scopeSep: ',', tokenAuth: 'basic',
    async identify(t) {
      const u = await j(await fetch('https://api.pinterest.com/v5/user_account', { headers: bearer(t.access_token) }))
      const b = await j(await fetch('https://api.pinterest.com/v5/boards?page_size=1', { headers: bearer(t.access_token) }))
      if (!b.items?.[0]) throw new Error('Create a Pinterest board first')
      return { name: u.username, handle: `@${u.username}`, extra: { boardId: b.items[0].id } }
    },
    async publish(c, p) {
      const pin = await j(await fetch('https://api.pinterest.com/v5/pins', {
        method: 'POST', headers: { ...bearer(c.access_token), 'content-type': 'application/json' },
        body: JSON.stringify({ board_id: c.boardId, description: p.content.slice(0, 500), title: p.title ?? undefined, media_source: { source_type: 'image_url', url: needImage(p, 'Pinterest') } }),
      }))
      return { id: pin.id, url: `https://www.pinterest.com/pin/${pin.id}` }
    },
  },
  youtube: {
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    scopes: ['https://www.googleapis.com/auth/youtube.upload', 'https://www.googleapis.com/auth/youtube.readonly'],
    tokenAuth: 'body', extraAuth: { access_type: 'offline', prompt: 'consent' },
    async identify(t) {
      const r = await j(await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', { headers: bearer(t.access_token) }))
      const ch = r.items?.[0]
      if (!ch) throw new Error('This Google account has no YouTube channel')
      return { name: ch.snippet.title, handle: ch.snippet.customUrl ?? ch.id }
    },
    async publish(c, p) {
      const src = needImage(p, 'YouTube')
      const video = await fetch(src)
      if (!video.ok) throw new Error(`Could not download video: ${video.status}`)
      const meta = { snippet: { title: (p.title || p.content.split('\n')[0]).slice(0, 100), description: p.content }, status: { privacyStatus: 'public' } }
      const boundary = `b${crypto.randomUUID()}`
      const body = new Blob([
        `--${boundary}\r\ncontent-type: application/json\r\n\r\n${JSON.stringify(meta)}\r\n--${boundary}\r\ncontent-type: ${video.headers.get('content-type') ?? 'video/mp4'}\r\n\r\n`,
        await video.arrayBuffer(), `\r\n--${boundary}--`,
      ])
      const r = await j(await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=multipart&part=snippet,status', {
        method: 'POST', headers: { ...bearer(c.access_token), 'content-type': `multipart/related; boundary=${boundary}` }, body,
      }))
      return { id: r.id, url: `https://youtu.be/${r.id}` }
    },
  },
  tiktok: {
    authUrl: 'https://www.tiktok.com/v2/auth/authorize/',
    tokenUrl: 'https://open.tiktokapis.com/v2/oauth/token/',
    scopes: ['user.info.basic', 'video.publish'], scopeSep: ',', tokenAuth: 'body', clientIdParam: 'client_key', pkce: true,
    async identify(t) {
      const { data } = await j(await fetch('https://open.tiktokapis.com/v2/user/info/?fields=open_id,display_name', { headers: bearer(t.access_token) }))
      return { name: data.user.display_name, handle: data.user.open_id }
    },
    async publish(c, p) {
      const { data } = await j(await fetch('https://open.tiktokapis.com/v2/post/publish/video/init/', {
        method: 'POST', headers: { ...bearer(c.access_token), 'content-type': 'application/json' },
        body: JSON.stringify({
          post_info: { title: p.content.slice(0, 2200), privacy_level: 'PUBLIC_TO_EVERYONE' },
          source_info: { source: 'PULL_FROM_URL', video_url: needImage(p, 'TikTok') },
        }),
      }))
      return { id: data.publish_id }
    },
  },
}

export const envKey = (id: string) => id.toUpperCase()

export function authorizeUrl(id: string, clientId: string, redirect: string, state: string, challenge?: string) {
  const cfg = OAUTH[id]
  const q = new URLSearchParams({
    [cfg.clientIdParam ?? 'client_id']: clientId, redirect_uri: redirect, response_type: 'code',
    scope: cfg.scopes.join(cfg.scopeSep ?? ' '), state, ...cfg.extraAuth,
  })
  if (cfg.pkce && challenge) { q.set('code_challenge', challenge); q.set('code_challenge_method', 'S256') }
  return `${cfg.authUrl}?${q}`
}

export async function pkcePair() {
  const verifier = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replace(/[+/=]/g, (m) => ({ '+': '-', '/': '_', '=': '' })[m]!)
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  const challenge = btoa(String.fromCharCode(...new Uint8Array(hash))).replace(/[+/=]/g, (m) => ({ '+': '-', '/': '_', '=': '' })[m]!)
  return { verifier, challenge }
}

async function tokenRequest(id: string, id_: string, secret: string, params: Record<string, string>): Promise<OAuthTokens> {
  const cfg = OAUTH[id]
  const body = new URLSearchParams(params)
  const headers: Record<string, string> = { 'content-type': 'application/x-www-form-urlencoded' }
  if (cfg.tokenAuth === 'basic') headers.authorization = `Basic ${btoa(`${id_}:${secret}`)}`
  else { body.set(cfg.clientIdParam ?? 'client_id', id_); body.set('client_secret', secret) }
  const t = await j(await fetch(cfg.tokenUrl, { method: 'POST', headers, body }))
  return {
    access_token: t.access_token, refresh_token: t.refresh_token,
    expires_at: t.expires_in ? Date.now() + Number(t.expires_in) * 1000 : undefined,
  }
}

export const exchangeCode = (id: string, clientId: string, secret: string, code: string, redirect: string, verifier?: string) =>
  tokenRequest(id, clientId, secret, { grant_type: 'authorization_code', code, redirect_uri: redirect, ...(OAUTH[id].pkce && verifier ? { code_verifier: verifier } : {}) })

/** Refresh when within 2 minutes of expiry. Returns null when no refresh is needed or possible. */
export async function refreshIfNeeded(id: string, clientId: string, secret: string, c: Creds): Promise<Creds | null> {
  if (!c.expires_at || Number(c.expires_at) - Date.now() > 120_000 || !c.refresh_token) return null
  const t = await tokenRequest(id, clientId, secret, { grant_type: 'refresh_token', refresh_token: c.refresh_token })
  return { ...c, access_token: t.access_token, refresh_token: t.refresh_token ?? c.refresh_token, expires_at: String(t.expires_at ?? '') }
}
