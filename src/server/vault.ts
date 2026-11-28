// AES-GCM encryption for channel credentials at rest, keyed from JWT_SECRET.
const enc = new TextEncoder()
const dec = new TextDecoder()

async function key(secret: string) {
  const raw = await crypto.subtle.digest('SHA-256', enc.encode(`vault:${secret}`))
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
}
const b64 = (u: Uint8Array) => btoa(String.fromCharCode(...u))
const unb64 = (s: string) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

export async function seal(secret: string, data: unknown) {
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await key(secret), enc.encode(JSON.stringify(data)))
  return `v1.${b64(iv)}.${b64(new Uint8Array(ct))}`
}

export async function open<T = Record<string, string>>(secret: string, sealed: string): Promise<T> {
  const [, iv, ct] = sealed.split('.')
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, await key(secret), unb64(ct))
  return JSON.parse(dec.decode(pt))
}
