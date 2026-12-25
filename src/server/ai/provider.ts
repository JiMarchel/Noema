import type { z } from 'zod'
import {
  AiProviderIdSchema,
  getProviderPreset,
} from '#/lib/ai-config'
import type { AiClientConfig, AiProviderId } from '#/lib/ai-config'
import { ApiError } from '#/lib/api/schemas'

export interface ResolvedAiConfig {
  provider: AiProviderId
  apiKey: string
  model: string
  baseUrl: string
  source: 'client' | 'env'
}

const REQUEST_TIMEOUT_MS = 35_000

export function resolveAiConfig(
  clientConfig?: Partial<AiClientConfig>,
): ResolvedAiConfig | null {
  // 1. Prefer user-supplied BYOK config from browser Settings when provided
  if (clientConfig?.provider) {
    const parsedProvider = AiProviderIdSchema.safeParse(clientConfig.provider)
    if (parsedProvider.success) {
      const preset = getProviderPreset(parsedProvider.data)
      const apiKey = (clientConfig.apiKey ?? '').trim()
      const baseUrl = (clientConfig.baseUrl ?? '').trim() || preset.defaultBaseUrl
      const model = (clientConfig.model ?? '').trim() || preset.defaultModel

      if (apiKey.length > 0 || (parsedProvider.data === 'custom' && baseUrl.length > 0)) {
        return {
          provider: parsedProvider.data,
          apiKey,
          model,
          baseUrl: baseUrl.replace(/\/+$/, ''),
          source: 'client',
        }
      }
    }
  }

  // 2. Fallback to optional server environment variables (for self-hosted deployments)
  const envProviderRaw = (process.env.AI_PROVIDER ?? '').trim().toLowerCase()
  const envKey = (process.env.AI_API_KEY ?? process.env.DEEPSEEK_API_KEY ?? '').trim()
  const envBase = (process.env.AI_BASE_URL ?? '').trim()
  const envModel = (process.env.AI_MODEL ?? '').trim()

  const parsedEnvProvider = AiProviderIdSchema.safeParse(
    envProviderRaw || (process.env.DEEPSEEK_API_KEY ? 'deepseek' : ''),
  )

  if (parsedEnvProvider.success) {
    const preset = getProviderPreset(parsedEnvProvider.data)
    if (envKey.length > 0 || (parsedEnvProvider.data === 'custom' && envBase.length > 0)) {
      return {
        provider: parsedEnvProvider.data,
        apiKey: envKey,
        model: envModel || preset.defaultModel,
        baseUrl: (envBase || preset.defaultBaseUrl).replace(/\/+$/, ''),
        source: 'env',
      }
    }
  }

  return null
}

function extractJsonText(raw: string): string {
  const trimmed = raw.trim()
  const fenceMatch = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fenceMatch?.[1]) {
    return fenceMatch[1].trim()
  }

  const firstBrace = trimmed.indexOf('{')
  const lastBrace = trimmed.lastIndexOf('}')
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1)
  }

  return trimmed
}

