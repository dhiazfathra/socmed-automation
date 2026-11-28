export class ApiError extends Error {
  constructor(message: string, public status: number) { super(message) }
}

export async function api<T = any>(path: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(`/api${path}`, {
    method: opts.method ?? (opts.body ? 'POST' : 'GET'),
    headers: opts.body ? { 'content-type': 'application/json' } : undefined,
    body: opts.body ? JSON.stringify(opts.body) : undefined,
    credentials: 'same-origin',
  })
  const data: any = await res.json().catch(() => ({}))
  if (!res.ok) throw new ApiError(data.error ?? res.statusText, res.status)
  return data
}

export type Channel = { id: string; provider: string; name: string; handle: string; created_at: string }
export type Target = { id: string; channel_id: string; provider: string; channel_name: string; status: string; external_url?: string; error?: string }
export type Post = {
  id: string; content: string; title?: string; media_url?: string; status: string
  scheduled_at?: string; published_at?: string; created_at: string; targets: Target[]
}
export type InboxItem = {
  id: string; provider: string; channel_name: string; kind: string; author: string
  text: string; url?: string; replied: number; received_at: string
}
export type Automation = { id: string; name: string; keyword: string; reply: string; channel_id?: string; enabled: number; runs: number }
