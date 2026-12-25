import { ApiError } from './schemas'
import type {
  CheckPracticeResponse,
  CheckPracticeSpansRequest,
  CheckPracticeTreeRequest,
  CorrectGrammarRequest,
  CreateLearningItemInput,
  DeleteResponse,
  DueReviewsResponse,
  ErrorPattern,
  ExplanationLanguage,
  FsrsState,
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
import {
  buildPracticeSentenceTreeIfKnown,
  getPracticeExercises,
} from './practice-data'
import {
  INITIAL_ERROR_PATTERNS,
  INITIAL_JOURNAL_ENTRIES,
  INITIAL_LEARNING_ITEMS,
  INITIAL_REVIEW_RECORDS,
  buildFallbackStructureTree,
  buildGrammarAnalysis,
  buildHeroConstituencyTree,
  buildHeroDependencyTree,
  buildJournalCorrection,
  buildMiningSuggestions,
  isHeroSentence,
  normalizeSentence
  
} from './mock-data'
import type {StoredReviewRecord} from './mock-data';

const STORAGE_KEY = 'english-practice:mock-store:v1'

interface MockDatabase {
  learningItems: LearningItem[]
  journalEntries: JournalEntry[]
  reviewRecords: StoredReviewRecord[]
  errorPatterns: ErrorPattern[]
}

let memoryStore: MockDatabase | null = null

function createSeedDatabase(): MockDatabase {
  return {
    learningItems: structuredClone(INITIAL_LEARNING_ITEMS),
    journalEntries: structuredClone(INITIAL_JOURNAL_ENTRIES),
    reviewRecords: structuredClone(INITIAL_REVIEW_RECORDS),
    errorPatterns: structuredClone(INITIAL_ERROR_PATTERNS),
  }
}

function loadStore(): MockDatabase {
  if (typeof window === 'undefined') {
    if (!memoryStore) {
      memoryStore = createSeedDatabase()
    }
    return memoryStore
  }

  if (memoryStore) return memoryStore

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MockDatabase>
      if (
        Array.isArray(parsed.learningItems) &&
        Array.isArray(parsed.journalEntries) &&
        Array.isArray(parsed.reviewRecords) &&
        Array.isArray(parsed.errorPatterns)
      ) {
        memoryStore = {
          learningItems: parsed.learningItems,
          journalEntries: parsed.journalEntries,
          reviewRecords: parsed.reviewRecords,
          errorPatterns: parsed.errorPatterns,
        }
        return memoryStore
      }
    }
  } catch {
    // Fall back to seeded store if localStorage is corrupt or unavailable.
  }

  memoryStore = createSeedDatabase()
  persistStore(memoryStore)
  return memoryStore
}

function persistStore(db: MockDatabase): void {
  memoryStore = db
  if (typeof window === 'undefined') return
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db))
  } catch {
    // Ignore storage quota errors in mock mode.
  }
}

function delay(ms = 220): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

function maybeThrowSimulatedError(): void {
  if (typeof window === 'undefined') return
  if (window.localStorage.getItem('english-practice:simulate-error') === '1') {
    throw new ApiError(
      'MOCK_NETWORK_ERROR',
      'Simulated API error for testing retry states. Clear localStorage key "english-practice:simulate-error" to restore.',
      503,
    )
  }
}

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8)
  return `${prefix}-${Date.now().toString(36)}-${rand}`
}

/**
 * Deterministic FSRS-like scheduler step in the mock backend.
 * The frontend never computes due dates; it only displays `next_due_at`.
 */
function computeNextFsrsState(
  prev: FsrsState,
  rating: ReviewRating,
  now: Date,
): FsrsState {
  const multipliers: Record<ReviewRating, number> = {
    again: 0.2,
    hard: 1.2,
    good: 2.3,
    easy: 3.4,
  }

  const nextStability =
    rating === 'again'
      ? Math.max(0.5, Number((prev.stability * 0.4).toFixed(2)))
      : Number(
          Math.max(1, prev.stability * multipliers[rating]).toFixed(2),
        )

  const difficultyDelta: Record<ReviewRating, number> = {
    again: 0.7,
    hard: 0.25,
    good: -0.1,
    easy: -0.45,
  }

  const nextDifficulty = Number(
    Math.min(10, Math.max(1, prev.difficulty + difficultyDelta[rating])).toFixed(
      2,
    ),
  )

  const offsetMs =
    rating === 'again'
      ? 10 * 60 * 1000 // 10 minutes
      : Math.round(nextStability * 24 * 60 * 60 * 1000)

  const dueDate = new Date(now.getTime() + offsetMs)

  return {
    stability: nextStability,
    difficulty: nextDifficulty,
    reps: prev.reps + 1,
    lapses: rating === 'again' ? prev.lapses + 1 : prev.lapses,
    state:
      rating === 'again'
        ? 'relearning'
        : prev.reps === 0 && rating === 'hard'
          ? 'learning'
          : 'review',
    last_review_at: now.toISOString(),
    due_at: dueDate.toISOString(),
  }
}

