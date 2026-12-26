import { createServerFn } from '@tanstack/react-start'
import { and, asc, desc, eq, lte } from 'drizzle-orm'
import { z } from 'zod'
import {
  DEFAULT_USER_ID,
  grammarAnalyses,
  grammarTreeAnalyses,
  journalEntries,
  learningItems,
  reviewStates,
  userAiSettings,
  userErrors,
} from '#/db/schema'
import { getDb, isDatabaseConfigured, testDatabaseConnection } from '#/db'
import {
  AiClientConfigSchema,
  AiProviderIdSchema,
  getProviderPreset,
} from '#/lib/ai-config'
import type { AiClientConfig, AiProviderId } from '#/lib/ai-config'
import {
  ApiError,
  CefrEstimateSchema,
  CorrectGrammarRequestSchema,
  CorrectionCategorySchema,
  CorrectionItemSchema,
  CreateLearningItemInputSchema,
  GeneratePracticeRequestSchema,
  GrammarAnalysisResponseSchema,
  GrammarAnalyzeRequestSchema,
  GrammarPracticeExerciseSchema,
  GrammarTreeRequestSchema,
  GrammarTreeResponseSchema,
  LearningItemTypeSchema,
  ReviewFormatSchema,
  ReviewRatingSchema,
  SentenceMiningAnalyzeRequestSchema,
  SentenceMiningAnalyzeResponseSchema,
} from '#/lib/api/schemas'
import type {
  DeleteResponse,
  DueReviewsResponse,
  GradeReviewResponse,
  GrammarAnalysisResponse,
  GrammarPracticeExercise,
  GrammarTreeResponse,
  JournalEntry,
  JournalListResponse,
  LearningItem,
  LearningItemListResponse,
  ProgressErrorsResponse,
  SentenceMiningAnalyzeResponse,
} from '#/lib/api/schemas'
import {
  PROMPT_VERSION,
  buildGeneratePracticePrompt,
  buildGrammarAnalyzePrompt,
  buildGrammarTreePrompt,
  buildJournalCorrectPrompt,
  buildSentenceMiningPrompt,
} from '#/server/ai/prompts'
import {
  AiPracticeOutputSchema,
  materializePracticeExercise,
} from '#/server/ai/practice-builder'
import {
  generateStructuredJson,
  resolveAiConfig,
  testAiProviderConnection,
} from '#/server/ai/provider'
import type { ResolvedAiConfig } from '#/server/ai/provider'
import {
  decryptApiKey,
  encryptApiKey,
  isCloudKeyEncryptionConfigured,
  makeKeyHint,
} from '#/server/crypto'
import {
  createInitialFsrsCard,
  gradeFsrsCard,
  toApiFsrsState,
} from '#/server/fsrs'
import {
  getVerifiedAuthUser,
  isSupabaseAuthConfigured,
} from '#/server/supabase'

const AiConfigOptionalSchema = AiClientConfigSchema.partial().optional()

const AiJournalOutputSchema = z.object({
  original_text: z.string(),
  corrected_text: z.string(),
  is_correct: z.boolean(),
  hint: z.string(),
  summary: z.string(),
  corrections: z.array(CorrectionItemSchema),
})

function encodeServerError(err: unknown): never {
  if (err instanceof ApiError) {
    throw new Error(
      JSON.stringify({
        error: { code: err.code, message: err.message },
      }),
    )
  }
  const msg =
    err instanceof Error ? err.message : 'An unexpected server error occurred.'
  throw new Error(
    JSON.stringify({
      error: { code: 'SERVER_ERROR', message: msg },
    }),
  )
}

let cachedDbOk: { ok: boolean; checkedAt: number } | null = null

async function isDbReachable(): Promise<boolean> {
  if (!isDatabaseConfigured()) return false
  const now = Date.now()
  if (cachedDbOk && now - cachedDbOk.checkedAt < 15_000) {
    return cachedDbOk.ok
  }
  const status = await testDatabaseConnection()
  cachedDbOk = { ok: status.connected, checkedAt: now }
  return status.connected
}

/**
 * Returns the verified user_id to scope Postgres queries, or null if Postgres
 * is unreachable OR if Supabase Auth is enabled and the visitor is a guest.
 */
async function resolveDbUserId(): Promise<string | null> {
  if (!(await isDbReachable())) return null
  if (isSupabaseAuthConfigured()) {
    const user = await getVerifiedAuthUser()
    return user ? user.id : null
  }
  return DEFAULT_USER_ID
}

/**
 * Resolves AI config in priority order:
 * 1. Explicit BYOK config sent from browser (localStorage mode)
 * 2. Encrypted cloud config stored in `user_ai_settings` for the signed-in user
 * 3. Optional server environment variables
 */
