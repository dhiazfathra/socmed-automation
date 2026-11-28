export type Creds = Record<string, string>
export type PublishInput = { content: string; title?: string | null; mediaUrl?: string | null }
export type PublishResult = { id: string; url?: string }
export type InboxEntry = { externalId: string; kind: string; author: string; text: string; url?: string; meta?: unknown; receivedAt: string }

export interface Provider {
  verify(c: Creds): Promise<{ name: string; handle: string }>
  publish(c: Creds, p: PublishInput): Promise<PublishResult>
  fetchInbox?(c: Creds): Promise<InboxEntry[]>
  reply?(c: Creds, item: { externalId: string; meta?: any }, text: string): Promise<void>
  metrics?(c: Creds, externalId: string): Promise<Metrics>
}
export type Metrics = { likes: number; reposts: number; replies: number }

async function j(res: Response) {
  const text = await res.text()
  if (!res.ok) throw new Error(`${res.status} ${text.slice(0, 300)}`)
  return text ? JSON.parse(text) : {}
}

/* ---------------- Bluesky (AT Protocol) ---------------- */
const bskyHost = (c: Creds) => (c.service || 'https://bsky.social').replace(/\/$/, '')
async function bskySession(c: Creds) {
  return j(await fetch(`${bskyHost(c)}/xrpc/com.atproto.server.createSession`, {
    method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ identifier: c.identifier, password: c.password }),
  }))
}
// Turn URLs into link facets; AT Protocol indexes by UTF-8 bytes.
export function linkFacets(text: string) {
  const enc = new TextEncoder()
  const facets: unknown[] = []
  for (const m of text.matchAll(/https?:\/\/[^\s)]+/g)) {
    const byteStart = enc.encode(text.slice(0, m.index)).length
    facets.push({
      index: { byteStart, byteEnd: byteStart + enc.encode(m[0]).length },
      features: [{ $type: 'app.bsky.richtext.facet#link', uri: m[0] }],
    })
  }
  return facets
}
async function bskyCreatePost(c: Creds, text: string, reply?: unknown) {
  const s = await bskySession(c)
  const record: any = { $type: 'app.bsky.feed.post', text, createdAt: new Date().toISOString(), facets: linkFacets(text) }
  if (reply) record.reply = reply
  const r = await j(await fetch(`${bskyHost(c)}/xrpc/com.atproto.repo.createRecord`, {
    method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${s.accessJwt}` },
    body: JSON.stringify({ repo: s.did, collection: 'app.bsky.feed.post', record }),
  }))
  return { r, s }
}
const bluesky: Provider = {
  async verify(c) {
    const s = await bskySession(c)
    return { name: s.handle, handle: `@${s.handle}` }
  },
  async publish(c, p) {
    const { r, s } = await bskyCreatePost(c, p.content)
    return { id: r.uri, url: `https://bsky.app/profile/${s.handle}/post/${String(r.uri).split('/').pop()}` }
  },
  async fetchInbox(c) {
    const s = await bskySession(c)
    const n = await j(await fetch(`${bskyHost(c)}/xrpc/app.bsky.notification.listNotifications?limit=50`, {
      headers: { authorization: `Bearer ${s.accessJwt}` },
    }))
    return (n.notifications ?? [])
      .filter((x: any) => ['reply', 'mention', 'quote'].includes(x.reason))
      .map((x: any) => ({
        externalId: x.uri, kind: x.reason, author: `@${x.author.handle}`,
        text: x.record?.text ?? '', receivedAt: x.indexedAt,
        url: `https://bsky.app/profile/${x.author.handle}/post/${x.uri.split('/').pop()}`,
        meta: { uri: x.uri, cid: x.cid, root: x.record?.reply?.root ?? { uri: x.uri, cid: x.cid } },
      }))
  },
  async metrics(_c, uri) {
    const r = await j(await fetch(`https://public.api.bsky.app/xrpc/app.bsky.feed.getPosts?uris=${encodeURIComponent(uri)}`))
    const p = r.posts?.[0] ?? {}
    return { likes: p.likeCount ?? 0, reposts: (p.repostCount ?? 0) + (p.quoteCount ?? 0), replies: p.replyCount ?? 0 }
  },
  async reply(c, item, text) {
    const m = item.meta
    await bskyCreatePost(c, text, { root: m.root, parent: { uri: m.uri, cid: m.cid } })
  },
}

/* ---------------- Mastodon ---------------- */
const mHost = (c: Creds) => c.instance.replace(/\/$/, '')
const mAuth = (c: Creds) => ({ authorization: `Bearer ${c.token}` })
const stripHtml = (h: string) => h.replace(/<br\s*\/?>/g, '\n').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'")
const mastodon: Provider = {
  async verify(c) {
    const a = await j(await fetch(`${mHost(c)}/api/v1/accounts/verify_credentials`, { headers: mAuth(c) }))
    return { name: a.display_name || a.username, handle: `@${a.acct}` }
  },
  async publish(c, p) {
    const s = await j(await fetch(`${mHost(c)}/api/v1/statuses`, {
      method: 'POST', headers: { ...mAuth(c), 'content-type': 'application/json', 'idempotency-key': crypto.randomUUID() },
      body: JSON.stringify({ status: p.content }),
    }))
    return { id: s.id, url: s.url }
  },
  async fetchInbox(c) {
    const list = await j(await fetch(`${mHost(c)}/api/v1/notifications?types[]=mention&limit=40`, { headers: mAuth(c) }))
    return list.map((n: any) => ({
      externalId: n.status.id, kind: 'mention', author: `@${n.account.acct}`,
      text: stripHtml(n.status.content), url: n.status.url, receivedAt: n.created_at, meta: { acct: n.account.acct },
    }))
  },
  async metrics(c, id) {
    const s = await j(await fetch(`${mHost(c)}/api/v1/statuses/${id}`, { headers: mAuth(c) }))
    return { likes: s.favourites_count, reposts: s.reblogs_count, replies: s.replies_count }
  },
  async reply(c, item, text) {
    const body = text.includes(`@${item.meta?.acct}`) ? text : `@${item.meta?.acct} ${text}`
    await j(await fetch(`${mHost(c)}/api/v1/statuses`, {
      method: 'POST', headers: { ...mAuth(c), 'content-type': 'application/json' },
      body: JSON.stringify({ status: body, in_reply_to_id: item.externalId }),
    }))
  },
}

/* ---------------- DEV Community ---------------- */
const devto: Provider = {
  async verify(c) {
    const u = await j(await fetch('https://dev.to/api/users/me', { headers: { 'api-key': c.apiKey, 'user-agent': 'socmed-automation' } }))
    return { name: u.name, handle: `@${u.username}` }
  },
  async publish(c, p) {
    const title = p.title?.trim() || p.content.split('\n')[0].slice(0, 120)
    const a = await j(await fetch('https://dev.to/api/articles', {
      method: 'POST', headers: { 'api-key': c.apiKey, 'content-type': 'application/json', 'user-agent': 'socmed-automation' },
      body: JSON.stringify({ article: { title, body_markdown: p.content, published: true, main_image: p.mediaUrl || undefined } }),
    }))
    return { id: String(a.id), url: a.url }
  },
}

/* ---------------- Telegram ---------------- */
const tg = (c: Creds, method: string, body: unknown) =>
  fetch(`https://api.telegram.org/bot${c.botToken}/${method}`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body),
  }).then(j)
