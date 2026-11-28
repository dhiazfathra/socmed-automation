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
