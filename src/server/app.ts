import { Hono } from 'hono'
import { getEnv } from './env'
import { db, uid } from './db'
import { hashPassword, verifyPassword, startSession, endSession, requireAuth, type AuthVars } from './auth'
import { PUBLISHERS } from './providers'
import { seal, open } from './vault'
import { publishPost, publishDue, syncInbox } from './engine'
import { providerById } from '../shared/providers'
import { generateCaption } from './ai'

const app = new Hono<AuthVars>().basePath('/api')

app.onError((err, c) => {
  console.error(err)
  return c.json({ error: err.message || 'internal error' }, 500)
})

app.get('/health', (c) => c.json({ ok: true, at: new Date().toISOString() }))

/* ---------- auth ---------- */
const emailOk = (e: unknown): e is string => typeof e === 'string' && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)

app.post('/auth/signup', async (c) => {
  const { email, password, name } = await c.req.json()
  if (!emailOk(email)) return c.json({ error: 'Enter a valid email' }, 400)
  if (typeof password !== 'string' || password.length < 8) return c.json({ error: 'Password needs at least 8 characters' }, 400)
  const client = await db(getEnv(c))
  const id = uid()
  try {
    await client.execute({
      sql: 'INSERT INTO users (id,email,name,password_hash) VALUES (?,?,?,?)',
      args: [id, email.toLowerCase(), String(name || email.split('@')[0]).slice(0, 80), await hashPassword(password)],
    })
  } catch {
    return c.json({ error: 'That email already has an account' }, 409)
  }
  await startSession(c, id)
  return c.json({ ok: true })
})

app.post('/auth/login', async (c) => {
  const { email, password } = await c.req.json()
  const client = await db(getEnv(c))
  const u = (await client.execute({ sql: 'SELECT id,password_hash FROM users WHERE email=?', args: [String(email).toLowerCase()] })).rows[0]
  if (!u || !(await verifyPassword(String(password), String(u.password_hash)))) return c.json({ error: 'Wrong email or password' }, 401)
  await startSession(c, String(u.id))
  return c.json({ ok: true })
})

app.post('/auth/logout', (c) => { endSession(c); return c.json({ ok: true }) })

/* ---------- cron (Vercel Cron / CF scheduled / external pinger) ---------- */
app.get('/cron/tick', async (c) => {
  const env = getEnv(c)
  const auth = c.req.header('authorization')
  if (env.CRON_SECRET && auth !== `Bearer ${env.CRON_SECRET}`) return c.json({ error: 'unauthorized' }, 401)
  const client = await db(env)
  return c.json({ published: await publishDue(client, env), inbox: await syncInbox(client, env.JWT_SECRET) })
})

/* ---------- authed ---------- */
const api = new Hono<AuthVars>()
api.use('*', requireAuth)

api.get('/me', async (c) => {
  const client = await db(getEnv(c))
  const u = (await client.execute({ sql: 'SELECT id,email,name,timezone,created_at FROM users WHERE id=?', args: [c.get('userId')] })).rows[0]
  if (!u) return c.json({ error: 'unauthorized' }, 401)
  return c.json(u)
})

api.patch('/me', async (c) => {
  const { name, timezone } = await c.req.json()
  const client = await db(getEnv(c))
  await client.execute({
    sql: 'UPDATE users SET name=COALESCE(?,name), timezone=COALESCE(?,timezone) WHERE id=?',
    args: [name ?? null, timezone ?? null, c.get('userId')],
  })
  return c.json({ ok: true })
})

api.delete('/me', async (c) => {
  const client = await db(getEnv(c))
  const u = c.get('userId')
  await client.batch([
    { sql: 'DELETE FROM post_targets WHERE post_id IN (SELECT id FROM posts WHERE user_id=?)', args: [u] },
    { sql: 'DELETE FROM posts WHERE user_id=?', args: [u] },
    { sql: 'DELETE FROM channels WHERE user_id=?', args: [u] },
    { sql: 'DELETE FROM automations WHERE user_id=?', args: [u] },
    { sql: 'DELETE FROM inbox_items WHERE user_id=?', args: [u] },
    { sql: 'DELETE FROM users WHERE id=?', args: [u] },
  ], 'write')
  endSession(c)
  return c.json({ ok: true })
})

