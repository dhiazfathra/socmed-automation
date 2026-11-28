export type Field = { key: string; label: string; type?: 'text' | 'password' | 'url'; placeholder?: string; help?: string }

export type ProviderInfo = {
  id: string
  name: string
  color: string
  limit: number
  blurb: string
  /** direct = credentials pasted in-app; oauth = needs a registered developer app */
  mode: 'direct' | 'oauth'
  fields: Field[]
  inbox?: boolean
}

export const PROVIDERS: ProviderInfo[] = [
  {
    id: 'bluesky', name: 'Bluesky', color: '#1185fe', limit: 300, mode: 'direct', inbox: true,
    blurb: 'Your handle and an app password',
    fields: [
      { key: 'service', label: 'PDS host', type: 'url', placeholder: 'https://bsky.social' },
      { key: 'identifier', label: 'Handle', placeholder: 'you.bsky.social' },
      { key: 'password', label: 'App password', type: 'password', help: 'Settings → Privacy and security → App passwords' },
    ],
  },
  {
    id: 'mastodon', name: 'Mastodon', color: '#6364ff', limit: 500, mode: 'direct', inbox: true,
    blurb: 'Any instance, with an access token',
    fields: [
      { key: 'instance', label: 'Instance URL', type: 'url', placeholder: 'https://mastodon.social' },
      { key: 'token', label: 'Access token', type: 'password', help: 'Preferences → Development → New application (read, write)' },
    ],
  },
  {
    id: 'devto', name: 'DEV Community', color: '#0a0a0a', limit: 100000, mode: 'direct',
    blurb: 'Your account, with an API key',
    fields: [{ key: 'apiKey', label: 'API key', type: 'password', help: 'dev.to/settings/extensions' }],
  },
  {
    id: 'telegram', name: 'Telegram', color: '#229ed9', limit: 4096, mode: 'direct',
    blurb: 'Channels and groups you manage',
    fields: [
      { key: 'botToken', label: 'Bot token', type: 'password', help: 'From @BotFather; add the bot as channel admin' },
      { key: 'chatId', label: 'Chat ID', placeholder: '@yourchannel or -100…' },
    ],
  },
  {
    id: 'discord', name: 'Discord', color: '#5865f2', limit: 2000, mode: 'direct',
    blurb: 'A text channel in a server you manage',
    fields: [{ key: 'webhookUrl', label: 'Webhook URL', type: 'url', help: 'Channel settings → Integrations → Webhooks' }],
  },
  { id: 'instagram', name: 'Instagram', color: '#e1306c', limit: 2200, mode: 'oauth', blurb: 'Business or Creator', fields: [] },
  { id: 'facebook', name: 'Facebook', color: '#1877f2', limit: 63206, mode: 'oauth', blurb: 'Pages you manage', fields: [] },
  { id: 'youtube', name: 'YouTube', color: '#ff0000', limit: 5000, mode: 'oauth', blurb: 'Channels you manage', fields: [] },
  { id: 'linkedin', name: 'LinkedIn', color: '#0a66c2', limit: 3000, mode: 'oauth', blurb: 'Your member profile', fields: [] },
  { id: 'tiktok', name: 'TikTok', color: '#000000', limit: 2200, mode: 'oauth', blurb: 'The creator account you authorize', fields: [] },
  { id: 'threads', name: 'Threads', color: '#101010', limit: 500, mode: 'oauth', blurb: 'The Threads profile you authorize', fields: [] },
  { id: 'pinterest', name: 'Pinterest', color: '#e60023', limit: 500, mode: 'oauth', blurb: 'The Pinterest account you authorize', fields: [] },
  { id: 'x', name: 'X', color: '#000000', limit: 280, mode: 'oauth', blurb: 'Paid API access required', fields: [] },
]

export const providerById = (id: string) => PROVIDERS.find((p) => p.id === id)

export type PostStatus = 'draft' | 'scheduled' | 'publishing' | 'published' | 'partial' | 'failed'
