import type { z } from 'zod'
import { ApiError, ApiErrorEnvelopeSchema } from './schemas'

function getApiBaseUrl(): string | null {
  const base = import.meta.env.VITE_API_BASE_URL
  if (typeof base === 'string' && base.trim().length > 0) {
    return base.trim().replace(/\/+$/, '')
  }
  return null
}

export function isUsingRemoteApi(): boolean {
  return getApiBaseUrl() !== null
}

interface RequestOptions<TOutput> {
  method: 'GET' | 'POST' | 'DELETE'
  path: string
  body?: unknown
  schema: z.ZodType<TOutput>
  mock: () => Promise<unknown>
}

export async function apiRequest<TOutput>({
  method,
  path,
  body,
  schema,
  mock,
}: RequestOptions<TOutput>): Promise<TOutput> {
  const baseUrl = getApiBaseUrl()

  let rawData: unknown
  if (baseUrl) {
    let response: Response
    try {
      response = await fetch(`${baseUrl}${path}`, {
        method,
        headers:
          body !== undefined
            ? {
                'Content-Type': 'application/json',
                Accept: 'application/json',
              }
            : { Accept: 'application/json' },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      })
    } catch {
      throw new ApiError(
        'NETWORK_ERROR',
        'Could not reach the API server. Check your connection and try again.',
      )
    }

    let parsedJson: unknown = null
    try {
      parsedJson = await response.json()
    } catch {
      parsedJson = null
    }

    if (!response.ok) {
      const envelope = ApiErrorEnvelopeSchema.safeParse(parsedJson)
      if (envelope.success) {
        throw new ApiError(
          envelope.data.error.code,
          envelope.data.error.message,
          response.status,
        )
      }
      throw new ApiError(
        `HTTP_${response.status}`,
        `Request failed with status ${response.status}.`,
        response.status,
      )
    }

    rawData = parsedJson
  } else {
    rawData = await mock()
  }

  const validated = schema.safeParse(rawData)
  if (!validated.success) {
    throw new ApiError(
      'INVALID_RESPONSE',
      'The response did not match the expected data format.',
    )
  }

  return validated.data
}

export function decodeServerFnError(error: unknown): ApiError {
  if (error instanceof ApiError) return error
  if (error instanceof Error) {
    try {
      const parsed: unknown = JSON.parse(error.message)
      const env = ApiErrorEnvelopeSchema.safeParse(parsed)
      if (env.success) {
        return new ApiError(env.data.error.code, env.data.error.message)
      }
    } catch {
      // Fall through to generic Error message
    }
    return new ApiError('SERVER_ERROR', error.message)
  }
  return new ApiError('UNKNOWN_ERROR', 'An unexpected error occurred.')
}

export function extractApiError(error: unknown): {
  code: string
  message: string
} {
  const decoded = decodeServerFnError(error)
  return { code: decoded.code, message: decoded.message }
}