async function callOpenAiCompatible(
  config: ResolvedAiConfig,
  system: string,
  user: string,
  jsonMode: boolean,
): Promise<string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  }
  if (config.apiKey) {
    headers.Authorization = `Bearer ${config.apiKey}`
  }
  if (config.provider === 'openrouter') {
    headers['HTTP-Referer'] = 'https://noema.local'
    headers['X-Title'] = 'Noema English Tutor'
  }

  const send = async (withJsonFormat: boolean) => {
    const body: Record<string, unknown> = {
      model: config.model,
      temperature: 0.2,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user },
      ],
    }
    if (withJsonFormat && config.provider !== 'custom') {
      body.response_format = { type: 'json_object' }
    }

    return fetch(`${config.baseUrl}/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
  }

  let response = await send(jsonMode)
  if (!response.ok && response.status === 400 && jsonMode && config.provider === 'openrouter') {
    // Some OpenRouter free models do not support response_format: json_object; retry with prompt-enforced JSON
    response = await send(false)
  }

  if (!response.ok) {
    const errText = await response.text().catch(() => '')
    throw new ApiError(
      'AI_PROVIDER_ERROR',
      `AI provider (${config.provider}) returned HTTP ${response.status}${errText ? `: ${errText.slice(0, 180)}` : ''}`,
      response.status,
    )
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>
  }
  const content = payload.choices?.[0]?.message?.content
  if (!content) {
    throw new ApiError(
      'AI_EMPTY_RESPONSE',
      `AI provider (${config.provider}) returned an empty response.`,
    )
  }
  return content
}

async function callGemini(
  config: ResolvedAiConfig,
  system: string,
  user: string,
  jsonMode: boolean,
): Promise<string> {
  const url = `${config.baseUrl}/models/${encodeURIComponent(config.model)}:generateContent?key=${encodeURIComponent(config.apiKey)}`

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: system }] },
      contents: [{ role: 'user', parts: [{ text: user }] }],
      generationConfig: {
        temperature: 0.2,
        ...(jsonMode ? { responseMimeType: 'application/json' } : {}),
      },
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })

  if (!response.ok) {
    const errText = await response.text().catch(() => '')
    throw new ApiError(
      'AI_PROVIDER_ERROR',
      `Gemini returned HTTP ${response.status}${errText ? `: ${errText.slice(0, 180)}` : ''}`,
      response.status,
    )
  }

  const payload = (await response.json()) as {
    candidates?: Array<{
      content?: { parts?: Array<{ text?: string }> }
    }>
  }
  const text = payload.candidates?.[0]?.content?.parts
    ?.map((p) => p.text ?? '')
    .join('')
  if (!text) {
    throw new ApiError(
      'AI_EMPTY_RESPONSE',
      'Gemini returned an empty response.',
    )
  }
  return text
}

async function callAnthropic(
  config: ResolvedAiConfig,
  system: string,
  user: string,
): Promise<string> {
  const response = await fetch(`${config.baseUrl}/messages`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': config.apiKey,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: config.model,
      max_tokens: 2048,
      temperature: 0.2,
      system,
      messages: [{ role: 'user', content: user }],
    }),
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  })

  if (!response.ok) {
    const errText = await response.text().catch(() => '')
    throw new ApiError(
      'AI_PROVIDER_ERROR',
      `Anthropic returned HTTP ${response.status}${errText ? `: ${errText.slice(0, 180)}` : ''}`,
      response.status,
    )
  }

  const payload = (await response.json()) as {
    content?: Array<{ type?: string; text?: string }>
  }
  const text = payload.content
    ?.filter((b) => b.type === 'text')
    .map((b) => b.text ?? '')
    .join('')
  if (!text) {
    throw new ApiError(
      'AI_EMPTY_RESPONSE',
      'Anthropic returned an empty response.',
    )
  }
  return text
}

async function callRawText(
  config: ResolvedAiConfig,
  system: string,
  user: string,
  jsonMode: boolean,
): Promise<string> {
  try {
    switch (config.provider) {
      case 'gemini':
        return await callGemini(config, system, user, jsonMode)
      case 'anthropic':
        return await callAnthropic(config, system, user)
      default:
        return await callOpenAiCompatible(config, system, user, jsonMode)
    }
  } catch (err) {
    if (err instanceof ApiError) throw err
    if (err instanceof Error && err.name === 'TimeoutError') {
      throw new ApiError(
        'AI_TIMEOUT',
        `AI provider (${config.provider}) timed out after 35s.`,
        504,
      )
    }
    throw new ApiError(
      'AI_NETWORK_ERROR',
      `Could not connect to AI provider (${config.provider}): ${err instanceof Error ? err.message : 'Unknown network error'}`,
    )
  }
}

/**
 * Requests structured JSON from any configured AI provider, validates it with
 * Zod, and retries at most once with a repair prompt if the output is malformed.
 */
export async function generateStructuredJson<TOutput>({
  config,
  system,
  user,
  schema,
}: {
  config: ResolvedAiConfig
  system: string
  user: string
  schema: z.ZodType<TOutput>
}): Promise<TOutput> {
  const firstRaw = await callRawText(config, system, user, true)

  const attemptParse = (raw: string) => {
    try {
      const parsedJson: unknown = JSON.parse(extractJsonText(raw))
      return schema.safeParse(parsedJson)
    } catch (err) {
      return {
        success: false as const,
        parseError: err instanceof Error ? err.message : 'Invalid JSON syntax',
      }
    }
  }

  const firstAttempt = attemptParse(firstRaw)
  if (firstAttempt.success) {
    return firstAttempt.data
  }

  const errorDetails =
    'parseError' in firstAttempt
      ? firstAttempt.parseError
      : firstAttempt.error.issues
          .slice(0, 6)
          .map((i) => `${i.path.join('.') || 'root'}: ${i.message}`)
          .join('; ')

  // Bounded single repair retry (MVP spec section 10)
  const repairUser = [
    'Your previous response did not match the required JSON schema.',
    `Validation errors: ${errorDetails}`,
    `Previous output:\n${firstRaw.slice(0, 2000)}`,
    'Return ONLY a single valid JSON object fixing these issues.',
  ].join('\n\n')

  const secondRaw = await callRawText(config, system, repairUser, true)
  const secondAttempt = attemptParse(secondRaw)
  if (secondAttempt.success) {
    return secondAttempt.data
  }

  throw new ApiError(
    'AI_MALFORMED_OUTPUT',
    'The AI model returned data that could not be validated. Try again or switch models in Settings.',
    502,
  )
}

export async function testAiProviderConnection(
  config: ResolvedAiConfig,
): Promise<{ ok: boolean; provider: AiProviderId; model: string; reply: string }> {
  const reply = await callRawText(
    config,
    'You are a connectivity test. Reply with exactly: OK',
    'Ping',
    false,
  )
  return {
    ok: true,
    provider: config.provider,
    model: config.model,
    reply: reply.trim().slice(0, 40),
  }
}
