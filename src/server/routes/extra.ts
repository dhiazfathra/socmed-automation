import type { Hono } from 'hono'
import { getCookie } from 'hono/cookie'
import { verify } from 'hono/jwt'
import type { AuthVars } from '../auth'
import { getEnv, type Env } from '../env'
import { db, uid } from '../db'
import { seal, open } from '../vault'
import { PUBLISHERS } from '../providers'
import { OAUTH, authorizeUrl, envKey, exchangeCode, pkcePair } from '../providers/oauth'
import { askClaude, planTemplate } from '../ai'

const oauthReady = (env: Env, id: string) => !!(env.raw(`${envKey(id)}_CLIENT_ID`) && env.raw(`${envKey(id)}_CLIENT_SECRET`))
const callbackUrl = (reqUrl: string, id: string) => `${new URL(reqUrl).origin}/api/oauth/${id}/callback`

export function registerExtra(app: Hono<AuthVars>, api: Hono<AuthVars>) {
  /* ---------- OAuth (browser redirects; auth via the session cookie) ---------- */
  const sessionUser = async (c: any) => {
    const t = getCookie(c, 'sa_session')
    if (!t) return null
    try { return String((await verify(t, getEnv(c).JWT_SECRET, 'HS256')).sub) } catch { return null }
  }

  app.get('/oauth/:id/start', async (c) => {
    const env = getEnv(c)
    const id = c.req.param('id')
    const user = await sessionUser(c)
    if (!user) return c.redirect('/login')
    if (!OAUTH[id] || !oauthReady(env, id)) return c.redirect(`/app/channels?error=${encodeURIComponent(`${id} is not configured on this server`)}`)
    const state = uid()
    const { verifier, challenge } = await pkcePair()
    await (await db(env)).execute({ sql: 'INSERT INTO oauth_states (state,user_id,provider,verifier) VALUES (?,?,?,?)', args: [state, user, id, verifier] })
    return c.redirect(authorizeUrl(id, env.raw(`${envKey(id)}_CLIENT_ID`)!, callbackUrl(c.req.url, id), state, challenge))
  })

  app.get('/oauth/:id/callback', async (c) => {
    const env = getEnv(c)
    const id = c.req.param('id')
    const fail = (m: string) => c.redirect(`/app/channels?error=${encodeURIComponent(m)}`)
    const { code, state, error, error_description } = c.req.query()
    if (error) return fail(error_description || error)
    const user = await sessionUser(c)
    const client = await db(env)
    const st = (await client.execute({
      sql: `DELETE FROM oauth_states WHERE state=? AND provider=? AND created_at >= datetime('now','-15 minutes') RETURNING user_id, verifier`,
      args: [state ?? '', id],
    })).rows[0]
    if (!st || !user || String(st.user_id) !== user || !code) return fail('Sign-in expired, try connecting again')
    try {
      const k = envKey(id)
      const tokens = await exchangeCode(id, env.raw(`${k}_CLIENT_ID`)!, env.raw(`${k}_CLIENT_SECRET`)!, code, callbackUrl(c.req.url, id), String(st.verifier))
      const who = await OAUTH[id].identify(tokens)
      const creds = { access_token: tokens.access_token, refresh_token: tokens.refresh_token ?? '', expires_at: String(tokens.expires_at ?? ''), ...who.extra }
      await client.execute({
        sql: 'INSERT INTO channels (id,user_id,provider,name,handle,credentials) VALUES (?,?,?,?,?,?)',
        args: [uid(), user, id, who.name, who.handle, await seal(env.JWT_SECRET, creds)],
      })
      return c.redirect(`/app/channels?connected=${encodeURIComponent(who.name)}`)
    } catch (e) { return fail((e as Error).message) }
  })

  /** which OAuth networks this deployment has credentials for */
  api.get('/providers', (c) => {
    const env = getEnv(c)
    return c.json({ oauth: Object.fromEntries(Object.keys(OAUTH).map((id) => [id, oauthReady(env, id)])) })
  })

  /* ---------- Research: public trends, no account needed ---------- */
  api.get('/research/trends', async (c) => {
    const r = await fetch('https://public.api.bsky.app/xrpc/app.bsky.unspecced.getTrendingTopics?limit=20').then((r) => r.json() as any).catch(() => ({}))
    const tags = await fetch('https://mastodon.social/api/v1/trends/tags?limit=20').then((r) => r.json() as any).catch(() => [])
    return c.json({
      bluesky: (r.topics ?? []).map((t: any) => ({ topic: t.topic, link: `https://bsky.app${t.link}` })),
      mastodon: (Array.isArray(tags) ? tags : []).map((t: any) => ({
        tag: t.name, url: t.url, uses: (t.history ?? []).slice(0, 7).reduce((a: number, h: any) => a + Number(h.uses), 0),
      })),
    })
  })

  api.get('/research/search', async (c) => {
    const q = (c.req.query('q') ?? '').replace(/^#/, '').trim()
    if (!q) return c.json({ error: 'Enter a hashtag or keyword' }, 400)
    const posts = await fetch(`https://mastodon.social/api/v1/timelines/tag/${encodeURIComponent(q)}?limit=20`).then((r) => r.json() as any).catch(() => [])
    return c.json((Array.isArray(posts) ? posts : []).map((p: any) => ({
      author: `@${p.account.acct}`, text: String(p.content).replace(/<\/p>|<br\s*\/?>/g, ' ').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim(),
      url: p.url, likes: p.favourites_count, reposts: p.reblogs_count, replies: p.replies_count, at: p.created_at,
    })).sort((a: any, b: any) => b.likes + b.reposts - (a.likes + a.reposts)))
  })

  /* ---------- Engagement: live metrics for published posts ---------- */
  api.get('/engagement', async (c) => {
    const env = getEnv(c)
    const client = await db(env)
    const rows = (await client.execute({
      sql: `SELECT t.external_id, t.external_url, p.content, p.published_at, ch.provider, ch.name, ch.credentials
            FROM post_targets t JOIN posts p ON p.id=t.post_id JOIN channels ch ON ch.id=t.channel_id
            WHERE p.user_id=? AND t.status='published' ORDER BY p.published_at DESC LIMIT 30`,
      args: [c.get('userId')],
    })).rows as any[]
    const out = await Promise.all(rows.map(async (r) => {
      const pub = PUBLISHERS[r.provider]
      let m = null
      if (pub?.metrics) try { m = await pub.metrics(await open(env.JWT_SECRET, r.credentials), r.external_id) } catch {}
      return { provider: r.provider, channel: r.name, content: r.content, url: r.external_url, at: r.published_at, metrics: m }
    }))
    return c.json(out)
  })

  /* ---------- Knowledge + Studio: simple per-user collections ---------- */
  for (const [table, cols] of [['knowledge', ['title', 'body']], ['snippets', ['kind', 'title', 'body']]] as const) {
    api.get(`/${table}`, async (c) => {
      const client = await db(getEnv(c))
      return c.json((await client.execute({ sql: `SELECT * FROM ${table} WHERE user_id=? ORDER BY created_at DESC`, args: [c.get('userId')] })).rows)
    })
    api.post(`/${table}`, async (c) => {
      const b = await c.req.json()
      const vals = cols.map((k) => String(b[k] ?? '').trim())
      if (vals.some((v) => !v)) return c.json({ error: `${cols.join(', ')} are required` }, 400)
      const client = await db(getEnv(c))
      const id = uid()
      await client.execute({ sql: `INSERT INTO ${table} (id,user_id,${cols.join(',')}) VALUES (?,?,${cols.map(() => '?').join(',')})`, args: [id, c.get('userId'), ...vals] })
      return c.json({ id })
    })
    api.delete(`/${table}/:id`, async (c) => {
      const client = await db(getEnv(c))
      await client.execute({ sql: `DELETE FROM ${table} WHERE id=? AND user_id=?`, args: [c.req.param('id'), c.get('userId')] })
      return c.json({ ok: true })
    })
  }

  /* ---------- AI Agent: turn a goal into a week of scheduled drafts ---------- */
  api.post('/agent/plan', async (c) => {
    const env = getEnv(c)
    const { goal, days = 7, perDay = 1, channelIds = [], hour = 10, tzOffset = 0 } = await c.req.json()
    if (!String(goal ?? '').trim()) return c.json({ error: 'Tell the agent what you want to achieve' }, 400)
    const n = Math.min(Math.max(1, Number(days)), 14) * Math.min(Math.max(1, Number(perDay)), 3)
    const client = await db(env)
    const userId = c.get('userId')
    const kb = (await client.execute({ sql: 'SELECT title, body FROM knowledge WHERE user_id=? LIMIT 20', args: [userId] })).rows
    const context = kb.map((k) => `${k.title}: ${k.body}`).join('\n')
    let posts: string[] | null = null
    const text = await askClaude(env, `You plan social media content. Brand knowledge:\n${context || '(none)'}\nReturn exactly ${n} distinct posts, each under 280 characters, separated by a line containing only "---". No numbering, no preamble.`, String(goal))
    if (text) posts = text.split(/\n-{3,}\n/).map((s) => s.trim()).filter(Boolean).slice(0, n)
    const source = posts?.length ? 'claude' : 'template'
    if (!posts?.length) posts = planTemplate(String(goal), n, kb.map((k) => String(k.title)))
    const owned = channelIds.length
      ? (await client.execute({ sql: `SELECT id FROM channels WHERE user_id=? AND id IN (${channelIds.map(() => '?').join(',')})`, args: [userId, ...channelIds] })).rows.map((r) => String(r.id))
      : []
    const per = Math.ceil(n / Math.min(Math.max(1, Number(days)), 14))
    // tzOffset is the browser's getTimezoneOffset(), so 'hour' lands in the user's local time
    const start = new Date(); start.setUTCDate(start.getUTCDate() + 1); start.setUTCHours(Number(hour), 0, 0, 0)
    start.setTime(start.getTime() + Number(tzOffset) * 60000)
    const stmts: { sql: string; args: any[] }[] = []
    const created = posts.map((content, i) => {
      const when = new Date(start.getTime() + Math.floor(i / per) * 86400_000 + (i % per) * 4 * 3600_000)
      const id = uid()
      stmts.push({ sql: `INSERT INTO posts (id,user_id,content,status,scheduled_at) VALUES (?,?,?,'draft',?)`, args: [id, userId, content, when.toISOString()] })
      for (const ch of owned) stmts.push({ sql: 'INSERT INTO post_targets (id,post_id,channel_id) VALUES (?,?,?)', args: [uid(), id, ch] })
      return { id, content, scheduled_at: when.toISOString() }
    })
    await client.batch(stmts, 'write')
    return c.json({ source, posts: created })
  })
}