async function resolveEffectiveAiConfig(
  clientConfig?: Partial<AiClientConfig>,
): Promise<ResolvedAiConfig | null> {
  // 1. Browser BYOK config (only if client explicitly passed a key or custom URL)
  if (
    clientConfig?.provider &&
    ((clientConfig.apiKey ?? '').trim().length > 0 ||
      (clientConfig.provider === 'custom' &&
        (clientConfig.baseUrl ?? '').trim().length > 0))
  ) {
    const direct = resolveAiConfig(clientConfig)
    if (direct) return direct
  }

  // 2. Encrypted cloud AI settings in Postgres for the authenticated user
  const dbUserId = await resolveDbUserId()
  if (dbUserId) {
    const db = getDb()
    const rows = await db
      .select()
      .from(userAiSettings)
      .where(eq(userAiSettings.userId, dbUserId))
      .limit(1)
    const saved = rows.at(0)
    if (saved) {
      const parsedProvider = AiProviderIdSchema.safeParse(saved.provider)
      if (parsedProvider.success) {
        let decryptedKey = ''
        if (saved.encryptedApiKey) {
          try {
            decryptedKey = decryptApiKey(saved.encryptedApiKey)
          } catch {
            throw new ApiError(
              'AI_KEY_DECRYPT_FAILED',
              'Could not decrypt your saved cloud API key. Re-save your key in Settings.',
              500,
            )
          }
        }
        const preset = getProviderPreset(parsedProvider.data)
        const baseUrl =
          (clientConfig?.baseUrl?.trim() || saved.baseUrl || preset.defaultBaseUrl).replace(/\/+$/, '')
        const model =
          clientConfig?.model?.trim() || saved.model || preset.defaultModel

        if (
          decryptedKey.length > 0 ||
          (parsedProvider.data === 'custom' && baseUrl.length > 0)
        ) {
          return {
            provider: parsedProvider.data,
            apiKey: decryptedKey,
            model,
            baseUrl,
            source: 'client',
          }
        }
      }
    }
  }

  // 3. Optional server env fallback
  return resolveAiConfig(undefined)
}

/* -------------------------------------------------------------------------- */
/* Encrypted Cloud AI Settings (user_ai_settings)                             */
/* -------------------------------------------------------------------------- */

export interface CloudAiSettingsSummary {
  provider: AiProviderId
  model: string
  baseUrl: string
  hasSavedKey: boolean
  keyHint: string | null
  updatedAt: string
}

export const getCloudAiSettingsFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<{
    encryptionReady: boolean
    canUseCloud: boolean
    settings: CloudAiSettingsSummary | null
  }> => {
    try {
      const encryptionReady = isCloudKeyEncryptionConfigured()
      const dbUserId = await resolveDbUserId()
      if (!dbUserId) {
        return { encryptionReady, canUseCloud: false, settings: null }
      }

      const db = getDb()
      const rows = await db
        .select()
        .from(userAiSettings)
        .where(eq(userAiSettings.userId, dbUserId))
        .limit(1)
      const saved = rows.at(0)
      if (!saved) {
        return { encryptionReady, canUseCloud: true, settings: null }
      }

      const provider = AiProviderIdSchema.catch('openrouter').parse(
        saved.provider,
      )
      return {
        encryptionReady,
        canUseCloud: true,
        settings: {
          provider,
          model: saved.model,
          baseUrl: saved.baseUrl,
          hasSavedKey: Boolean(saved.encryptedApiKey),
          keyHint: saved.keyHint,
          updatedAt: saved.updatedAt.toISOString(),
        },
      }
    } catch (err) {
      encodeServerError(err)
    }
  },
)

const SaveCloudAiSettingsInputSchema = z.object({
  provider: AiProviderIdSchema,
  model: z.string().trim().min(1),
  baseUrl: z.string().trim().min(1),
  apiKey: z.string().optional(),
})

export const saveCloudAiSettingsFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => SaveCloudAiSettingsInputSchema.parse(input))
  .handler(async ({ data }): Promise<CloudAiSettingsSummary> => {
    try {
      const dbUserId = await resolveDbUserId()
      if (!dbUserId) {
        throw new ApiError(
          'AUTH_REQUIRED',
          'Sign in to save encrypted AI settings to your account.',
          401,
        )
      }

      const incomingKey = (data.apiKey ?? '').trim()
      if (incomingKey && !isCloudKeyEncryptionConfigured()) {
        throw new ApiError(
          'ENCRYPTION_NOT_CONFIGURED',
          'Server AI_KEY_ENCRYPTION_SECRET is not set. Store your key in Browser Only mode or set AI_KEY_ENCRYPTION_SECRET on the server.',
          500,
        )
      }

      const db = getDb()
      const existingRows = await db
        .select()
        .from(userAiSettings)
        .where(eq(userAiSettings.userId, dbUserId))
        .limit(1)
      const existing = existingRows.at(0)

      const encryptedApiKey = incomingKey
        ? encryptApiKey(incomingKey)
        : existing && existing.provider === data.provider
          ? existing.encryptedApiKey
          : null

      const keyHint = incomingKey
        ? makeKeyHint(incomingKey)
        : existing && existing.provider === data.provider
          ? existing.keyHint
          : null

      const now = new Date()

      if (existing) {
        await db
          .update(userAiSettings)
          .set({
            provider: data.provider,
            model: data.model,
            baseUrl: data.baseUrl.replace(/\/+$/, ''),
            encryptedApiKey,
            keyHint,
            updatedAt: now,
          })
          .where(eq(userAiSettings.id, existing.id))
      } else {
        await db.insert(userAiSettings).values({
          userId: dbUserId,
          provider: data.provider,
          model: data.model,
          baseUrl: data.baseUrl.replace(/\/+$/, ''),
          encryptedApiKey,
          keyHint,
          updatedAt: now,
        })
      }

      return {
        provider: data.provider,
        model: data.model,
        baseUrl: data.baseUrl.replace(/\/+$/, ''),
        hasSavedKey: Boolean(encryptedApiKey),
        keyHint,
        updatedAt: now.toISOString(),
      }
    } catch (err) {
      encodeServerError(err)
    }
  })