export async function mockGrammarTree(
  input: GrammarTreeRequest,
): Promise<GrammarTreeResponse> {
  await delay(260)
  maybeThrowSimulatedError()

  const sentence = normalizeSentence(input.sentence)
  if (!sentence) {
    throw new ApiError('INVALID_INPUT', 'Please enter a sentence first.', 400)
  }

  if (isHeroSentence(sentence)) {
    return input.tree_type === 'dependency'
      ? buildHeroDependencyTree(input.language)
      : buildHeroConstituencyTree(input.language)
  }

  if (input.tree_type === 'dependency') {
    throw new ApiError(
      'DEPENDENCY_UNAVAILABLE',
      input.language === 'id'
        ? 'Tampilan dependensi belum tersedia untuk kalimat kustom di mode mock. Gunakan tab Constituency untuk tampilan struktur kalimat sederhana.'
        : 'Dependency view is unavailable for custom sentences in mock mode. Switch to the Constituency tab for the simplified sentence structure view.',
      422,
    )
  }

  const knownPracticeTree = buildPracticeSentenceTreeIfKnown(
    sentence,
    input.language,
  )
  if (knownPracticeTree) {
    return knownPracticeTree
  }

  return buildFallbackStructureTree(sentence, input.language)
}

export async function mockCorrectGrammar(
  input: CorrectGrammarRequest,
): Promise<JournalEntry> {
  await delay(300)
  maybeThrowSimulatedError()

  const built = buildJournalCorrection(input.text, input.language)
  const now = new Date().toISOString()
  const entry: JournalEntry = {
    ...built,
    id: makeId('je'),
    created_at: now,
  }

  const db = loadStore()
  db.journalEntries = [entry, ...db.journalEntries]

  // Record recurring error patterns from corrections
  for (const item of entry.corrections) {
    const existing = db.errorPatterns.find(
      (p) =>
        p.concept.toLowerCase() === item.concept.toLowerCase() &&
        p.category === item.category,
    )
    const example = {
      original: item.original,
      corrected: item.corrected,
      explanation_id: item.explanation,
      explanation_en: item.explanation,
      seen_at: now,
    }
    if (existing) {
      existing.count += 1
      existing.last_seen_at = now
      existing.examples = [example, ...existing.examples].slice(0, 6)
    } else {
      db.errorPatterns.push({
        id: makeId('err'),
        category: item.category,
        concept: item.concept,
        count: 1,
        first_seen_at: now,
        last_seen_at: now,
        examples: [example],
      })
    }
  }

  db.errorPatterns.sort(
    (a, b) =>
      b.count - a.count ||
      new Date(b.last_seen_at).getTime() - new Date(a.last_seen_at).getTime(),
  )
  persistStore(db)
  return entry
}

export async function mockGetJournalEntries(): Promise<JournalListResponse> {
  await delay(160)
  maybeThrowSimulatedError()
  const db = loadStore()
  return { entries: [...db.journalEntries] }
}

export async function mockDeleteJournalEntry(
  id: string,
): Promise<DeleteResponse> {
  await delay(140)
  maybeThrowSimulatedError()
  const db = loadStore()
  db.journalEntries = db.journalEntries.filter((e) => e.id !== id)
  persistStore(db)
  return { deleted: true, id }
}

export async function mockGrammarAnalyze(
  input: GrammarAnalyzeRequest,
): Promise<GrammarAnalysisResponse> {
  await delay(260)
  maybeThrowSimulatedError()
  return buildGrammarAnalysis(input.sentence, input.language)
}

export async function mockSentenceMiningAnalyze(
  input: SentenceMiningAnalyzeRequest,
): Promise<SentenceMiningAnalyzeResponse> {
  await delay(280)
  maybeThrowSimulatedError()
  const sentence = normalizeSentence(input.sentence)
  return {
    sentence,
    suggestions: buildMiningSuggestions(sentence, input.language),
  }
}

