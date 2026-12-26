import { createServerFn } from '@tanstack/react-start'
import { z } from 'zod'
import { ApiError } from '#/lib/api/schemas'
import {
  createSupabaseServerClient,
  getVerifiedAuthUser,
  isSupabaseAuthConfigured,
} from '#/server/supabase'
import type { VerifiedAuthUser } from '#/server/supabase'

const AuthCredentialsSchema = z.object({
  email: z.string().trim().email('Please enter a valid email address.'),
  password: z
    .string()
    .min(6, 'Password must be at least 6 characters long.')
    .max(128),
})

function encodeAuthError(code: string, message: string): never {
  throw new Error(JSON.stringify({ error: { code, message } }))
}

export const getAuthUserFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<{
    configured: boolean
    user: VerifiedAuthUser | null
  }> => {
    const configured = isSupabaseAuthConfigured()
    if (!configured) {
      return { configured: false, user: null }
    }
    const user = await getVerifiedAuthUser()
    return { configured: true, user }
  },
)

export const signInWithPasswordFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => AuthCredentialsSchema.parse(input))
  .handler(async ({ data }): Promise<{ user: VerifiedAuthUser }> => {
    const supabase = createSupabaseServerClient()
    if (!supabase) {
      encodeAuthError(
        'AUTH_NOT_CONFIGURED',
        'Supabase Auth is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.',
      )
    }

    const { data: authData, error } = await supabase.auth.signInWithPassword({
      email: data.email,
      password: data.password,
    })

    if (error) {
      encodeAuthError(
        'INVALID_CREDENTIALS',
        error.message || 'Invalid email or password.',
      )
    }

    return {
      user: {
        id: authData.user.id,
        email: authData.user.email ?? data.email,
      },
    }
  })

export const signUpWithPasswordFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => AuthCredentialsSchema.parse(input))
  .handler(
    async ({
      data,
    }): Promise<{
      user: VerifiedAuthUser | null
      needsEmailConfirmation: boolean
    }> => {
      const supabase = createSupabaseServerClient()
      if (!supabase) {
        encodeAuthError(
          'AUTH_NOT_CONFIGURED',
          'Supabase Auth is not configured. Set VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY.',
        )
      }

      const { data: authData, error } = await supabase.auth.signUp({
        email: data.email,
        password: data.password,
      })

      if (error) {
        encodeAuthError(
          'SIGNUP_FAILED',
          error.message || 'Could not create account.',
        )
      }

      const hasSession = Boolean(authData.session)
      if (!authData.user) {
        throw new ApiError('SIGNUP_FAILED', 'Could not create account.')
      }

      return {
        user: hasSession
          ? {
              id: authData.user.id,
              email: authData.user.email ?? data.email,
            }
          : null,
        needsEmailConfirmation: !hasSession,
      }
    },
  )

export const signOutFn = createServerFn({ method: 'POST' }).handler(
  async (): Promise<{ signedOut: boolean }> => {
    const supabase = createSupabaseServerClient()
    if (!supabase) {
      return { signedOut: true }
    }
    await supabase.auth.signOut({ scope: 'local' })
    return { signedOut: true }
  },
)
