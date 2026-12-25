import { z } from 'zod'

export const AiProviderIdSchema = z.enum([
  'deepseek',
  'gemini',
  'openai',
  'openrouter',
  'anthropic',
  'custom',
])
export type AiProviderId = z.infer<typeof AiProviderIdSchema>

export const AiClientConfigSchema = z.object({
  provider: AiProviderIdSchema,
  apiKey: z.string().default(''),
  model: z.string().default(''),
  baseUrl: z.string().default(''),
})
export type AiClientConfig = z.infer<typeof AiClientConfigSchema>

export interface AiProviderPreset {
  id: AiProviderId
  name: string
  defaultModel: string
  defaultBaseUrl: string
  requiresKey: boolean
  keyPlaceholder: string
  hint_id: string
  hint_en: string
}

export const AI_PROVIDER_PRESETS: AiProviderPreset[] = [
  {
    id: 'deepseek',
    name: 'DeepSeek',
    defaultModel: 'deepseek-chat',
    defaultBaseUrl: 'https://api.deepseek.com/v1',
    requiresKey: true,
    keyPlaceholder: 'sk-...',
    hint_id: 'Hemat biaya dan kuat untuk analisis struktur kalimat terstruktur.',
    hint_en: 'Cost-effective and strong at structured JSON grammar analysis.',
  },
  {
    id: 'gemini',
    name: 'Google Gemini',
    defaultModel: 'gemini-2.5-flash',
    defaultBaseUrl: 'https://generativelanguage.googleapis.com/v1beta',
    requiresKey: true,
    keyPlaceholder: 'AIza...',
    hint_id: 'Cepat, ada tier gratis di Google AI Studio, bagus untuk Bahasa Indonesia.',
    hint_en: 'Fast, offers a free tier in Google AI Studio, great for Indonesian explanations.',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    defaultModel: 'gpt-4o-mini',
    defaultBaseUrl: 'https://api.openai.com/v1',
    requiresKey: true,
    keyPlaceholder: 'sk-proj-...',
    hint_id: 'Stabil untuk koreksi tulisan dan output JSON ketat.',
    hint_en: 'Reliable for writing feedback and strict JSON responses.',
  },
  {
    id: 'openrouter',
    name: 'OpenRouter',
    defaultModel: 'openrouter/free',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    requiresKey: true,
    keyPlaceholder: 'sk-or-v1-...',
    hint_id: 'Satu API key untuk ratusan model, termasuk router gratis "openrouter/free".',
    hint_en: 'One API key for hundreds of models, including the auto free router "openrouter/free".',
  },
  {
    id: 'anthropic',
    name: 'Anthropic Claude',
    defaultModel: 'claude-haiku-4-5',
    defaultBaseUrl: 'https://api.anthropic.com/v1',
    requiresKey: true,
    keyPlaceholder: 'sk-ant-...',
    hint_id: 'Penjelasan bahasa sangat alami dan bernuansa tutor.',
    hint_en: 'Very natural, nuanced tutor explanations.',
  },
  {
    id: 'custom',
    name: 'Custom / Local (Ollama, Groq, LM Studio)',
    defaultModel: 'llama3.1:8b',
    defaultBaseUrl: 'http://localhost:11434/v1',
    requiresKey: false,
    keyPlaceholder: 'Optional for local servers',
    hint_id: 'Endpoint apa pun yang kompatibel dengan OpenAI Chat Completions.',
    hint_en: 'Any OpenAI-compatible Chat Completions endpoint (local or hosted).',
  },
]

const STORAGE_KEY = 'noema:ai-config:v1'

export function getProviderPreset(id: AiProviderId): AiProviderPreset {
  return (
    AI_PROVIDER_PRESETS.find((p) => p.id === id) ?? AI_PROVIDER_PRESETS[0]
  )
}

export function getDefaultAiConfig(): AiClientConfig {
  const preset = AI_PROVIDER_PRESETS[0]
  return {
    provider: preset.id,
    apiKey: '',
    model: preset.defaultModel,
    baseUrl: preset.defaultBaseUrl,
  }
}

export function getStoredAiConfig(): AiClientConfig {
  if (typeof window === 'undefined') {
    return getDefaultAiConfig()
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return getDefaultAiConfig()
    const parsed = AiClientConfigSchema.safeParse(JSON.parse(raw))
    if (parsed.success) return parsed.data
  } catch {
    // Ignore corrupt storage
  }
  return getDefaultAiConfig()
}

export function saveStoredAiConfig(config: AiClientConfig): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config))
  } catch {
    // Ignore storage quota errors
  }
}

export function clearStoredAiConfig(): void {
  if (typeof window === 'undefined') return
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore storage errors
  }
}

export function hasActiveClientAiConfig(config?: AiClientConfig): boolean {
  const cfg = config ?? getStoredAiConfig()
  if (cfg.apiKey.trim().length > 0) return true
  if (cfg.provider === 'custom' && cfg.baseUrl.trim().length > 0) return true
  return false
}
