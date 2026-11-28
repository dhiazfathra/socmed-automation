import type { Context, Next } from 'hono'
import { getCookie, setCookie, deleteCookie } from 'hono/cookie'
import { sign, verify } from 'hono/jwt'
import { getEnv } from './env'

const enc = new TextEncoder()
const b64 = (buf: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(buf)))
const unb64 = (s: string) => Uint8Array.from(atob(s), (ch) => ch.charCodeAt(0))

async function derive(password: string, salt: Uint8Array, iterations: number) {
  const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits'])
  return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: salt as BufferSource, iterations }, key, 256)
}

// Cloudflare Workers caps PBKDF2 at 100k iterations.
const ITER = 100_000

export async function hashPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16))
  return `pbkdf2$${ITER}$${b64(salt.buffer)}$${b64(await derive(password, salt, ITER))}`
}

export async function verifyPassword(password: string, stored: string) {
  const [, iter, salt, hash] = stored.split('$')
  const got = b64(await derive(password, unb64(salt), Number(iter)))
  if (got.length !== hash.length) return false
  let diff = 0
  for (let i = 0; i < got.length; i++) diff |= got.charCodeAt(i) ^ hash.charCodeAt(i)
  return diff === 0
}

const COOKIE = 'sa_session'

export async function startSession(c: Context, userId: string) {
  const exp = Math.floor(Date.now() / 1000) + 60 * 60 * 24 * 30
  const token = await sign({ sub: userId, exp }, getEnv(c).JWT_SECRET)
  setCookie(c, COOKIE, token, {
    httpOnly: true, sameSite: 'Lax', path: '/', maxAge: 60 * 60 * 24 * 30,
    secure: new URL(c.req.url).protocol === 'https:',
  })
}

export const endSession = (c: Context) => deleteCookie(c, COOKIE, { path: '/' })

export type AuthVars = { Variables: { userId: string } }

export async function requireAuth(c: Context, next: Next) {
  const token = getCookie(c, COOKIE)
  if (!token) return c.json({ error: 'unauthorized' }, 401)
  try {
    const payload = await verify(token, getEnv(c).JWT_SECRET, 'HS256')
    c.set('userId', String(payload.sub))
  } catch {
    return c.json({ error: 'unauthorized' }, 401)
  }
  await next()
}
