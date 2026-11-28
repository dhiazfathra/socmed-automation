import type { Env } from './env'
import { providerById } from '../shared/providers'

type Req = { prompt: string; tone?: string; provider?: string }

/** Claude when ANTHROPIC_API_KEY is set; otherwise a deterministic template so the feature still works. */
export async function generateCaption(env: Env, { prompt, tone = 'friendly', provider }: Req) {
  const limit = providerById(provider ?? '')?.limit ?? 500
  const text = await askClaude(env,
    `You write social media posts. Return exactly 3 alternative posts separated by a line containing only "---". Each must be under ${limit} characters, ${tone} in tone, with at most 3 relevant hashtags. No preamble.`,
    prompt)
  const options = (text ?? '').split(/\n-{3,}\n/).map((s) => s.trim()).filter(Boolean).slice(0, 3)
  if (options.length) return { source: 'claude', options }
  return { source: 'template', options: templates(prompt.trim(), tone, limit) }
}

export function templates(topic: string, tone: string, limit: number) {
  const tags = [...new Set(topic.toLowerCase().match(/[a-z][a-z0-9]{3,}/g) ?? [])].slice(0, 3).map((w) => `#${w}`).join(' ')
  const opener = { friendly: 'Hey friends 👋', professional: 'Update:', playful: 'Guess what? 🎉', bold: 'Big news.' }[tone] ?? 'Quick update:'
  return [
    `${opener} ${topic}\n\n${tags}`,
    `${topic}. What do you think? Tell us below 👇\n\n${tags}`,
    `Here's something worth your scroll: ${topic}.\n\nSave this for later. ${tags}`,
  ].map((s) => s.slice(0, limit))
}

/** One Claude call; null when no key is set or the call fails, so callers fall back to templates. */
export async function askClaude(env: Env, system: string, user: string): Promise<string | null> {
  if (!env.ANTHROPIC_API_KEY) return null
  const res = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
    body: JSON.stringify({ model: 'claude-haiku-5-5', max_tokens: 2000, system, messages: [{ role: 'user', content: user }] }),
  }).catch(() => null)
  if (!res?.ok) return null
  const data: any = await res.json()
  return data.content?.map((b: any) => b.text ?? '').join('') || null
}

const ANGLES = [
  (g: string) => `Why ${g} matters, in one sentence: it saves you time you didn't know you were losing.`,
  (g: string) => `Behind the scenes: how we approach ${g}. What would you do differently?`,
  (g: string) => `3 quick tips on ${g}:\n1. Start small\n2. Stay consistent\n3. Measure what works`,
  (g: string) => `Myth vs fact about ${g}. Most people get this one wrong 👇`,
  (g: string) => `Question for you: what's your biggest challenge with ${g}?`,
  (g: string) => `A small win this week on ${g}. Progress over perfection.`,
  (g: string) => `Save this for later: a checklist for ${g}.`,
]

export function planTemplate(goal: string, n: number, topics: string[] = []) {
  return Array.from({ length: n }, (_, i) => {
    const subject = topics.length ? `${goal} (${topics[i % topics.length]})` : goal
    return ANGLES[i % ANGLES.length](subject).slice(0, 280)
  })
}
