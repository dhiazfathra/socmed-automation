import type { Context } from 'hono'

export type Env = {
  TURSO_DATABASE_URL: string
  TURSO_AUTH_TOKEN?: string
  JWT_SECRET: string
  CRON_SECRET?: string
  ANTHROPIC_API_KEY?: string
  /** any other variable, e.g. LINKEDIN_CLIENT_ID */
  raw: (key: string) => string | undefined
}

// Cloudflare passes bindings on c.env; Vercel/Node expose process.env.
export function getEnv(c: Context): Env {
  const fromBindings = (c.env ?? {}) as Partial<Env>
  const fromProcess = (typeof process !== 'undefined' ? process.env : {}) as Partial<Env>
  const pick = (k: Exclude<keyof Env, 'raw'>) => fromBindings[k] ?? fromProcess[k]
  return {
    TURSO_DATABASE_URL: pick('TURSO_DATABASE_URL') ?? 'file:local.db',
    TURSO_AUTH_TOKEN: pick('TURSO_AUTH_TOKEN'),
    JWT_SECRET: pick('JWT_SECRET') ?? 'dev-only-secret-change-me',
    CRON_SECRET: pick('CRON_SECRET'),
    ANTHROPIC_API_KEY: pick('ANTHROPIC_API_KEY'),
    raw: (k: string) => (fromBindings as any)[k] ?? (fromProcess as any)[k],
  }
}
