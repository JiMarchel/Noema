import { apiRequest, decodeServerFnError, isUsingRemoteApi } from './client'
import { getStoredAiConfig, hasActiveClientAiConfig } from '#/lib/ai-config'
import type { AiClientConfig } from '#/lib/ai-config'
import {
  getAuthUserFn,
  signInWithPasswordFn,
  signOutFn,
  signUpWithPasswordFn,
} from '#/server/auth-functions'
import {
  createLearningItemFn,
  deleteCloudAiSettingsFn,
  deleteJournalEntryFn,
  deleteLearningItemFn,
  exchangeOpenRouterCodeFn,
  generateGrammarPracticeFn,
  getBackendStatusFn,
  getCloudAiSettingsFn,
  getDueReviewsFn,
  getJournalEntriesFn,
  getLearningItemsFn,
  getOpenRouterModelsFn,
  getProgressErrorsFn,
  gradeReviewFn,
  grammarAnalyzeFn,
  grammarTreeFn,
  journalCorrectFn,
  saveCloudAiSettingsFn,
  sentenceMiningAnalyzeFn,
  testAiConnectionFn,
} from '#/server/functions'
import {
  mockCheckPracticeSpans,
  mockCheckPracticeTree,
  mockCorrectGrammar,
  mockCreateLearningItem,
  mockDeleteJournalEntry,
  mockDeleteLearningItem,
  mockGetDueReviews,
  mockGetJournalEntries,
  mockGetLearningItems,
  mockGetPracticeExercises,
  mockGetProgressErrors,
  mockGradeReview,
  mockGrammarAnalyze,
  mockGrammarTree,
  mockSentenceMiningAnalyze,
} from './mock-store'
import { buildJournalCorrection, isHeroSentence } from './mock-data'
import {
  CheckPracticeResponseSchema,
  CheckPracticeSpansRequestSchema,
  CheckPracticeTreeRequestSchema,
  CorrectGrammarRequestSchema,
  CreateLearningItemInputSchema,
  DeleteResponseSchema,
  DueReviewsResponseSchema,
  ExplanationLanguageSchema,
  GeneratePracticeRequestSchema,
  GradeReviewRequestSchema,
  GradeReviewResponseSchema,
  GrammarAnalysisResponseSchema,
  GrammarAnalyzeRequestSchema,
  GrammarPracticeExerciseSchema,
  GrammarPracticeListResponseSchema,
  GrammarTreeRequestSchema,
  GrammarTreeResponseSchema,
  JournalEntrySchema,
  JournalListResponseSchema,
  LearningItemListResponseSchema,
  LearningItemSchema,
  ProgressErrorsResponseSchema,
  SentenceMiningAnalyzeRequestSchema,
  SentenceMiningAnalyzeResponseSchema,
} from './schemas'
import type {
  CheckPracticeResponse,
  CheckPracticeSpansRequest,
  CheckPracticeTreeRequest,
  CorrectGrammarRequest,
  CreateLearningItemInput,
  DeleteResponse,
  DueReviewsResponse,
  ExplanationLanguage,
  GeneratePracticeRequest,
  GradeReviewResponse,
  GrammarAnalysisResponse,
  GrammarAnalyzeRequest,
  GrammarPracticeExercise,
  GrammarPracticeListResponse,
  GrammarTreeRequest,
  GrammarTreeResponse,
  JournalEntry,
  JournalListResponse,
  LearningItem,
  LearningItemListResponse,
  ProgressErrorsResponse,
  ReviewRating,
  SentenceMiningAnalyzeRequest,
  SentenceMiningAnalyzeResponse,
} from './schemas'

export * from './schemas'
export { extractApiError, isUsingRemoteApi } from './client'
export {
  DEFAULT_GRAMMAR_SENTENCE,
  JOURNAL_STARTER_PROMPTS,
  SAMPLE_MINING_PASSAGE,
} from './mock-data'

export const queryKeys = {
  authUser: ['auth', 'user'] as const,
  backendStatus: ['system', 'status'] as const,
  cloudAiSettings: ['ai', 'cloud-settings'] as const,
  openRouterModels: ['openrouter', 'models'] as const,
  dueReviews: ['reviews', 'due'] as const,
  learningItems: ['learning-items'] as const,
  journalEntries: ['journal', 'entries'] as const,
  progressErrors: ['progress', 'errors'] as const,
  grammarTree: (
    sentence: string,
    treeType: 'constituency' | 'dependency',
    language: 'id' | 'en',
  ) => ['grammar', 'tree', sentence, treeType, language] as const,
  grammarPractice: (language: 'id' | 'en') =>
    ['grammar', 'practice', language] as const,
}