export async function mockGetLearningItems(): Promise<LearningItemListResponse> {
  await delay(170)
  maybeThrowSimulatedError()
  const db = loadStore()
  return { items: [...db.learningItems] }
}

export async function mockCreateLearningItem(
  input: CreateLearningItemInput,
): Promise<LearningItem> {
  await delay(200)
  maybeThrowSimulatedError()
  const db = loadStore()
  const now = new Date().toISOString()

  const created: LearningItem = {
    id: makeId('li'),
    item_type: input.item_type,
    source_text: input.source_text.trim(),
    target_text: input.target_text.trim(),
    context: input.context.trim(),
    example: input.example?.trim() || undefined,
    explanation: input.explanation.trim(),
    source_title: input.source_title?.trim() || null,
    source_url: input.source_url?.trim() || null,
    cefr_estimate: input.cefr_estimate ?? null,
    created_at: now,
    updated_at: now,
  }

  db.learningItems = [created, ...db.learningItems]

  // Schedule a new due review item for the saved learning item
  const format =
    created.item_type === 'grammar_pattern'
      ? 'pattern_production'
      : created.item_type === 'word'
        ? 'meaning_recall'
        : created.item_type === 'phrase'
          ? 'phrase_completion'
          : 'cloze'

  const excerpt =
    format === 'cloze' || format === 'phrase_completion'
      ? created.context.replace(created.source_text, '_____')
      : created.source_text

  const newReview: StoredReviewRecord = {
    item: {
      id: makeId('rev'),
      learning_item_id: created.id,
      format,
      item_type: created.item_type,
      prompt:
        format === 'pattern_production'
          ? 'Write a sentence using this saved pattern.'
          : format === 'meaning_recall'
            ? 'Recall the meaning of this saved expression in context.'
            : 'Recall the missing expression from your saved sentence.',
      focus_excerpt:
        excerpt === created.context
          ? `${created.source_text} — "${created.context}"`
          : excerpt,
      hint_id: `Konteks: ${created.context}`,
      hint_en: `Context: ${created.context}`,
      answer:
        format === 'meaning_recall'
          ? created.target_text
          : `${created.source_text} — ${created.target_text}`,
      explanation_id: created.explanation,
      explanation_en: created.explanation,
      source_title: created.source_title,
      due_at: now,
      review_count: 0,
    },
    scheduler_state: {
      stability: 1,
      difficulty: 5,
      reps: 0,
      lapses: 0,
      state: 'new',
      last_review_at: null,
      due_at: now,
    },
  }

  db.reviewRecords = [newReview, ...db.reviewRecords]
  persistStore(db)
  return created
}

export async function mockDeleteLearningItem(
  id: string,
): Promise<DeleteResponse> {
  await delay(150)
  maybeThrowSimulatedError()
  const db = loadStore()
  db.learningItems = db.learningItems.filter((item) => item.id !== id)
  db.reviewRecords = db.reviewRecords.filter(
    (r) => r.item.learning_item_id !== id,
  )
  persistStore(db)
  return { deleted: true, id }
}

export async function mockGetDueReviews(): Promise<DueReviewsResponse> {
  await delay(180)
  maybeThrowSimulatedError()
  const db = loadStore()
  const now = Date.now()
  const due = db.reviewRecords
    .filter((rec) => new Date(rec.scheduler_state.due_at).getTime() <= now)
    .map((rec) => ({
      ...rec.item,
      due_at: rec.scheduler_state.due_at,
      review_count: rec.scheduler_state.reps,
    }))

  return {
    due_count: due.length,
    items: due,
  }
}

export async function mockGradeReview(
  id: string,
  rating: ReviewRating,
): Promise<GradeReviewResponse> {
  await delay(190)
  maybeThrowSimulatedError()
  const db = loadStore()
  const record = db.reviewRecords.find((r) => r.item.id === id)
  if (!record) {
    throw new ApiError('REVIEW_NOT_FOUND', 'Review item was not found.', 404)
  }

  const now = new Date()
  const nextState = computeNextFsrsState(record.scheduler_state, rating, now)
  record.scheduler_state = nextState
  record.item.due_at = nextState.due_at
  record.item.review_count = nextState.reps
  persistStore(db)

  return {
    review_id: id,
    rating,
    next_due_at: nextState.due_at,
    scheduler_state: nextState,
  }
}