export const deleteCloudAiSettingsFn = createServerFn({
  method: 'POST',
}).handler(async (): Promise<{ deleted: boolean }> => {
  try {
    const dbUserId = await resolveDbUserId()
    if (!dbUserId) {
      return { deleted: false }
    }
    const db = getDb()
    await db
      .delete(userAiSettings)
      .where(eq(userAiSettings.userId, dbUserId))
    return { deleted: true }
  } catch (err) {
    encodeServerError(err)
  }
})

/* -------------------------------------------------------------------------- */
/* System Status & AI Connection Test                                         */
/* -------------------------------------------------------------------------- */

export const getBackendStatusFn = createServerFn({ method: 'GET' }).handler(
  async () => {
    const dbStatus = await testDatabaseConnection()
    cachedDbOk = { ok: dbStatus.connected, checkedAt: Date.now() }
    const envAi = resolveAiConfig(undefined)
    const authConfigured = isSupabaseAuthConfigured()
    const authUser = authConfigured ? await getVerifiedAuthUser() : null
    return {
      dbConnected: dbStatus.connected,
      dbHost: dbStatus.host,
      dbError: dbStatus.error ?? null,
      authConfigured,
      signedIn: authUser !== null,
      userEmail: authUser?.email ?? null,
      envAiConfigured: envAi !== null,
      envAiProvider: envAi?.provider ?? null,
      envAiModel: envAi?.model ?? null,
    }
  },
)

const TestAiInputSchema = z.object({
  aiConfig: AiConfigOptionalSchema,
})

export const testAiConnectionFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => TestAiInputSchema.parse(input))
  .handler(async ({ data }) => {
    try {
      const resolved = await resolveEffectiveAiConfig(data.aiConfig)
      if (!resolved) {
        throw new ApiError(
          'AI_NOT_CONFIGURED',
          'Enter an API key (or save one to your account) before testing.',
          400,
        )
      }
      return await testAiProviderConnection(resolved)
    } catch (err) {
      encodeServerError(err)
    }
  })

const OpenRouterExchangeInputSchema = z.object({
  code: z.string().min(1),
  codeVerifier: z.string().min(1),
})

const OpenRouterExchangeResponseSchema = z.object({
  key: z.string().min(1),
})

export const exchangeOpenRouterCodeFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => OpenRouterExchangeInputSchema.parse(input))
  .handler(async ({ data }) => {
    try {
      const response = await fetch('https://openrouter.ai/api/v1/auth/keys', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: data.code,
          code_verifier: data.codeVerifier,
          code_challenge_method: 'S256',
        }),
        signal: AbortSignal.timeout(20_000),
      })

      if (!response.ok) {
        const errText = await response.text().catch(() => '')
        throw new ApiError(
          'OPENROUTER_AUTH_FAILED',
          `OpenRouter key exchange failed (HTTP ${response.status})${errText ? `: ${errText.slice(0, 160)}` : ''}`,
          response.status,
        )
      }

      const raw: unknown = await response.json()
      const parsed = OpenRouterExchangeResponseSchema.safeParse(raw)
      if (!parsed.success) {
        throw new ApiError(
          'OPENROUTER_INVALID_RESPONSE',
          'OpenRouter did not return a valid API key.',
          502,
        )
      }

      return { key: parsed.data.key }
    } catch (err) {
      encodeServerError(err)
    }
  })

export interface OpenRouterCatalogModel {
  id: string
  name: string
  isFree: boolean
  contextLength: number | null
}

let cachedOpenRouterModels: {
  models: OpenRouterCatalogModel[]
  fetchedAt: number
} | null = null