function getClientAiConfigPayload(): AiClientConfig | undefined {
  const cfg = getStoredAiConfig()
  return hasActiveClientAiConfig(cfg) ? cfg : undefined
}

async function callServerFn<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn()
  } catch (err) {
    throw decodeServerFnError(err)
  }
}

export function fetchAuthUser() {
  return callServerFn(() => getAuthUserFn())
}

export function signInWithPassword(input: { email: string; password: string }) {
  return callServerFn(() => signInWithPasswordFn({ data: input }))
}

export function signUpWithPassword(input: { email: string; password: string }) {
  return callServerFn(() => signUpWithPasswordFn({ data: input }))
}

export function signOut() {
  return callServerFn(() => signOutFn())
}

export function fetchCloudAiSettings() {
  return callServerFn(() => getCloudAiSettingsFn())
}

export function saveCloudAiSettings(input: {
  provider: 'deepseek' | 'gemini' | 'openai' | 'openrouter' | 'anthropic' | 'custom'
  model: string
  baseUrl: string
  apiKey?: string
}) {
  return callServerFn(() => saveCloudAiSettingsFn({ data: input }))
}

export function deleteCloudAiSettings() {
  return callServerFn(() => deleteCloudAiSettingsFn())
}

export function fetchBackendStatus() {
  return callServerFn(() => getBackendStatusFn())
}

export function testAiConnection(aiConfig?: Partial<AiClientConfig>) {
  return callServerFn(() =>
    testAiConnectionFn({ data: { aiConfig: aiConfig ?? getClientAiConfigPayload() } }),
  )
}

export function exchangeOpenRouterCode(input: {
  code: string
  codeVerifier: string
}) {
  return callServerFn(() => exchangeOpenRouterCodeFn({ data: input }))
}

export function fetchOpenRouterModels() {
  return callServerFn(() => getOpenRouterModelsFn())
}

const TREE_CACHE_KEY = 'noema:grammar-tree-cache:v1'
const MAX_CACHED_TREES = 30

function makeTreeCacheKey(input: GrammarTreeRequest): string {
  const norm = input.sentence.trim().replace(/\s+/g, ' ').toLowerCase()
  return `${input.tree_type}::${input.language}::${norm}`
}

function readLocalTreeCache(
  input: GrammarTreeRequest,
): GrammarTreeResponse | null {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(TREE_CACHE_KEY)
    if (!raw) return null
    const map = JSON.parse(raw) as Record<
      string,
      GrammarTreeResponse | undefined
    >
    const hit = map[makeTreeCacheKey(input)]
    if (!hit) return null
    const parsed = GrammarTreeResponseSchema.safeParse(hit)
    return parsed.success ? parsed.data : null
  } catch {
    return null
  }
}

function writeLocalTreeCache(
  input: GrammarTreeRequest,
  tree: GrammarTreeResponse,
): void {
  if (typeof window === 'undefined') return
  try {
    const raw = window.localStorage.getItem(TREE_CACHE_KEY)
    const map: Record<string, GrammarTreeResponse> = raw
      ? (JSON.parse(raw) as Record<string, GrammarTreeResponse>)
      : {}
    const key = makeTreeCacheKey(input)
    delete map[key]
    map[key] = tree
    const keys = Object.keys(map)
    while (keys.length > MAX_CACHED_TREES) {
      const oldest = keys.shift()
      if (oldest) delete map[oldest]
    }
    window.localStorage.setItem(TREE_CACHE_KEY, JSON.stringify(map))
  } catch {
    // Ignore storage quota errors
  }
}

export async function fetchGrammarTree(
  rawInput: GrammarTreeRequest,
  options?: { forceRefresh?: boolean },
): Promise<GrammarTreeResponse> {
  const input = GrammarTreeRequestSchema.parse(rawInput)
  const forceRefresh = options?.forceRefresh ?? false

  // 1. Never spend AI tokens on the prefilled example sentence unless user clicks Regenerate
  if (!forceRefresh && isHeroSentence(input.sentence)) {
    return GrammarTreeResponseSchema.parse(await mockGrammarTree(input))
  }

  // 2. Check browser localStorage cache first (survives route switches, idle & reloads)
  if (!forceRefresh) {
    const localHit = readLocalTreeCache(input)
    if (localHit) return localHit
  }

  if (isUsingRemoteApi()) {
    const remote = await apiRequest({
      method: 'POST',
      path: '/api/grammar/tree',
      body: input,
      schema: GrammarTreeResponseSchema,
      mock: () => mockGrammarTree(input),
    })
    writeLocalTreeCache(input, remote)
    return remote
  }

  // 3. Server checks Postgres cache first, and only calls AI on a true cache miss
  const res = await callServerFn(() =>
    grammarTreeFn({
      data: {
        ...input,
        aiConfig: getClientAiConfigPayload(),
        forceRefresh,
      },
    }),
  )
  if ((res.mode === 'live' || res.mode === 'cached') && res.data) {
    const validated = GrammarTreeResponseSchema.parse(res.data)
    writeLocalTreeCache(input, validated)
    return validated
  }
  return GrammarTreeResponseSchema.parse(await mockGrammarTree(input))
}

