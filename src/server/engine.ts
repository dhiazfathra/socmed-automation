import type { Client } from '@libsql/client/web'
import { PUBLISHERS, type Provider } from './providers'
import { open, seal } from './vault'
import { OAUTH, envKey, refreshIfNeeded } from './providers/oauth'
import type { Env } from './env'
import { uid } from './db'

/** Publish one post to all its targets and roll the per-target results into a post status. */
export async function publishPost(client: Client, env: Env, postId: string) {
  const secret = env.JWT_SECRET
  // Claim the post so overlapping cron runs don't double-publish.
  const claim = await client.execute({
    sql: `UPDATE posts SET status='publishing' WHERE id=? AND status IN ('scheduled','draft','failed','partial')`,
    args: [postId],
  })
  if (claim.rowsAffected === 0) return
  const post = (await client.execute({ sql: 'SELECT * FROM posts WHERE id=?', args: [postId] })).rows[0] as any
  const targets = (await client.execute({
    sql: `SELECT t.id, t.status, c.id AS channel_id, c.provider, c.credentials FROM post_targets t JOIN channels c ON c.id=t.channel_id WHERE t.post_id=?`,
    args: [postId],
  })).rows as any[]

  let ok = 0
  for (const t of targets) {
    if (t.status === 'published') { ok++; continue }
    try {
      let creds = await open(secret, t.credentials)
      let pub: Pick<Provider, 'publish'> | undefined = PUBLISHERS[t.provider]
      if (!pub && OAUTH[t.provider]) {
        const k = envKey(t.provider)
        const id = env.raw(`${k}_CLIENT_ID`), sec = env.raw(`${k}_CLIENT_SECRET`)
        if (!id || !sec) throw new Error(`${k}_CLIENT_ID / ${k}_CLIENT_SECRET are not configured`)
        const fresh = await refreshIfNeeded(t.provider, id, sec, creds)
        if (fresh) {
          creds = fresh
          await client.execute({ sql: 'UPDATE channels SET credentials=? WHERE id=?', args: [await seal(secret, fresh), t.channel_id] })
        }
        pub = OAUTH[t.provider]
      }
      if (!pub) throw new Error(`No publisher for ${t.provider}`)
      const r = await pub.publish(creds, { content: post.content, title: post.title, mediaUrl: post.media_url })
      await client.execute({
        sql: `UPDATE post_targets SET status='published', external_id=?, external_url=?, error=NULL WHERE id=?`,
        args: [r.id, r.url ?? null, t.id],
      })
      ok++
    } catch (e) {
      await client.execute({ sql: `UPDATE post_targets SET status='failed', error=? WHERE id=?`, args: [String((e as Error).message).slice(0, 500), t.id] })
    }
  }
  const status = targets.length === 0 ? 'failed' : ok === targets.length ? 'published' : ok === 0 ? 'failed' : 'partial'
  await client.execute({
    sql: `UPDATE posts SET status=?, published_at=CASE WHEN ? > 0 THEN datetime('now') ELSE published_at END WHERE id=?`,
    args: [status, ok, postId],
  })
  return status
}

export async function publishDue(client: Client, env: Env, userId?: string) {
  const rows = (await client.execute({
    sql: `SELECT id FROM posts WHERE status='scheduled' AND scheduled_at <= ? ${userId ? 'AND user_id=?' : ''} LIMIT 25`,
    args: userId ? [new Date().toISOString(), userId] : [new Date().toISOString()],
  })).rows
  const out: Record<string, string | undefined> = {}
  for (const r of rows) out[String(r.id)] = await publishPost(client, env, String(r.id))
  return out
}

/** Pull mentions/replies into the inbox, then fire matching automations once per item. */
export async function syncInbox(client: Client, secret: string, userId?: string) {
  const channels = (await client.execute({
    sql: `SELECT * FROM channels ${userId ? 'WHERE user_id=?' : ''}`, args: userId ? [userId] : [],
  })).rows as any[]
  let added = 0, replied = 0
  const errors: string[] = []
  for (const ch of channels) {
    const p = PUBLISHERS[ch.provider]
    if (!p?.fetchInbox) continue
    try {
      const creds = await open(secret, ch.credentials)
      const items = await p.fetchInbox(creds)
      const rules = (await client.execute({
        sql: `SELECT * FROM automations WHERE user_id=? AND enabled=1 AND (channel_id IS NULL OR channel_id=?)`,
        args: [ch.user_id, ch.id],
      })).rows as any[]
      for (const it of items) {
        const ins = await client.execute({
          sql: `INSERT OR IGNORE INTO inbox_items (id,user_id,channel_id,external_id,kind,author,text,url,meta,received_at) VALUES (?,?,?,?,?,?,?,?,?,?)`,
          args: [uid(), ch.user_id, ch.id, it.externalId, it.kind, it.author, it.text, it.url ?? null, JSON.stringify(it.meta ?? null), it.receivedAt],
        })
        if (ins.rowsAffected === 0) continue
        added++
        const rule = rules.find((r) => matches(r.keyword, it.text))
        if (rule && p.reply) {
          try {
            await p.reply(creds, it, render(rule.reply, it.author))
            await client.execute({ sql: `UPDATE inbox_items SET replied=1 WHERE channel_id=? AND external_id=?`, args: [ch.id, it.externalId] })
            await client.execute({ sql: `UPDATE automations SET runs=runs+1 WHERE id=?`, args: [rule.id] })
            replied++
          } catch (e) { errors.push(`${ch.name}: ${(e as Error).message}`) }
        }
      }
    } catch (e) { errors.push(`${ch.name}: ${(e as Error).message}`) }
  }
  return { added, replied, errors }
}

/** keyword field: comma-separated, case-insensitive; "*" matches everything. */
export function matches(keyword: string, text: string) {
  const t = text.toLowerCase()
  return keyword.split(',').map((k) => k.trim().toLowerCase()).filter(Boolean).some((k) => k === '*' || t.includes(k))
}
export const render = (tpl: string, author: string) => tpl.replaceAll('{author}', author)
