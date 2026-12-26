import { createServerClient } from '@supabase/ssr'
import {
  getCookies,
  setCookie,
  setResponseHeader,
} from '@tanstack/react-start/server'

export interface VerifiedAuthUser {
  id: string
  email: string | null
}

function getSupabaseEnv(): { url: string; publishableKey: string } | null {
  const url = (
    process.env.VITE_SUPABASE_URL ??
    process.env.SUPABASE_URL ??
    ''
  ).trim()
  const publishableKey = (
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ??
    process.env.SUPABASE_PUBLISHABLE_KEY ??
    ''
  ).trim()

  if (!url || !publishableKey) return null
  return { url, publishableKey }
}

export function isSupabaseAuthConfigured(): boolean {
  return getSupabaseEnv() !== null
}

/**
 * Creates a fresh per-request Supabase SSR client (never cached at module scope
 * so sessions cannot leak across requests on Fluid Compute / serverless).
 */
export function createSupabaseServerClient() {
  const env = getSupabaseEnv()
  if (!env) return null

  return createServerClient(env.url, env.publishableKey, {
    cookies: {
      getAll() {
        return Object.entries(getCookies()).map(([name, value]) => ({
          name,
          value,
        }))
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value, options } of cookiesToSet) {
          setCookie(name, value, options)
        }
        for (const [key, value] of Object.entries(headers)) {
          setResponseHeader(key, value)
        }
      },
    },
  })
}

/**
 * Cryptographically verifies the session JWT via `getClaims()` (never trusting
 * unverified `getSession()` cookies) and returns the authenticated user's id
 * and email, or null for guests.
 */
export async function getVerifiedAuthUser(): Promise<VerifiedAuthUser | null> {
  const supabase = createSupabaseServerClient()
  if (!supabase) return null

  try {
    const { data, error } = await supabase.auth.getClaims()
    if (error || !data?.claims.sub) {
      return null
    }
    const email =
      typeof data.claims.email === 'string' ? data.claims.email : null
    return {
      id: data.claims.sub,
      email,
    }
  } catch {
    return null
  }
}