export async function submitJournalCorrection(
  rawInput: CorrectGrammarRequest,
): Promise<JournalEntry> {
  const input = CorrectGrammarRequestSchema.parse(rawInput)
  if (isUsingRemoteApi()) {
    return apiRequest({
      method: 'POST',
      path: '/api/grammar/correct',
      body: input,
      schema: JournalEntrySchema,
      mock: () => mockCorrectGrammar(input),
    })
  }

  const fallback = buildJournalCorrection(input.text, input.language)
  const res = await callServerFn(() =>
    journalCorrectFn({
      data: {
        ...input,
        aiConfig: getClientAiConfigPayload(),
        fallbackResult: {
          original_text: fallback.original_text,
          corrected_text: fallback.corrected_text,
          is_correct: fallback.is_correct,
          hint: fallback.hint,
          summary: fallback.summary,
          corrections: fallback.corrections,
        },
      },
    }),
  )
  if (res.mode === 'live' && res.entry) {
    return JournalEntrySchema.parse(res.entry)
  }
  return JournalEntrySchema.parse(await mockCorrectGrammar(input))
}

export async function fetchJournalEntries(): Promise<JournalListResponse> {
  if (isUsingRemoteApi()) {
    return apiRequest({
      method: 'GET',
      path: '/api/journal',
      schema: JournalListResponseSchema,
      mock: () => mockGetJournalEntries(),
    })
  }

  const res = await callServerFn(() => getJournalEntriesFn())
  if (res.storage === 'postgres' && res.data) {
    return JournalListResponseSchema.parse(res.data)
  }
  return JournalListResponseSchema.parse(await mockGetJournalEntries())
}

export async function deleteJournalEntry(id: string): Promise<DeleteResponse> {
  if (isUsingRemoteApi()) {
    return apiRequest({
      method: 'DELETE',
      path: `/api/journal/${encodeURIComponent(id)}`,
      schema: DeleteResponseSchema,
      mock: () => mockDeleteJournalEntry(id),
    })
  }

  const res = await callServerFn(() => deleteJournalEntryFn({ data: { id } }))
  if (res.storage === 'postgres' && res.data) {
    return DeleteResponseSchema.parse(res.data)
  }
  return DeleteResponseSchema.parse(await mockDeleteJournalEntry(id))
}

export async function analyzeGrammar(
  rawInput: GrammarAnalyzeRequest,
): Promise<GrammarAnalysisResponse> {
  const input = GrammarAnalyzeRequestSchema.parse(rawInput)
  if (isUsingRemoteApi()) {
    return apiRequest({
      method: 'POST',
      path: '/api/grammar/analyze',
      body: input,
      schema: GrammarAnalysisResponseSchema,
      mock: () => mockGrammarAnalyze(input),
    })
  }

  const res = await callServerFn(() =>
    grammarAnalyzeFn({
      data: { ...input, aiConfig: getClientAiConfigPayload() },
    }),
  )
  if ((res.mode === 'live' || res.mode === 'cached') && res.data) {
    return GrammarAnalysisResponseSchema.parse(res.data)
  }
  return GrammarAnalysisResponseSchema.parse(await mockGrammarAnalyze(input))
}

export async function analyzeSentenceMining(
  rawInput: SentenceMiningAnalyzeRequest,
): Promise<SentenceMiningAnalyzeResponse> {
  const input = SentenceMiningAnalyzeRequestSchema.parse(rawInput)
  if (isUsingRemoteApi()) {
    return apiRequest({
      method: 'POST',
      path: '/api/sentence-mining/analyze',
      body: input,
      schema: SentenceMiningAnalyzeResponseSchema,
      mock: () => mockSentenceMiningAnalyze(input),
    })
  }

  const res = await callServerFn(() =>
    sentenceMiningAnalyzeFn({
      data: { ...input, aiConfig: getClientAiConfigPayload() },
    }),
  )
  if (res.mode === 'live' && res.data) {
    return SentenceMiningAnalyzeResponseSchema.parse(res.data)
  }
  return SentenceMiningAnalyzeResponseSchema.parse(
    await mockSentenceMiningAnalyze(input),
  )
}

