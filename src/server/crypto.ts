import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'

const ALGO = 'aes-256-gcm'
const VERSION_PREFIX = 'v1'

function getEncryptionKey(): Buffer | null {
  const raw = process.env.AI_KEY_ENCRYPTION_SECRET?.trim()
  if (!raw || raw.length < 16) return null
  // Derive a fixed 32-byte key via SHA-256 so any strong passphrase or hex secret works cleanly.
  return createHash('sha256').update(raw, 'utf8').digest()
}

export function isCloudKeyEncryptionConfigured(): boolean {
  return getEncryptionKey() !== null
}

export function encryptApiKey(plaintext: string): string {
  const key = getEncryptionKey()
  if (!key) {
    throw new Error(
      'AI_KEY_ENCRYPTION_SECRET is not configured on the server (minimum 16 characters).',
    )
  }

  const iv = randomBytes(12)
  const cipher = createCipheriv(ALGO, key, iv)
  const encrypted = Buffer.concat([
    cipher.update(plaintext, 'utf8'),
    cipher.final(),
  ])
  const tag = cipher.getAuthTag()

  return [
    VERSION_PREFIX,
    iv.toString('base64url'),
    tag.toString('base64url'),
    encrypted.toString('base64url'),
  ].join(':')
}

export function decryptApiKey(payload: string): string {
  const key = getEncryptionKey()
  if (!key) {
    throw new Error(
      'AI_KEY_ENCRYPTION_SECRET is not configured on the server.',
    )
  }

  const parts = payload.split(':')
  if (parts.length !== 4 || parts[0] !== VERSION_PREFIX) {
    throw new Error('Invalid encrypted API key format.')
  }

  const iv = Buffer.from(parts[1], 'base64url')
  const tag = Buffer.from(parts[2], 'base64url')
  const ciphertext = Buffer.from(parts[3], 'base64url')

  const decipher = createDecipheriv(ALGO, key, iv)
  decipher.setAuthTag(tag)
  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ])
  return decrypted.toString('utf8')
}

export function makeKeyHint(apiKey: string): string {
  const trimmed = apiKey.trim()
  if (!trimmed) return ''
  if (trimmed.length <= 4) return '••••'
  return `••••${trimmed.slice(-4)}`
}