export const getOpenRouterModelsFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<{ models: OpenRouterCatalogModel[] }> => {
    try {
      const now = Date.now()
      if (
        cachedOpenRouterModels &&
        now - cachedOpenRouterModels.fetchedAt < 10 * 60 * 1000
      ) {
        return { models: cachedOpenRouterModels.models }
      }

      const response = await fetch('https://openrouter.ai/api/v1/models', {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(15_000),
      })

      if (!response.ok) {
        throw new ApiError(
          'OPENROUTER_MODELS_FAILED',
          `Could not fetch live OpenRouter models (HTTP ${response.status}).`,
          response.status,
        )
      }

      const payload = (await response.json()) as {
        data?: Array<{
          id?: string
          name?: string
          context_length?: number
          pricing?: { prompt?: string; completion?: string }
        }>
      }

      const mapped: OpenRouterCatalogModel[] = (payload.data ?? [])
        .filter((m): m is { id: string; name?: string; context_length?: number; pricing?: { prompt?: string; completion?: string } } => typeof m.id === 'string' && m.id.length > 0)
        .map((m) => {
          const promptZero = m.pricing?.prompt === '0'
          const completionZero = m.pricing?.completion === '0'
          const isFree =
            m.id === 'openrouter/free' ||
            m.id.endsWith(':free') ||
            (promptZero && completionZero)
          return {
            id: m.id,
            name: m.name || m.id,
            isFree,
            contextLength:
              typeof m.context_length === 'number' ? m.context_length : null,
          }
        })

      // Ensure openrouter/free auto router appears first if not already present
      if (!mapped.some((m) => m.id === 'openrouter/free')) {
        mapped.unshift({
          id: 'openrouter/free',
          name: 'OpenRouter Free Models Router (Auto)',
          isFree: true,
          contextLength: null,
        })
      }

      mapped.sort((a, b) => {
        if (a.id === 'openrouter/free') return -1
        if (b.id === 'openrouter/free') return 1
        if (a.isFree !== b.isFree) return a.isFree ? -1 : 1
        return a.name.localeCompare(b.name)
      })

      cachedOpenRouterModels = { models: mapped, fetchedAt: now }
      return { models: mapped }
    } catch (err) {
      encodeServerError(err)
    }
  },
)

/* -------------------------------------------------------------------------- */
/* AI-Generated Grammar Practice Exercise                                     */
/* -------------------------------------------------------------------------- */

const GeneratePracticeServerInputSchema = GeneratePracticeRequestSchema.extend({
  aiConfig: AiConfigOptionalSchema,
})

export const generateGrammarPracticeFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => GeneratePracticeServerInputSchema.parse(input))
  .handler(async ({ data }): Promise<GrammarPracticeExercise> => {
    try {
      const aiConfig = await resolveEffectiveAiConfig(data.aiConfig)
      if (!aiConfig) {
        throw new ApiError(
          'AI_NOT_CONFIGURED',
          data.language === 'id'
            ? 'Hubungkan AI provider di halaman Settings terlebih dahulu untuk membuat kalimat latihan baru.'
            : 'Connect an AI provider in Settings first to generate new practice sentences.',
          400,
        )
      }

      const prompt = buildGeneratePracticePrompt({
        language: data.language,
        cefr: data.cefr,
        topic: data.topic,
        customSentence: data.custom_sentence || undefined,
      })

      const aiOut = await generateStructuredJson({
        config: aiConfig,
        system: prompt.system,
        user: prompt.user,
        schema: AiPracticeOutputSchema,
      })

      const exercise = materializePracticeExercise(aiOut, data.language)
      return GrammarPracticeExerciseSchema.parse(exercise)
    } catch (err) {
      encodeServerError(err)
    }
  })

/* -------------------------------------------------------------------------- */
/* Grammar Tree                                                               */
/* -------------------------------------------------------------------------- */

const GrammarTreeServerInputSchema = GrammarTreeRequestSchema.extend({
  aiConfig: AiConfigOptionalSchema,
  forceRefresh: z.boolean().optional(),
})

export const grammarTreeFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => GrammarTreeServerInputSchema.parse(input))
  .handler(
    async ({
      data,
    }): Promise<{
      mode: 'live' | 'cached' | 'fallback'
      data: GrammarTreeResponse | null
    }> => {
      try {
        const normalizedSentence = data.sentence.trim().replace(/\s+/g, ' ')
        const dbUserId = await resolveDbUserId()

        // 1. Reuse saved tree from Postgres first (zero AI cost)
        if (!data.forceRefresh && dbUserId) {
          const db = getDb()
          const cachedRows = await db
            .select()
            .from(grammarTreeAnalyses)
            .where(
              and(
                eq(grammarTreeAnalyses.userId, dbUserId),
                eq(grammarTreeAnalyses.sentence, normalizedSentence),
                eq(grammarTreeAnalyses.treeType, data.tree_type),
                eq(grammarTreeAnalyses.language, data.language),
              ),
            )
            .orderBy(desc(grammarTreeAnalyses.createdAt))
            .limit(1)

          const hit = cachedRows.at(0)
          if (hit) {
            return { mode: 'cached', data: hit.treeJson }
          }
        }

        // 2. Only call AI when no cached result exists (or user requested regenerate)
        const aiConfig = await resolveEffectiveAiConfig(data.aiConfig)
        if (!aiConfig) {
          return { mode: 'fallback', data: null }
        }

        const prompt = buildGrammarTreePrompt(
          normalizedSentence,
          data.tree_type,
          data.language,
        )
        const tree = await generateStructuredJson({
          config: aiConfig,
          system: prompt.system,
          user: prompt.user,
          schema: GrammarTreeResponseSchema,
        })

        if (dbUserId) {
          const db = getDb()
          await db.insert(grammarTreeAnalyses).values({
            userId: dbUserId,
            sentence: normalizedSentence,
            treeType: tree.tree_type,
            language: data.language,
            treeJson: tree,
            confidence: tree.confidence,
            modelProvider: aiConfig.provider,
            modelName: aiConfig.model,
            promptVersion: PROMPT_VERSION,
          })
        }

        return { mode: 'live', data: tree }
      } catch (err) {
        encodeServerError(err)
      }
    },
  )