export async function fetchLearningItems(): Promise<LearningItemListResponse> {
  if (isUsingRemoteApi()) {
    return apiRequest({
      method: 'GET',
      path: '/api/learning-items',
      schema: LearningItemListResponseSchema,
      mock: () => mockGetLearningItems(),
    })
  }

  const res = await callServerFn(() => getLearningItemsFn())
  if (res.storage === 'postgres' && res.data) {
    return LearningItemListResponseSchema.parse(res.data)
  }
  return LearningItemListResponseSchema.parse(await mockGetLearningItems())
}

export async function createLearningItem(
  rawInput: CreateLearningItemInput,
): Promise<LearningItem> {
  const input = CreateLearningItemInputSchema.parse(rawInput)
  if (isUsingRemoteApi()) {
    return apiRequest({
      method: 'POST',
      path: '/api/learning-items',
      body: input,
      schema: LearningItemSchema,
      mock: () => mockCreateLearningItem(input),
    })
  }

  const res = await callServerFn(() => createLearningItemFn({ data: input }))
  if (res.storage === 'postgres' && res.data) {
    return LearningItemSchema.parse(res.data)
  }
  return LearningItemSchema.parse(await mockCreateLearningItem(input))
}

export async function deleteLearningItem(id: string): Promise<DeleteResponse> {
  if (isUsingRemoteApi()) {
    return apiRequest({
      method: 'DELETE',
      path: `/api/learning-items/${encodeURIComponent(id)}`,
      schema: DeleteResponseSchema,
      mock: () => mockDeleteLearningItem(id),
    })
  }

  const res = await callServerFn(() => deleteLearningItemFn({ data: { id } }))
  if (res.storage === 'postgres' && res.data) {
    return DeleteResponseSchema.parse(res.data)
  }
  return DeleteResponseSchema.parse(await mockDeleteLearningItem(id))
}

export async function fetchDueReviews(): Promise<DueReviewsResponse> {
  if (isUsingRemoteApi()) {
    return apiRequest({
      method: 'GET',
      path: '/api/reviews/due',
      schema: DueReviewsResponseSchema,
      mock: () => mockGetDueReviews(),
    })
  }

  const res = await callServerFn(() => getDueReviewsFn())
  if (res.storage === 'postgres' && res.data) {
    return DueReviewsResponseSchema.parse(res.data)
  }
  return DueReviewsResponseSchema.parse(await mockGetDueReviews())
}

export async function gradeReview(
  id: string,
  rating: ReviewRating,
): Promise<GradeReviewResponse> {
  const body = GradeReviewRequestSchema.parse({ rating })
  if (isUsingRemoteApi()) {
    return apiRequest({
      method: 'POST',
      path: `/api/reviews/${encodeURIComponent(id)}/grade`,
      body,
      schema: GradeReviewResponseSchema,
      mock: () => mockGradeReview(id, body.rating),
    })
  }

  const res = await callServerFn(() =>
    gradeReviewFn({ data: { id, rating: body.rating } }),
  )
  if (res.storage === 'postgres' && res.data) {
    return GradeReviewResponseSchema.parse(res.data)
  }
  return GradeReviewResponseSchema.parse(await mockGradeReview(id, body.rating))
}

export async function fetchProgressErrors(): Promise<ProgressErrorsResponse> {
  if (isUsingRemoteApi()) {
    return apiRequest({
      method: 'GET',
      path: '/api/progress/errors',
      schema: ProgressErrorsResponseSchema,
      mock: () => mockGetProgressErrors(),
    })
  }

  const res = await callServerFn(() => getProgressErrorsFn())
  if (res.storage === 'postgres' && res.data) {
    return ProgressErrorsResponseSchema.parse(res.data)
  }
  return ProgressErrorsResponseSchema.parse(await mockGetProgressErrors())
}

export function fetchGrammarPracticeExercises(
  rawLanguage: ExplanationLanguage,
): Promise<GrammarPracticeListResponse> {
  const language = ExplanationLanguageSchema.parse(rawLanguage)
  return apiRequest({
    method: 'GET',
    path: `/api/grammar/practice?language=${encodeURIComponent(language)}`,
    schema: GrammarPracticeListResponseSchema,
    mock: () => mockGetPracticeExercises(language),
  })
}

export function checkGrammarPracticeSpans(
  rawInput: CheckPracticeSpansRequest,
): Promise<CheckPracticeResponse> {
  const input = CheckPracticeSpansRequestSchema.parse(rawInput)
  return apiRequest({
    method: 'POST',
    path: '/api/grammar/practice/check-spans',
    body: input,
    schema: CheckPracticeResponseSchema,
    mock: () => mockCheckPracticeSpans(input),
  })
}

