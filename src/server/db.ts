import { createClient, type Client } from '@libsql/client/web'
import type { Env } from './env'

const SCHEMA = [
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY, email TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
    password_hash TEXT NOT NULL, timezone TEXT NOT NULL DEFAULT 'UTC',
    created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  `CREATE TABLE IF NOT EXISTS channels (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, provider TEXT NOT NULL,
    name TEXT NOT NULL, handle TEXT, credentials TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  `CREATE TABLE IF NOT EXISTS posts (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, content TEXT NOT NULL,
    title TEXT, media_url TEXT, status TEXT NOT NULL DEFAULT 'draft',
    scheduled_at TEXT, published_at TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  `CREATE TABLE IF NOT EXISTS post_targets (
    id TEXT PRIMARY KEY, post_id TEXT NOT NULL, channel_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending', external_id TEXT, external_url TEXT, error TEXT)`,
  `CREATE TABLE IF NOT EXISTS automations (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, name TEXT NOT NULL,
    channel_id TEXT, keyword TEXT NOT NULL, reply TEXT NOT NULL,
    enabled INTEGER NOT NULL DEFAULT 1, runs INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  `CREATE TABLE IF NOT EXISTS inbox_items (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, channel_id TEXT NOT NULL,
    external_id TEXT NOT NULL, kind TEXT NOT NULL, author TEXT NOT NULL,
    text TEXT NOT NULL, url TEXT, meta TEXT, replied INTEGER NOT NULL DEFAULT 0,
    received_at TEXT NOT NULL, UNIQUE(channel_id, external_id))`,
  `CREATE TABLE IF NOT EXISTS knowledge (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  `CREATE TABLE IF NOT EXISTS snippets (
    id TEXT PRIMARY KEY, user_id TEXT NOT NULL, kind TEXT NOT NULL, title TEXT NOT NULL, body TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  `CREATE TABLE IF NOT EXISTS oauth_states (
    state TEXT PRIMARY KEY, user_id TEXT NOT NULL, provider TEXT NOT NULL, verifier TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT (datetime('now')))`,
  `CREATE INDEX IF NOT EXISTS posts_due ON posts(status, scheduled_at)`,
]

let cached: { key: string; client: Client; ready: Promise<void> } | null = null

export async function db(env: Env): Promise<Client> {
  const key = env.TURSO_DATABASE_URL
  if (!cached || cached.key !== key) {
    const client = createClient({ url: key, authToken: env.TURSO_AUTH_TOKEN })
    const ready = client.batch(SCHEMA, 'write').then(() => undefined)
    cached = { key, client, ready }
  }
  try {
    await cached.ready
  } catch (e) {
    cached = null
    throw e
  }
  return cached.client
}

export const uid = () => crypto.randomUUID()