/* -------------------------------------------------------------------------- */
/* Grammar Analysis                                                           */
/* -------------------------------------------------------------------------- */

const GrammarAnalyzeServerInputSchema = GrammarAnalyzeRequestSchema.extend({
  aiConfig: AiConfigOptionalSchema,
  forceRefresh: z.boolean().optional(),
})

export const grammarAnalyzeFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => GrammarAnalyzeServerInputSchema.parse(input))
  .handler(
    async ({
      data,
    }): Promise<{
      mode: 'live' | 'cached' | 'fallback'
      data: GrammarAnalysisResponse | null
    }> => {
      try {
        const normalizedSentence = data.sentence.trim().replace(/\s+/g, ' ')
        const dbUserId = await resolveDbUserId()

        // 1. Reuse saved grammar analysis from Postgres first (zero AI cost)
        if (!data.forceRefresh && dbUserId) {
          const db = getDb()
          const cachedRows = await db
            .select()
            .from(grammarAnalyses)
            .where(
              and(
                eq(grammarAnalyses.userId, dbUserId),
                eq(grammarAnalyses.sentence, normalizedSentence),
                eq(grammarAnalyses.language, data.language),
              ),
            )
            .orderBy(desc(grammarAnalyses.createdAt))
            .limit(1)

          const hit = cachedRows.at(0)
          if (hit) {
            return { mode: 'cached', data: hit.analysisJson }
          }
        }

        const aiConfig = await resolveEffectiveAiConfig(data.aiConfig)
        if (!aiConfig) {
          return { mode: 'fallback', data: null }
        }

        const prompt = buildGrammarAnalyzePrompt(
          normalizedSentence,
          data.language,
        )
        const analysis = await generateStructuredJson({
          config: aiConfig,
          system: prompt.system,
          user: prompt.user,
          schema: GrammarAnalysisResponseSchema,
        })

        if (dbUserId) {
          const db = getDb()
          await db.insert(grammarAnalyses).values({
            userId: dbUserId,
            sentence: normalizedSentence,
            language: data.language,
            analysisJson: analysis,
            modelProvider: aiConfig.provider,
            modelName: aiConfig.model,
            promptVersion: PROMPT_VERSION,
          })
        }

        return { mode: 'live', data: analysis }
      } catch (err) {
        encodeServerError(err)
      }
    },
  )

/* -------------------------------------------------------------------------- */
/* Sentence Mining Analysis                                                   */
/* -------------------------------------------------------------------------- */

const SentenceMiningServerInputSchema =
  SentenceMiningAnalyzeRequestSchema.extend({
    aiConfig: AiConfigOptionalSchema,
  })

export const sentenceMiningAnalyzeFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => SentenceMiningServerInputSchema.parse(input))
  .handler(
    async ({
      data,
    }): Promise<{
      mode: 'live' | 'fallback'
      data: SentenceMiningAnalyzeResponse | null
    }> => {
      try {
        const aiConfig = await resolveEffectiveAiConfig(data.aiConfig)
        if (!aiConfig) {
          return { mode: 'fallback', data: null }
        }

        const prompt = buildSentenceMiningPrompt(
          data.sentence,
          data.context,
          data.language,
        )
        const result = await generateStructuredJson({
          config: aiConfig,
          system: prompt.system,
          user: prompt.user,
          schema: SentenceMiningAnalyzeResponseSchema,
        })

        return { mode: 'live', data: result }
      } catch (err) {
        encodeServerError(err)
      }
    },
  )

/* -------------------------------------------------------------------------- */
/* Journal Correction & History                                               */
/* -------------------------------------------------------------------------- */

const JournalCorrectServerInputSchema = CorrectGrammarRequestSchema.extend({
  aiConfig: AiConfigOptionalSchema,
  fallbackResult: AiJournalOutputSchema.optional(),
})

