import type { Env } from './env'
import { providerById } from '../shared/providers'

type Req = { prompt: string; tone?: string; provider?: string }

/** Claude when ANTHROPIC_API_KEY is set; otherwise a deterministic template so the feature still works. */
export async function generateCaption(env: Env, { prompt, tone = 'friendly', provider }: Req) {
  const limit = providerById(provider ?? '')?.limit ?? 500
  if (env.ANTHROPIC_API_KEY) {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-haiku-5-5',
        max_tokens: 600,
        system: `You write social media posts. Return exactly 3 alternative posts separated by a line containing only "---". Each must be under ${limit} characters, ${tone} in tone, with at most 3 relevant hashtags. No preamble.`,
        messages: [{ role: 'user', content: prompt }],
      }),
    })
    if (res.ok) {
      const data: any = await res.json()
      const text: string = data.content?.map((b: any) => b.text ?? '').join('') ?? ''
      const options = text.split(/\n-{3,}\n/).map((s) => s.trim()).filter(Boolean).slice(0, 3)
      if (options.length) return { source: 'claude', options }
    }
  }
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
