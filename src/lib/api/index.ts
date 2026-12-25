import { apiRequest, decodeServerFnError, isUsingRemoteApi } from './client'
import { getStoredAiConfig, hasActiveClientAiConfig } from '#/lib/ai-config'
import type { AiClientConfig } from '#/lib/ai-config'
import {
  createLearningItemFn,
  deleteJournalEntryFn,
  deleteLearningItemFn,
  exchangeOpenRouterCodeFn,
  getBackendStatusFn,
  getDueReviewsFn,
  getJournalEntriesFn,
  getLearningItemsFn,
  getOpenRouterModelsFn,
  getProgressErrorsFn,
  gradeReviewFn,
  grammarAnalyzeFn,
  grammarTreeFn,
  journalCorrectFn,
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
import { buildJournalCorrection } from './mock-data'
import {
  CheckPracticeResponseSchema,
  CheckPracticeSpansRequestSchema,
  CheckPracticeTreeRequestSchema,
  CorrectGrammarRequestSchema,
  CreateLearningItemInputSchema,
  DeleteResponseSchema,
  DueReviewsResponseSchema,
  ExplanationLanguageSchema,
  GradeReviewRequestSchema,
  GradeReviewResponseSchema,
  GrammarAnalysisResponseSchema,
  GrammarAnalyzeRequestSchema,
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
  GradeReviewResponse,
  GrammarAnalysisResponse,
  GrammarAnalyzeRequest,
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
  backendStatus: ['system', 'status'] as const,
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

export async function fetchGrammarTree(
  rawInput: GrammarTreeRequest,
): Promise<GrammarTreeResponse> {
  const input = GrammarTreeRequestSchema.parse(rawInput)
  if (isUsingRemoteApi()) {
    return apiRequest({
      method: 'POST',
      path: '/api/grammar/tree',
      body: input,
      schema: GrammarTreeResponseSchema,
      mock: () => mockGrammarTree(input),
    })
  }

  const res = await callServerFn(() =>
    grammarTreeFn({
      data: { ...input, aiConfig: getClientAiConfigPayload() },
    }),
  )
  if (res.mode === 'live' && res.data) {
    return GrammarTreeResponseSchema.parse(res.data)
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
  if (res.mode === 'live' && res.data) {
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