export const journalCorrectFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => JournalCorrectServerInputSchema.parse(input))
  .handler(
    async ({
      data,
    }): Promise<{ mode: 'live' | 'fallback'; entry: JournalEntry | null }> => {
      try {
        const aiConfig = await resolveEffectiveAiConfig(data.aiConfig)
        const dbUserId = await resolveDbUserId()

        if (!aiConfig && !dbUserId) {
          return { mode: 'fallback', entry: null }
        }

        let evaluated: z.infer<typeof AiJournalOutputSchema>
        if (aiConfig) {
          const prompt = buildJournalCorrectPrompt(data.text, data.language)
          evaluated = await generateStructuredJson({
            config: aiConfig,
            system: prompt.system,
            user: prompt.user,
            schema: AiJournalOutputSchema,
          })
        } else if (data.fallbackResult) {
          evaluated = data.fallbackResult
        } else {
          return { mode: 'fallback', entry: null }
        }

        const now = new Date()
        const nowIso = now.toISOString()

        if (!dbUserId) {
          return {
            mode: 'live',
            entry: {
              id: `live-${Date.now().toString(36)}`,
              original_text: evaluated.original_text,
              corrected_text: evaluated.corrected_text,
              is_correct: evaluated.is_correct,
              hint: evaluated.hint,
              summary: evaluated.summary,
              corrections: evaluated.corrections,
              language: data.language,
              created_at: nowIso,
            },
          }
        }

        const db = getDb()
        const [inserted] = await db
          .insert(journalEntries)
          .values({
            userId: dbUserId,
            originalText: evaluated.original_text,
            correctedText: evaluated.corrected_text,
            isCorrect: evaluated.is_correct,
            hint: evaluated.hint,
            summary: evaluated.summary,
            corrections: evaluated.corrections,
            language: data.language,
            modelProvider: aiConfig?.provider ?? 'mock',
            modelName: aiConfig?.model ?? 'demo',
            promptVersion: PROMPT_VERSION,
          })
          .returning()

        // Upsert recurring error patterns into user_errors
        for (const item of evaluated.corrections) {
          const existingRows = await db
            .select()
            .from(userErrors)
            .where(
              and(
                eq(userErrors.userId, dbUserId),
                eq(userErrors.errorCategory, item.category),
                eq(userErrors.concept, item.concept),
              ),
            )
            .limit(1)
          const existing = existingRows.at(0)

          const newExample = {
            original: item.original,
            corrected: item.corrected,
            explanation_id: item.explanation,
            explanation_en: item.explanation,
            seen_at: nowIso,
          }

          if (existing) {
            await db
              .update(userErrors)
              .set({
                occurrenceCount: existing.occurrenceCount + 1,
                lastSeenAt: now,
                examples: [newExample, ...existing.examples].slice(0, 8),
              })
              .where(eq(userErrors.id, existing.id))
          } else {
            await db.insert(userErrors).values({
              userId: dbUserId,
              errorCategory: item.category,
              concept: item.concept,
              occurrenceCount: 1,
              examples: [newExample],
              firstSeenAt: now,
              lastSeenAt: now,
            })
          }
        }

        return {
          mode: 'live',
          entry: {
            id: inserted.id,
            original_text: inserted.originalText,
            corrected_text: inserted.correctedText,
            is_correct: inserted.isCorrect,
            hint: inserted.hint,
            summary: inserted.summary,
            corrections: inserted.corrections,
            language: inserted.language === 'en' ? 'en' : 'id',
            created_at: inserted.createdAt.toISOString(),
          },
        }
      } catch (err) {
        encodeServerError(err)
      }
    },
  )

export const getJournalEntriesFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<{
    storage: 'postgres' | 'fallback'
    data: JournalListResponse | null
  }> => {
    try {
      const dbUserId = await resolveDbUserId()
      if (!dbUserId) {
        return { storage: 'fallback', data: null }
      }
      const db = getDb()
      const rows = await db
        .select()
        .from(journalEntries)
        .where(eq(journalEntries.userId, dbUserId))
        .orderBy(desc(journalEntries.createdAt))
        .limit(50)

      return {
        storage: 'postgres',
        data: {
          entries: rows.map((row) => ({
            id: row.id,
            original_text: row.originalText,
            corrected_text: row.correctedText,
            is_correct: row.isCorrect,
            hint: row.hint,
            summary: row.summary,
            corrections: row.corrections,
            language: row.language === 'en' ? 'en' : 'id',
            created_at: row.createdAt.toISOString(),
          })),
        },
      }
    } catch (err) {
      encodeServerError(err)
    }
  },
)

const IdInputSchema = z.object({ id: z.string().min(1) })

export const deleteJournalEntryFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => IdInputSchema.parse(input))
  .handler(
    async ({
      data,
    }): Promise<{
      storage: 'postgres' | 'fallback'
      data: DeleteResponse | null
    }> => {
      try {
        const dbUserId = await resolveDbUserId()
        if (!dbUserId) {
          return { storage: 'fallback', data: null }
        }
        const db = getDb()
        await db
          .delete(journalEntries)
          .where(
            and(
              eq(journalEntries.id, data.id),
              eq(journalEntries.userId, dbUserId),
            ),
          )
        return {
          storage: 'postgres',
          data: { deleted: true, id: data.id },
        }
      } catch (err) {
        encodeServerError(err)
      }
    },
  )