export function checkGrammarPracticeTree(
  rawInput: CheckPracticeTreeRequest,
): Promise<CheckPracticeResponse> {
  const input = CheckPracticeTreeRequestSchema.parse(rawInput)
  return apiRequest({
    method: 'POST',
    path: '/api/grammar/practice/check-tree',
    body: input,
    schema: CheckPracticeResponseSchema,
    mock: () => mockCheckPracticeTree(input),
  })
}

export async function generateGrammarPractice(
  rawInput: GeneratePracticeRequest,
): Promise<GrammarPracticeExercise> {
  const input = GeneratePracticeRequestSchema.parse(rawInput)
  const exercise = await callServerFn(() =>
    generateGrammarPracticeFn({
      data: { ...input, aiConfig: getClientAiConfigPayload() },
    }),
  )
  return GrammarPracticeExerciseSchema.parse(exercise)
}

function normalizeSpanForCompare(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:]+/g, '')
    .replace(/\s+/g, ' ')
}

export function evaluateExerciseSpans(
  exercise: GrammarPracticeExercise,
  answers: Record<string, string>,
  language: ExplanationLanguage,
): CheckPracticeResponse {
  const results = exercise.span_tasks.map((task) => {
    const userNorm = normalizeSpanForCompare(answers[task.id] ?? '')
    const expectedNorm = normalizeSpanForCompare(task.expected_text)
    const hint = language === 'id' ? task.hint_id : task.hint_en
    const explanation =
      language === 'id' ? task.explanation_id : task.explanation_en

    if (!userNorm) {
      return {
        id: task.id,
        status: 'empty' as const,
        expected: task.expected_text,
        hint,
        explanation,
      }
    }
    if (userNorm === expectedNorm) {
      return {
        id: task.id,
        status: 'correct' as const,
        expected: task.expected_text,
        hint,
        explanation,
      }
    }
    const isPartial =
      expectedNorm.includes(userNorm) || userNorm.includes(expectedNorm)
    return {
      id: task.id,
      status: isPartial ? ('partial' as const) : ('incorrect' as const),
      expected: task.expected_text,
      hint,
      explanation,
    }
  })

  const correctCount = results.filter((r) => r.status === 'correct').length
  const totalCount = results.length
  const allCorrect = correctCount === totalCount

  return {
    exercise_id: exercise.id,
    all_correct: allCorrect,
    correct_count: correctCount,
    total_count: totalCount,
    summary: allCorrect
      ? language === 'id'
        ? 'Semua peran kalimat sudah kamu bedah dengan tepat.'
        : 'You marked every grammatical role accurately.'
      : language === 'id'
        ? `${correctCount} dari ${totalCount} peran sudah tepat. Baca petunjuk untuk bagian lainnya lalu coba sesuaikan lagi.`
        : `${correctCount} of ${totalCount} roles match. Use the hints below to adjust the remaining spans.`,
    results,
  }
}

export function evaluateExerciseTree(
  exercise: GrammarPracticeExercise,
  answers: Record<string, string>,
  language: ExplanationLanguage,
): CheckPracticeResponse {
  const results = exercise.tree_blanks.map((blank) => {
    const userVal = (answers[blank.id] ?? '').trim()
    const hint = language === 'id' ? blank.hint_id : blank.hint_en
    const explanation =
      language === 'id' ? blank.explanation_id : blank.explanation_en

    if (!userVal) {
      return {
        id: blank.id,
        status: 'empty' as const,
        expected: blank.expected,
        hint,
        explanation,
      }
    }
    return {
      id: blank.id,
      status:
        userVal === blank.expected
          ? ('correct' as const)
          : ('incorrect' as const),
      expected: blank.expected,
      hint,
      explanation,
    }
  })

  const correctCount = results.filter((r) => r.status === 'correct').length
  const totalCount = results.length
  const allCorrect = correctCount === totalCount

  return {
    exercise_id: exercise.id,
    all_correct: allCorrect,
    correct_count: correctCount,
    total_count: totalCount,
    summary: allCorrect
      ? language === 'id'
        ? 'Seluruh cabang pohon sudah terisi dengan tepat.'
        : 'Every missing tree branch is complete and accurate.'
      : language === 'id'
        ? `${correctCount} dari ${totalCount} cabang sudah tepat. Gunakan petunjuk di tiap simpul yang masih keliru.`
        : `${correctCount} of ${totalCount} branches are right. Check the hints on the remaining nodes and try again.`,
    results,
  }
}