export async function mockGetProgressErrors(): Promise<ProgressErrorsResponse> {
  await delay(170)
  maybeThrowSimulatedError()
  const db = loadStore()
  const sorted = [...db.errorPatterns].sort(
    (a, b) =>
      b.count - a.count ||
      new Date(b.last_seen_at).getTime() - new Date(a.last_seen_at).getTime(),
  )
  const total = sorted.reduce((sum, item) => sum + item.count, 0)
  return {
    total_occurrences: total,
    errors: sorted,
  }
}

function normalizeSpanAnswer(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[.,!?;:]+/g, '')
    .replace(/\s+/g, ' ')
}

export async function mockGetPracticeExercises(
  language: ExplanationLanguage,
): Promise<GrammarPracticeListResponse> {
  await delay(180)
  maybeThrowSimulatedError()
  return {
    exercises: getPracticeExercises(language),
  }
}

export async function mockCheckPracticeSpans(
  input: CheckPracticeSpansRequest,
): Promise<CheckPracticeResponse> {
  await delay(200)
  maybeThrowSimulatedError()

  const exercises = getPracticeExercises(input.language)
  const exercise = exercises.find((e) => e.id === input.exercise_id)
  if (!exercise) {
    throw new ApiError(
      'EXERCISE_NOT_FOUND',
      'Practice exercise was not found.',
      404,
    )
  }

  const results = exercise.span_tasks.map((task) => {
    const rawUser = input.answers[task.id] ?? ''
    const userNorm = normalizeSpanAnswer(rawUser)
    const expectedNorm = normalizeSpanAnswer(task.expected_text)
    const hint = input.language === 'id' ? task.hint_id : task.hint_en
    const explanation =
      input.language === 'id' ? task.explanation_id : task.explanation_en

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

  const summary = allCorrect
    ? input.language === 'id'
      ? 'Semua peran kalimat sudah kamu bedah dengan tepat.'
      : 'You marked every grammatical role accurately.'
    : input.language === 'id'
      ? `${correctCount} dari ${totalCount} peran sudah tepat. Baca petunjuk untuk bagian lainnya lalu coba sesuaikan lagi.`
      : `${correctCount} of ${totalCount} roles match. Use the hints below to adjust the remaining spans.`

  return {
    exercise_id: exercise.id,
    all_correct: allCorrect,
    correct_count: correctCount,
    total_count: totalCount,
    summary,
    results,
  }
}

export async function mockCheckPracticeTree(
  input: CheckPracticeTreeRequest,
): Promise<CheckPracticeResponse> {
  await delay(200)
  maybeThrowSimulatedError()

  const exercises = getPracticeExercises(input.language)
  const exercise = exercises.find((e) => e.id === input.exercise_id)
  if (!exercise) {
    throw new ApiError(
      'EXERCISE_NOT_FOUND',
      'Practice exercise was not found.',
      404,
    )
  }

  const results = exercise.tree_blanks.map((blank) => {
    const rawUser = (input.answers[blank.id] ?? '').trim()
    const hint = input.language === 'id' ? blank.hint_id : blank.hint_en
    const explanation =
      input.language === 'id' ? blank.explanation_id : blank.explanation_en

    if (!rawUser) {
      return {
        id: blank.id,
        status: 'empty' as const,
        expected: blank.expected,
        hint,
        explanation,
      }
    }

    const isExact = rawUser === blank.expected
    return {
      id: blank.id,
      status: isExact ? ('correct' as const) : ('incorrect' as const),
      expected: blank.expected,
      hint,
      explanation,
    }
  })

  const correctCount = results.filter((r) => r.status === 'correct').length
  const totalCount = results.length
  const allCorrect = correctCount === totalCount

  const summary = allCorrect
    ? input.language === 'id'
      ? 'Seluruh cabang pohon sudah terisi dengan tepat.'
      : 'Every missing tree branch is complete and accurate.'
    : input.language === 'id'
      ? `${correctCount} dari ${totalCount} cabang sudah tepat. Gunakan petunjuk di tiap simpul yang masih keliru.`
      : `${correctCount} of ${totalCount} branches are right. Check the hints on the remaining nodes and try again.`

  return {
    exercise_id: exercise.id,
    all_correct: allCorrect,
    correct_count: correctCount,
    total_count: totalCount,
    summary,
    results,
  }
}