/* -------------------------------------------------------------------------- */
/* Learning Items & Automatic FSRS Review Creation                            */
/* -------------------------------------------------------------------------- */

export const getLearningItemsFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<{
    storage: 'postgres' | 'fallback'
    data: LearningItemListResponse | null
  }> => {
    try {
      const dbUserId = await resolveDbUserId()
      if (!dbUserId) {
        return { storage: 'fallback', data: null }
      }
      const db = getDb()
      const rows = await db
        .select()
        .from(learningItems)
        .where(eq(learningItems.userId, dbUserId))
        .orderBy(desc(learningItems.createdAt))
        .limit(200)

      return {
        storage: 'postgres',
        data: {
          items: rows.map((row) => ({
            id: row.id,
            item_type: LearningItemTypeSchema.parse(row.itemType),
            source_text: row.sourceText,
            target_text: row.targetText,
            context: row.context,
            example: row.example ?? undefined,
            explanation: row.explanation,
            source_title: row.sourceTitle,
            source_url: row.sourceUrl,
            cefr_estimate: row.cefrEstimate
              ? CefrEstimateSchema.parse(row.cefrEstimate)
              : null,
            created_at: row.createdAt.toISOString(),
            updated_at: row.updatedAt.toISOString(),
          })),
        },
      }
    } catch (err) {
      encodeServerError(err)
    }
  },
)

export const createLearningItemFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => CreateLearningItemInputSchema.parse(input))
  .handler(
    async ({
      data,
    }): Promise<{
      storage: 'postgres' | 'fallback'
      data: LearningItem | null
    }> => {
      try {
        const dbUserId = await resolveDbUserId()
        if (!dbUserId) {
          return { storage: 'fallback', data: null }
        }
        const db = getDb()
        const now = new Date()

        const [created] = await db
          .insert(learningItems)
          .values({
            userId: dbUserId,
            itemType: data.item_type,
            sourceText: data.source_text.trim(),
            targetText: data.target_text.trim(),
            context: data.context.trim(),
            example: data.example?.trim() || null,
            explanation: data.explanation.trim(),
            sourceTitle: data.source_title?.trim() || null,
            sourceUrl: data.source_url?.trim() || null,
            cefrEstimate: data.cefr_estimate ?? null,
          })
          .returning()

        // Create corresponding deterministic FSRS review card
        const format =
          data.item_type === 'grammar_pattern'
            ? 'pattern_production'
            : data.item_type === 'word'
              ? 'meaning_recall'
              : data.item_type === 'phrase'
                ? 'phrase_completion'
                : 'cloze'

        const excerpt =
          format === 'cloze' || format === 'phrase_completion'
            ? created.context.replace(created.sourceText, '_____')
            : created.sourceText

        const initialCard = createInitialFsrsCard(now)

        await db.insert(reviewStates).values({
          userId: dbUserId,
          learningItemId: created.id,
          format,
          prompt:
            format === 'pattern_production'
              ? 'Write one short sentence using this saved pattern.'
              : format === 'meaning_recall'
                ? 'Recall the meaning of this saved expression in context.'
                : 'Recall the missing expression from your saved sentence.',
          focusExcerpt:
            excerpt === created.context
              ? `${created.sourceText} — "${created.context}"`
              : excerpt,
          hintId: `Konteks: ${created.context}`,
          hintEn: `Context: ${created.context}`,
          answer:
            format === 'meaning_recall'
              ? created.targetText
              : `${created.sourceText} — ${created.targetText}`,
          explanationId: created.explanation,
          explanationEn: created.explanation,
          schedulerState: initialCard,
          dueAt: now,
          lastReviewAt: null,
          reviewCount: 0,
        })

        return {
          storage: 'postgres',
          data: {
            id: created.id,
            item_type: LearningItemTypeSchema.parse(created.itemType),
            source_text: created.sourceText,
            target_text: created.targetText,
            context: created.context,
            example: created.example ?? undefined,
            explanation: created.explanation,
            source_title: created.sourceTitle,
            source_url: created.sourceUrl,
            cefr_estimate: created.cefrEstimate
              ? CefrEstimateSchema.parse(created.cefrEstimate)
              : null,
            created_at: created.createdAt.toISOString(),
            updated_at: created.updatedAt.toISOString(),
          },
        }
      } catch (err) {
        encodeServerError(err)
      }
    },
  )

export const deleteLearningItemFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => IdInputSchema.parse(input))
  .handler(
    async ({
      data,
    }): Promise<{
      storage: 'postgres' | 'fallback'
      data: DeleteResponse | null
    }> => {
      try {
        const dbUserId = await resolveDbUserId()
        if (!dbUserId) {
          return { storage: 'fallback', data: null }
        }
        const db = getDb()
        await db
          .delete(learningItems)
          .where(
            and(
              eq(learningItems.id, data.id),
              eq(learningItems.userId, dbUserId),
            ),
          )
        return {
          storage: 'postgres',
          data: { deleted: true, id: data.id },
        }
      } catch (err) {
        encodeServerError(err)
      }
    },
  )

