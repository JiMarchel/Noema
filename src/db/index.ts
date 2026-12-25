import { drizzle } from 'drizzle-orm/node-postgres'
import type { NodePgDatabase } from 'drizzle-orm/node-postgres'
import { Pool } from 'pg'
import * as schema from './schema'

type NoemaDatabase = NodePgDatabase<typeof schema>

const globalForDb = globalThis as unknown as {
  __noemaPool?: Pool
  __noemaDb?: NoemaDatabase
  __noemaDbUrl?: string
}

function getDatabaseUrl(): string | null {
  const url = process.env.DATABASE_URL?.trim()
  return url && url.length > 0 ? url : null
}

function shouldUseSsl(connectionString: string): boolean {
  try {
    const host = new URL(connectionString).hostname.toLowerCase()
    return host !== 'localhost' && host !== '127.0.0.1' && host !== '::1'
  } catch {
    return false
  }
}

export function isDatabaseConfigured(): boolean {
  return getDatabaseUrl() !== null
}

export function getDb(): NoemaDatabase {
  const connectionString = getDatabaseUrl()
  if (!connectionString) {
    throw new Error(
      'DATABASE_URL is not configured. Add your PostgreSQL / Supabase connection string to .env.local.',
    )
  }

  if (globalForDb.__noemaDb && globalForDb.__noemaDbUrl === connectionString) {
    return globalForDb.__noemaDb
  }

  const pool = new Pool({
    connectionString,
    max: 10,
    idleTimeoutMillis: 20_000,
    connectionTimeoutMillis: 8_000,
    ssl: shouldUseSsl(connectionString)
      ? { rejectUnauthorized: false }
      : undefined,
  })

  const db = drizzle(pool, { schema })
  globalForDb.__noemaPool = pool
  globalForDb.__noemaDb = db
  globalForDb.__noemaDbUrl = connectionString
  return db
}

export async function testDatabaseConnection(): Promise<{
  connected: boolean
  host: string | null
  error?: string
}> {
  const connectionString = getDatabaseUrl()
  if (!connectionString) {
    return {
      connected: false,
      host: null,
      error: 'DATABASE_URL is not set in .env.local.',
    }
  }

  let host: string | null = null
  try {
    host = new URL(connectionString).hostname
  } catch {
    host = null
  }

  try {
    getDb()
    const pool = globalForDb.__noemaPool
    if (!pool) {
      return { connected: false, host, error: 'Database pool not initialized.' }
    }
    await pool.query('select 1')
    return { connected: true, host }
  } catch (err) {
    return {
      connected: false,
      host,
      error: err instanceof Error ? err.message : 'Database connection failed.',
    }
  }
}
