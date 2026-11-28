import { serve } from '@hono/node-server'
import { readFileSync, existsSync } from 'node:fs'
import app from './app'

if (existsSync('.env')) for (const l of readFileSync('.env', 'utf8').split('\n')) {
  const m = l.match(/^([A-Z_]+)=(.*)$/); if (m && !process.env[m[1]]) process.env[m[1]] = m[2]
}
serve({ fetch: app.fetch, port: 8787 }, () => console.log('api on :8787'))
