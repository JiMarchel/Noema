const PKCE_VERIFIER_STORAGE_KEY = 'noema:openrouter-pkce-verifier'

function toBase64Url(bytes: Uint8Array): string {
  let binary = ''
  for (const b of bytes) {
    binary += String.fromCharCode(b)
  }
  return btoa(binary)
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '')
}

async function createPkcePair(): Promise<{
  verifier: string
  challenge: string
}> {
  if (
    typeof window === 'undefined' ||
    typeof window.crypto === 'undefined' ||
    typeof window.crypto.subtle === 'undefined'
  ) {
    throw new Error(
      'OpenRouter OAuth PKCE requires HTTPS or localhost (Web Crypto API unavailable).',
    )
  }

  const randomBytes = new Uint8Array(32)
  window.crypto.getRandomValues(randomBytes)
  const verifier = toBase64Url(randomBytes)

  const digestBuffer = await window.crypto.subtle.digest(
    'SHA-256',
    new TextEncoder().encode(verifier),
  )
  const challenge = toBase64Url(new Uint8Array(digestBuffer))

  return { verifier, challenge }
}

/**
 * Starts the official OpenRouter OAuth PKCE flow and redirects the browser to
 * openrouter.ai/auth, returning to `/settings?code=...`.
 */
export async function startOpenRouterOAuth(): Promise<void> {
  const { verifier, challenge } = await createPkcePair()
  window.sessionStorage.setItem(PKCE_VERIFIER_STORAGE_KEY, verifier)

  const callbackUrl = `${window.location.origin}/settings`
  const params = new URLSearchParams({
    callback_url: callbackUrl,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  })

  window.location.assign(`https://openrouter.ai/auth?${params.toString()}`)
}

export function consumeStoredPkceVerifier(): string | null {
  if (typeof window === 'undefined') return null
  try {
    const verifier = window.sessionStorage.getItem(PKCE_VERIFIER_STORAGE_KEY)
    if (verifier) {
      window.sessionStorage.removeItem(PKCE_VERIFIER_STORAGE_KEY)
      return verifier
    }
  } catch {
    // Ignore storage issues
  }
  return null
}

export const OPENROUTER_SUGGESTED_MODELS = [
  { id: 'openrouter/free', label: 'Auto Free Router' },
  { id: 'google/gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
  { id: 'anthropic/claude-haiku-4.5', label: 'Claude Haiku 4.5' },
  { id: 'deepseek/deepseek-chat-v3-0324', label: 'DeepSeek V3' },
] as const
