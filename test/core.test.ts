import { describe, expect, it } from 'vitest'
import { hashPassword, verifyPassword } from '../src/server/auth'
import { seal, open } from '../src/server/vault'
import { matches, render } from '../src/server/engine'
import { linkFacets } from '../src/server/providers'
import { templates } from '../src/server/ai'

describe('auth', () => {
  it('hashes and verifies passwords', async () => {
    const h = await hashPassword('hunter22!')
    expect(await verifyPassword('hunter22!', h)).toBe(true)
    expect(await verifyPassword('wrong-pass', h)).toBe(false)
  })
})

describe('vault', () => {
  it('round-trips and rejects the wrong key', async () => {
    const s = await seal('k1', { token: 'abc' })
    expect(await open('k1', s)).toEqual({ token: 'abc' })
    await expect(open('k2', s)).rejects.toThrow()
  })
})

describe('automation matching', () => {
  it('matches comma keywords case-insensitively', () => {
    expect(matches('price, Ongkir', 'What is the PRICE?')).toBe(true)
    expect(matches('price, ongkir', 'hello')).toBe(false)
    expect(matches('*', 'anything')).toBe(true)
    expect(matches(' , ', 'anything')).toBe(false)
    expect(render('Hi {author}!', '@a')).toBe('Hi @a!')
  })
})

describe('bluesky facets', () => {
  it('uses UTF-8 byte offsets', () => {
    const [f] = linkFacets('héllo https://x.io ok') as any[]
    expect(f.index).toEqual({ byteStart: 7, byteEnd: 7 + 'https://x.io'.length })
  })
})

describe('ai templates', () => {
  it('respects the provider limit', () => {
    for (const t of templates('a'.repeat(400), 'bold', 300)) expect(t.length).toBeLessThanOrEqual(300)
  })
})

import { planTemplate } from '../src/server/ai'
import { authorizeUrl, pkcePair, OAUTH } from '../src/server/providers/oauth'

describe('agent plan template', () => {
  it('returns n posts within 280 chars, cycling topics', () => {
    const p = planTemplate('coffee', 9, ['beans', 'brewing'])
    expect(p).toHaveLength(9)
    expect(p.every((x) => x.length <= 280)).toBe(true)
    expect(p[1]).toContain('brewing')
  })
})

describe('oauth', () => {
  it('builds PKCE pairs and provider-specific authorize URLs', async () => {
    const { verifier, challenge } = await pkcePair()
    expect(verifier).toMatch(/^[A-Za-z0-9_-]{43}$/)
    expect(challenge).toMatch(/^[A-Za-z0-9_-]{43}$/)
    const x = new URL(authorizeUrl('x', 'cid', 'https://a/cb', 's1', challenge))
    expect(x.searchParams.get('code_challenge_method')).toBe('S256')
    expect(x.searchParams.get('scope')).toBe(OAUTH.x.scopes.join(' '))
    const tt = new URL(authorizeUrl('tiktok', 'key', 'https://a/cb', 's2', challenge))
    expect(tt.searchParams.get('client_key')).toBe('key')
    expect(tt.searchParams.get('scope')).toBe('user.info.basic,video.publish')
    expect(new URL(authorizeUrl('linkedin', 'c', 'https://a/cb', 's')).searchParams.get('code_challenge')).toBeNull()
  })
})