/* channels */
api.get('/channels', async (c) => {
  const client = await db(getEnv(c))
  const r = await client.execute({ sql: 'SELECT id,provider,name,handle,created_at FROM channels WHERE user_id=? ORDER BY created_at', args: [c.get('userId')] })
  return c.json(r.rows)
})

api.post('/channels', async (c) => {
  const env = getEnv(c)
  const { provider, credentials } = await c.req.json()
  const info = providerById(provider)
  const pub = PUBLISHERS[provider]
  if (!info || !pub) return c.json({ error: 'This network needs an OAuth app configured by the operator' }, 400)
  const creds: Record<string, string> = {}
  for (const f of info.fields) {
    const v = String(credentials?.[f.key] ?? '').trim()
    if (!v && !f.placeholder?.startsWith('https://')) return c.json({ error: `${f.label} is required` }, 400)
    creds[f.key] = v || f.placeholder || ''
  }
  let who
  try { who = await pub.verify(creds) } catch (e) { return c.json({ error: `Could not verify: ${(e as Error).message}` }, 400) }
  const client = await db(env)
  const id = uid()
  await client.execute({
    sql: 'INSERT INTO channels (id,user_id,provider,name,handle,credentials) VALUES (?,?,?,?,?,?)',
    args: [id, c.get('userId'), provider, who.name, who.handle, await seal(env.JWT_SECRET, creds)],
  })
  return c.json({ id, provider, ...who })
})

api.delete('/channels/:id', async (c) => {
  const client = await db(getEnv(c))
  await client.execute({ sql: 'DELETE FROM channels WHERE id=? AND user_id=?', args: [c.req.param('id'), c.get('userId')] })
  return c.json({ ok: true })
})

/* posts */
async function loadPosts(c: any, where = '', args: any[] = []) {
  const client = await db(getEnv(c))
  const posts = (await client.execute({
    sql: `SELECT * FROM posts WHERE user_id=? ${where} ORDER BY COALESCE(scheduled_at, created_at) DESC LIMIT 500`,
    args: [c.get('userId'), ...args],
  })).rows as any[]
  if (!posts.length) return []
  const targets = (await client.execute({
    sql: `SELECT t.*, ch.provider, ch.name AS channel_name FROM post_targets t JOIN channels ch ON ch.id=t.channel_id
          WHERE t.post_id IN (${posts.map(() => '?').join(',')})`,
    args: posts.map((p) => p.id),
  })).rows
  return posts.map((p) => ({ ...p, targets: targets.filter((t: any) => t.post_id === p.id) }))
}

api.get('/posts', async (c) => c.json(await loadPosts(c)))

async function savePost(c: any, id: string | null) {
  const body = await c.req.json()
  const { content, title, mediaUrl, channelIds, scheduledAt, action } = body
  if (typeof content !== 'string' || !content.trim()) return c.json({ error: 'Write something first' }, 400)
  if (!Array.isArray(channelIds)) return c.json({ error: 'channelIds required' }, 400)
  const client = await db(getEnv(c))
  const userId = c.get('userId')
  const owned = channelIds.length
    ? (await client.execute({ sql: `SELECT id FROM channels WHERE user_id=? AND id IN (${channelIds.map(() => '?').join(',')})`, args: [userId, ...channelIds] })).rows.map((r) => String(r.id))
    : []
  if (action !== 'draft' && owned.length === 0) return c.json({ error: 'Pick at least one channel' }, 400)
  if (action === 'schedule' && (!scheduledAt || isNaN(Date.parse(scheduledAt)))) return c.json({ error: 'Pick a date and time' }, 400)
  const status = action === 'schedule' ? 'scheduled' : 'draft'
  const when = scheduledAt ? new Date(scheduledAt).toISOString() : null
  const postId = id ?? uid()
  const stmts = [
    id
      ? { sql: `UPDATE posts SET content=?, title=?, media_url=?, status=?, scheduled_at=? WHERE id=? AND user_id=? AND status NOT IN ('published','publishing')`, args: [content, title ?? null, mediaUrl ?? null, status, when, id, userId] }
      : { sql: `INSERT INTO posts (id,user_id,content,title,media_url,status,scheduled_at) VALUES (?,?,?,?,?,?,?)`, args: [postId, userId, content, title ?? null, mediaUrl ?? null, status, when] },
    { sql: `DELETE FROM post_targets WHERE post_id=? AND status!='published'`, args: [postId] },
    ...owned.map((ch) => ({ sql: `INSERT INTO post_targets (id,post_id,channel_id) VALUES (?,?,?)`, args: [uid(), postId, ch] })),
  ]
  const res = await client.batch(stmts, 'write')
  if (id && res[0].rowsAffected === 0) return c.json({ error: 'Published posts cannot be edited' }, 409)
  if (action === 'now') {
    const s = await publishPost(client, getEnv(c), postId)
    return c.json({ id: postId, status: s })
  }
  return c.json({ id: postId, status })
}