/* -------------------------------------------------------------------------- */
/* Due Reviews & Deterministic FSRS Grading                                   */
/* -------------------------------------------------------------------------- */

export const getDueReviewsFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<{
    storage: 'postgres' | 'fallback'
    data: DueReviewsResponse | null
  }> => {
    try {
      const dbUserId = await resolveDbUserId()
      if (!dbUserId) {
        return { storage: 'fallback', data: null }
      }
      const db = getDb()
      const now = new Date()

      const rows = await db
        .select({
          review: reviewStates,
          item: learningItems,
        })
        .from(reviewStates)
        .innerJoin(
          learningItems,
          eq(reviewStates.learningItemId, learningItems.id),
        )
        .where(
          and(
            eq(reviewStates.userId, dbUserId),
            lte(reviewStates.dueAt, now),
          ),
        )
        .orderBy(asc(reviewStates.dueAt))
        .limit(50)

      return {
        storage: 'postgres',
        data: {
          due_count: rows.length,
          items: rows.map(({ review, item }) => ({
            id: review.id,
            learning_item_id: review.learningItemId,
            format: ReviewFormatSchema.parse(review.format),
            item_type: LearningItemTypeSchema.parse(item.itemType),
            prompt: review.prompt,
            focus_excerpt: review.focusExcerpt,
            hint_id: review.hintId,
            hint_en: review.hintEn,
            answer: review.answer,
            explanation_id: review.explanationId,
            explanation_en: review.explanationEn,
            source_title: item.sourceTitle,
            due_at: review.dueAt.toISOString(),
            review_count: review.reviewCount,
          })),
        },
      }
    } catch (err) {
      encodeServerError(err)
    }
  },
)

const GradeReviewServerInputSchema = z.object({
  id: z.string().min(1),
  rating: ReviewRatingSchema,
})

export const gradeReviewFn = createServerFn({ method: 'POST' })
  .validator((input: unknown) => GradeReviewServerInputSchema.parse(input))
  .handler(
    async ({
      data,
    }): Promise<{
      storage: 'postgres' | 'fallback'
      data: GradeReviewResponse | null
    }> => {
      try {
        const dbUserId = await resolveDbUserId()
        if (!dbUserId) {
          return { storage: 'fallback', data: null }
        }
        const db = getDb()
        const existingRows = await db
          .select()
          .from(reviewStates)
          .where(
            and(
              eq(reviewStates.id, data.id),
              eq(reviewStates.userId, dbUserId),
            ),
          )
          .limit(1)
        const existing = existingRows.at(0)

        if (!existing) {
          throw new ApiError(
            'REVIEW_NOT_FOUND',
            'Review item was not found.',
            404,
          )
        }

        const now = new Date()
        const graded = gradeFsrsCard(existing.schedulerState, data.rating, now)

        await db
          .update(reviewStates)
          .set({
            schedulerState: graded.nextCard,
            dueAt: graded.nextDueAt,
            lastReviewAt: now,
            reviewCount: existing.reviewCount + 1,
            updatedAt: now,
          })
          .where(eq(reviewStates.id, existing.id))

        return {
          storage: 'postgres',
          data: {
            review_id: existing.id,
            rating: data.rating,
            next_due_at: graded.nextDueAt.toISOString(),
            scheduler_state: toApiFsrsState(graded.nextCard),
          },
        }
      } catch (err) {
        encodeServerError(err)
      }
    },
  )

/* -------------------------------------------------------------------------- */
/* Progress / Recurring Error Patterns                                        */
/* -------------------------------------------------------------------------- */

export const getProgressErrorsFn = createServerFn({ method: 'GET' }).handler(
  async (): Promise<{
    storage: 'postgres' | 'fallback'
    data: ProgressErrorsResponse | null
  }> => {
    try {
      const dbUserId = await resolveDbUserId()
      if (!dbUserId) {
        return { storage: 'fallback', data: null }
      }
      const db = getDb()
      const rows = await db
        .select()
        .from(userErrors)
        .where(eq(userErrors.userId, dbUserId))
        .orderBy(desc(userErrors.occurrenceCount), desc(userErrors.lastSeenAt))
        .limit(50)

      const total = rows.reduce((sum, r) => sum + r.occurrenceCount, 0)

      return {
        storage: 'postgres',
        data: {
          total_occurrences: total,
          errors: rows.map((row) => ({
            id: row.id,
            category: CorrectionCategorySchema.parse(row.errorCategory),
            concept: row.concept,
            count: row.occurrenceCount,
            first_seen_at: row.firstSeenAt.toISOString(),
            last_seen_at: row.lastSeenAt.toISOString(),
            examples: row.examples,
          })),
        },
      }
    } catch (err) {
      encodeServerError(err)
    }
  },
)
