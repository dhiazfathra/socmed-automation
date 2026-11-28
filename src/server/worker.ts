/// <reference types="@cloudflare/workers-types" />
import app from './app'
import { db } from './db'
import { publishDue, syncInbox } from './engine'
import type { Env } from './env'

type Bindings = Env & { ASSETS: { fetch: (r: Request) => Promise<Response> } }

export default {
  async fetch(req: Request, env: Bindings, ctx: ExecutionContext) {
    const url = new URL(req.url)
    if (url.pathname.startsWith('/api/')) return app.fetch(req, env, ctx)
    return env.ASSETS.fetch(req)
  },
  async scheduled(_e: ScheduledController, env: Bindings, ctx: ExecutionContext) {
    const e = { ...env, raw: (k: string) => (env as any)[k] }
    ctx.waitUntil(db(e).then(async (c) => { await publishDue(c, e); await syncInbox(c, env.JWT_SECRET) }))
  },
}