api.post('/posts', (c) => savePost(c, null))
api.put('/posts/:id', (c) => savePost(c, c.req.param('id')))

api.patch('/posts/:id/reschedule', async (c) => {
  const { scheduledAt } = await c.req.json()
  if (isNaN(Date.parse(scheduledAt))) return c.json({ error: 'bad date' }, 400)
  const client = await db(getEnv(c))
  const r = await client.execute({
    sql: `UPDATE posts SET scheduled_at=?, status=CASE WHEN status='draft' THEN 'draft' ELSE 'scheduled' END WHERE id=? AND user_id=? AND status IN ('draft','scheduled','failed')`,
    args: [new Date(scheduledAt).toISOString(), c.req.param('id'), c.get('userId')],
  })
  return r.rowsAffected ? c.json({ ok: true }) : c.json({ error: 'Only drafts and scheduled posts can move' }, 409)
})

api.post('/posts/:id/publish', async (c) => {
  const env = getEnv(c)
  const client = await db(env)
  const own = (await client.execute({ sql: 'SELECT id FROM posts WHERE id=? AND user_id=?', args: [c.req.param('id'), c.get('userId')] })).rows[0]
  if (!own) return c.json({ error: 'not found' }, 404)
  return c.json({ status: await publishPost(client, env, c.req.param('id')) })
})

api.delete('/posts/:id', async (c) => {
  const client = await db(getEnv(c))
  const id = c.req.param('id')
  const r = await client.execute({ sql: 'DELETE FROM posts WHERE id=? AND user_id=?', args: [id, c.get('userId')] })
  if (r.rowsAffected) await client.execute({ sql: 'DELETE FROM post_targets WHERE post_id=?', args: [id] })
  return c.json({ ok: true })
})

api.post('/publish-due', async (c) => {
  const env = getEnv(c)
  return c.json(await publishDue(await db(env), env, c.get('userId')))
})

/* inbox */
api.get('/inbox', async (c) => {
  const client = await db(getEnv(c))
  const r = await client.execute({
    sql: `SELECT i.*, ch.provider, ch.name AS channel_name FROM inbox_items i JOIN channels ch ON ch.id=i.channel_id WHERE i.user_id=? ORDER BY received_at DESC LIMIT 200`,
    args: [c.get('userId')],
  })
  return c.json(r.rows)
})

api.post('/inbox/sync', async (c) => {
  const env = getEnv(c)
  return c.json(await syncInbox(await db(env), env.JWT_SECRET, c.get('userId')))
})