const telegram: Provider = {
  async verify(c) {
    const chat = await tg(c, 'getChat', { chat_id: c.chatId })
    return { name: chat.result.title ?? chat.result.username, handle: chat.result.username ? `@${chat.result.username}` : String(c.chatId) }
  },
  async publish(c, p) {
    const r = p.mediaUrl
      ? await tg(c, 'sendPhoto', { chat_id: c.chatId, photo: p.mediaUrl, caption: p.content.slice(0, 1024) })
      : await tg(c, 'sendMessage', { chat_id: c.chatId, text: p.content })
    const m = r.result
    return { id: String(m.message_id), url: m.chat.username ? `https://t.me/${m.chat.username}/${m.message_id}` : undefined }
  },
}

/* ---------------- Discord (webhook) ---------------- */
const discord: Provider = {
  async verify(c) {
    const w = await j(await fetch(c.webhookUrl))
    return { name: w.name, handle: `#${w.channel_id}` }
  },
  async publish(c, p) {
    const m = await j(await fetch(`${c.webhookUrl}?wait=true`, {
      method: 'POST', headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ content: p.content, embeds: p.mediaUrl ? [{ image: { url: p.mediaUrl } }] : undefined }),
    }))
    return { id: m.id, url: m.guild_id ? `https://discord.com/channels/${m.guild_id}/${m.channel_id}/${m.id}` : undefined }
  },
}

export const PUBLISHERS: Record<string, Provider> = { bluesky, mastodon, devto, telegram, discord }