api.post('/inbox/:id/reply', async (c) => {
  const env = getEnv(c)
  const { text } = await c.req.json()
  if (!String(text ?? '').trim()) return c.json({ error: 'Reply is empty' }, 400)
  const client = await db(env)
  const it = (await client.execute({
    sql: `SELECT i.*, ch.provider, ch.credentials FROM inbox_items i JOIN channels ch ON ch.id=i.channel_id WHERE i.id=? AND i.user_id=?`,
    args: [c.req.param('id'), c.get('userId')],
  })).rows[0] as any
  if (!it) return c.json({ error: 'not found' }, 404)
  const p = PUBLISHERS[it.provider]
  if (!p?.reply) return c.json({ error: 'Replies not supported for this network' }, 400)
  await p.reply(await open(env.JWT_SECRET, it.credentials), { externalId: it.external_id, meta: JSON.parse(it.meta || 'null') }, text)
  await client.execute({ sql: 'UPDATE inbox_items SET replied=1 WHERE id=?', args: [it.id] })
  return c.json({ ok: true })
})

/* automations */
api.get('/automations', async (c) => {
  const client = await db(getEnv(c))
  return c.json((await client.execute({ sql: 'SELECT * FROM automations WHERE user_id=? ORDER BY created_at DESC', args: [c.get('userId')] })).rows)
})

api.post('/automations', async (c) => {
  const { name, keyword, reply, channelId } = await c.req.json()
  if (!keyword?.trim() || !reply?.trim()) return c.json({ error: 'Keyword and reply are required' }, 400)
  const client = await db(getEnv(c))
  const id = uid()
  await client.execute({
    sql: 'INSERT INTO automations (id,user_id,name,channel_id,keyword,reply) VALUES (?,?,?,?,?,?)',
    args: [id, c.get('userId'), String(name || keyword).slice(0, 80), channelId || null, keyword, reply],
  })
  return c.json({ id })
})

api.patch('/automations/:id', async (c) => {
  const { enabled } = await c.req.json()
  const client = await db(getEnv(c))
  await client.execute({ sql: 'UPDATE automations SET enabled=? WHERE id=? AND user_id=?', args: [enabled ? 1 : 0, c.req.param('id'), c.get('userId')] })
  return c.json({ ok: true })
})

api.delete('/automations/:id', async (c) => {
  const client = await db(getEnv(c))
  await client.execute({ sql: 'DELETE FROM automations WHERE id=? AND user_id=?', args: [c.req.param('id'), c.get('userId')] })
  return c.json({ ok: true })
})

/* analytics */
api.get('/analytics', async (c) => {
  const client = await db(getEnv(c))
  const u = c.get('userId')
  const [byStatus, byChannel, byDay, inbox, autos] = await client.batch([
    { sql: 'SELECT status, COUNT(*) n FROM posts WHERE user_id=? GROUP BY status', args: [u] },
    { sql: `SELECT ch.provider, ch.name, COUNT(t.id) n, SUM(t.status='published') ok, SUM(t.status='failed') failed
            FROM channels ch LEFT JOIN post_targets t ON t.channel_id=ch.id WHERE ch.user_id=? GROUP BY ch.id`, args: [u] },
    { sql: `SELECT substr(COALESCE(published_at, scheduled_at, created_at),1,10) d, COUNT(*) n FROM posts
            WHERE user_id=? AND COALESCE(published_at, scheduled_at, created_at) >= date('now','-29 days') GROUP BY d ORDER BY d`, args: [u] },
    { sql: 'SELECT COUNT(*) n, SUM(replied) replied FROM inbox_items WHERE user_id=?', args: [u] },
    { sql: 'SELECT COALESCE(SUM(runs),0) runs FROM automations WHERE user_id=?', args: [u] },
  ], 'read')
  return c.json({
    byStatus: byStatus.rows, byChannel: byChannel.rows, byDay: byDay.rows,
    inbox: inbox.rows[0], automationRuns: autos.rows[0]?.runs ?? 0,
  })
})

/* AI */
api.post('/ai/caption', async (c) => {
  const { prompt, tone, provider } = await c.req.json()
  if (!String(prompt ?? '').trim()) return c.json({ error: 'Describe what the post is about' }, 400)
  return c.json(await generateCaption(getEnv(c), { prompt, tone, provider }))
})

import { registerExtra } from './routes/extra'
registerExtra(app, api)

app.route('/', api)

export default app
