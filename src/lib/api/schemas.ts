import { z } from 'zod'

export const ExplanationLanguageSchema = z.enum(['id', 'en'])
export type ExplanationLanguage = z.infer<typeof ExplanationLanguageSchema>

export const ApiErrorEnvelopeSchema = z.object({
  error: z.object({
    code: z.string(),
    message: z.string(),
  }),
})
export type ApiErrorEnvelope = z.infer<typeof ApiErrorEnvelopeSchema>

export class ApiError extends Error {
  readonly code: string
  readonly status?: number

  constructor(code: string, message: string, status?: number) {
    super(message)
    this.name = 'ApiError'
    this.code = code
    this.status = status
  }
}

/* -------------------------------------------------------------------------- */
/* Grammar Tree — POST /api/grammar/tree                                      */
/* -------------------------------------------------------------------------- */

export interface GrammarNode {
  label: string
  function: string
  text: string
  explanation: string
  start?: number
  end?: number
  grammar_concept_id?: string
  children: GrammarNode[]
}

export const GrammarNodeSchema: z.ZodType<GrammarNode> = z.lazy(() =>
  z.object({
    label: z.string(),
    function: z.string(),
    text: z.string(),
    explanation: z.string(),
    start: z.number().int().nonnegative().optional(),
    end: z.number().int().nonnegative().optional(),
    grammar_concept_id: z.string().optional(),
    children: z.array(GrammarNodeSchema),
  }),
)

export const TreeTypeSchema = z.enum(['constituency', 'dependency'])
export type TreeType = z.infer<typeof TreeTypeSchema>

export const ConfidenceSchema = z.enum(['low', 'medium', 'high'])
export type ConfidenceLevel = z.infer<typeof ConfidenceSchema>

export const GrammarTreeRequestSchema = z.object({
  sentence: z.string().trim().min(1, 'Please enter a sentence to inspect.'),
  tree_type: TreeTypeSchema,
  language: ExplanationLanguageSchema,
})
export type GrammarTreeRequest = z.infer<typeof GrammarTreeRequestSchema>

export const GrammarTreeResponseSchema = z.object({
  sentence: z.string(),
  tree_type: TreeTypeSchema,
  confidence: ConfidenceSchema,
  notes: z.array(z.string()),
  root: GrammarNodeSchema,
})
export type GrammarTreeResponse = z.infer<typeof GrammarTreeResponseSchema>

/* -------------------------------------------------------------------------- */
/* Journal / Grammar Correction — POST /api/grammar/correct                   */
/* -------------------------------------------------------------------------- */

export const CorrectionCategorySchema = z.enum([
  'grammar_error',
  'unnatural',
  'wrong_in_context',
])
export type CorrectionCategory = z.infer<typeof CorrectionCategorySchema>

export const CorrectionItemSchema = z.object({
  id: z.string(),
  original: z.string(),
  corrected: z.string(),
  category: CorrectionCategorySchema,
  concept: z.string(),
  explanation: z.string(),
  alternative: z.string().optional(),
})
export type CorrectionItem = z.infer<typeof CorrectionItemSchema>

export const JournalEntrySchema = z.object({
  id: z.string(),
  original_text: z.string(),
  corrected_text: z.string(),
  is_correct: z.boolean(),
  hint: z.string(),
  summary: z.string(),
  corrections: z.array(CorrectionItemSchema),
  language: ExplanationLanguageSchema,
  created_at: z.string(),
})
export type JournalEntry = z.infer<typeof JournalEntrySchema>

export const CorrectGrammarRequestSchema = z.object({
  text: z.string().trim().min(1, 'Write at least one sentence first.'),
  language: ExplanationLanguageSchema,
})
export type CorrectGrammarRequest = z.infer<typeof CorrectGrammarRequestSchema>

export const JournalListResponseSchema = z.object({
  entries: z.array(JournalEntrySchema),
})
export type JournalListResponse = z.infer<typeof JournalListResponseSchema>

/* -------------------------------------------------------------------------- */
/* Grammar Analysis — POST /api/grammar/analyze                               */
/* -------------------------------------------------------------------------- */

export const GrammarAnalyzeRequestSchema = z.object({
  sentence: z.string().trim().min(1, 'Enter a sentence to analyze.'),
  language: ExplanationLanguageSchema,
})
export type GrammarAnalyzeRequest = z.infer<typeof GrammarAnalyzeRequestSchema>

export const GrammarClauseSchema = z.object({
  kind: z.string(),
  text: z.string(),
  explanation: z.string(),
})

export const GrammarRoleEntrySchema = z.object({
  role: z.string(),
  text: z.string(),
  explanation: z.string(),
})

export const GrammarPatternEntrySchema = z.object({
  pattern: z.string(),
  concept: z.string(),
  explanation: z.string(),
})

export const GrammarAnalysisResponseSchema = z.object({
  sentence: z.string(),
  meaning: z.string(),
  sentence_type: z.string(),
  sentence_type_note: z.string(),
  clauses: z.array(GrammarClauseSchema),
  roles: z.array(GrammarRoleEntrySchema),
  verb_system: z.object({
    tense: z.string(),
    aspect: z.string(),
    voice: z.string(),
    mood: z.string(),
    note: z.string(),
  }),
  patterns: z.array(GrammarPatternEntrySchema),
  alternate_readings: z.array(z.string()),
})
export type GrammarAnalysisResponse = z.infer<
  typeof GrammarAnalysisResponseSchema
>

/* -------------------------------------------------------------------------- */
/* Sentence Mining & Learning Items                                           */
/* -------------------------------------------------------------------------- */

export const LearningItemTypeSchema = z.enum([
  'word',
  'phrase',
  'sentence',
  'grammar_pattern',
])
export type LearningItemType = z.infer<typeof LearningItemTypeSchema>

export const CefrEstimateSchema = z.enum(['A2', 'B1', 'B2', 'C1'])
export type CefrEstimate = z.infer<typeof CefrEstimateSchema>

export const MiningSuggestionSchema = z.object({
  temp_id: z.string(),
  item_type: LearningItemTypeSchema,
  source_text: z.string(),
  target_text: z.string(),
  context: z.string(),
  example: z.string(),
  explanation: z.string(),
  cefr_estimate: CefrEstimateSchema,
})
export type MiningSuggestion = z.infer<typeof MiningSuggestionSchema>

export const SentenceMiningAnalyzeRequestSchema = z.object({
  sentence: z.string().trim().min(1, 'Select or enter a sentence first.'),
  context: z.string().optional(),
  language: ExplanationLanguageSchema,
})
export type SentenceMiningAnalyzeRequest = z.infer<
  typeof SentenceMiningAnalyzeRequestSchema
>

export const SentenceMiningAnalyzeResponseSchema = z.object({
  sentence: z.string(),
  suggestions: z.array(MiningSuggestionSchema),
})
export type SentenceMiningAnalyzeResponse = z.infer<
  typeof SentenceMiningAnalyzeResponseSchema
>

export const LearningItemSchema = z.object({
  id: z.string(),
  item_type: LearningItemTypeSchema,
  source_text: z.string(),
  target_text: z.string(),
  context: z.string(),
  example: z.string().optional(),
  explanation: z.string(),
  source_title: z.string().nullable(),
  source_url: z.string().nullable(),
  cefr_estimate: CefrEstimateSchema.nullable(),
  created_at: z.string(),
  updated_at: z.string(),
})
export type LearningItem = z.infer<typeof LearningItemSchema>

export const CreateLearningItemInputSchema = z.object({
  item_type: LearningItemTypeSchema,
  source_text: z.string().trim().min(1, 'Source text is required.'),
  target_text: z.string().trim().min(1, 'Meaning or target text is required.'),
  context: z.string().trim().min(1, 'Context sentence is required.'),
  example: z.string().optional(),
  explanation: z.string().trim().min(1, 'Explanation is required.'),
  source_title: z.string().nullable().optional(),
  source_url: z.string().nullable().optional(),
  cefr_estimate: CefrEstimateSchema.nullable().optional(),
})
export type CreateLearningItemInput = z.infer<
  typeof CreateLearningItemInputSchema
>

export const LearningItemListResponseSchema = z.object({
  items: z.array(LearningItemSchema),
})
export type LearningItemListResponse = z.infer<
  typeof LearningItemListResponseSchema
>

/* -------------------------------------------------------------------------- */
/* Reviews — GET /api/reviews/due, POST /api/reviews/:id/grade                */
/* -------------------------------------------------------------------------- */

export const ReviewFormatSchema = z.enum([
  'cloze',
  'meaning_recall',
  'phrase_completion',
  'pattern_production',
])
export type ReviewFormat = z.infer<typeof ReviewFormatSchema>

export const ReviewRatingSchema = z.enum(['again', 'hard', 'good', 'easy'])
export type ReviewRating = z.infer<typeof ReviewRatingSchema>

export const FsrsStateSchema = z.object({
  stability: z.number(),
  difficulty: z.number(),
  reps: z.number().int().nonnegative(),
  lapses: z.number().int().nonnegative(),
  state: z.enum(['new', 'learning', 'review', 'relearning']),
  last_review_at: z.string().nullable(),
  due_at: z.string(),
})
export type FsrsState = z.infer<typeof FsrsStateSchema>

export const DueReviewItemSchema = z.object({
  id: z.string(),
  learning_item_id: z.string(),
  format: ReviewFormatSchema,
  item_type: LearningItemTypeSchema,
  prompt: z.string(),
  focus_excerpt: z.string(),
  hint_id: z.string(),
  hint_en: z.string(),
  answer: z.string(),
  explanation_id: z.string(),
  explanation_en: z.string(),
  source_title: z.string().nullable(),
  due_at: z.string(),
  review_count: z.number().int().nonnegative(),
})
export type DueReviewItem = z.infer<typeof DueReviewItemSchema>

export const DueReviewsResponseSchema = z.object({
  due_count: z.number().int().nonnegative(),
  items: z.array(DueReviewItemSchema),
})
export type DueReviewsResponse = z.infer<typeof DueReviewsResponseSchema>

export const GradeReviewRequestSchema = z.object({
  rating: ReviewRatingSchema,
})
export type GradeReviewRequest = z.infer<typeof GradeReviewRequestSchema>

export const GradeReviewResponseSchema = z.object({
  review_id: z.string(),
  rating: ReviewRatingSchema,
  next_due_at: z.string(),
  scheduler_state: FsrsStateSchema,
})
export type GradeReviewResponse = z.infer<typeof GradeReviewResponseSchema>

/* -------------------------------------------------------------------------- */
/* Progress / Error Tracking — GET /api/progress/errors                       */
/* -------------------------------------------------------------------------- */

export const ErrorExampleSchema = z.object({
  original: z.string(),
  corrected: z.string(),
  explanation_id: z.string(),
  explanation_en: z.string(),
  seen_at: z.string(),
})
export type ErrorExample = z.infer<typeof ErrorExampleSchema>

export const ErrorPatternSchema = z.object({
  id: z.string(),
  category: CorrectionCategorySchema,
  concept: z.string(),
  count: z.number().int().positive(),
  first_seen_at: z.string(),
  last_seen_at: z.string(),
  examples: z.array(ErrorExampleSchema),
})
export type ErrorPattern = z.infer<typeof ErrorPatternSchema>

export const ProgressErrorsResponseSchema = z.object({
  total_occurrences: z.number().int().nonnegative(),
  errors: z.array(ErrorPatternSchema),
})
export type ProgressErrorsResponse = z.infer<
  typeof ProgressErrorsResponseSchema
>

export const DeleteResponseSchema = z.object({
  deleted: z.boolean(),
  id: z.string(),
})
export type DeleteResponse = z.infer<typeof DeleteResponseSchema>

/* -------------------------------------------------------------------------- */
/* Grammar Tree Practice — GET /api/grammar/practice, check-spans, check-tree */
/* -------------------------------------------------------------------------- */

export const PracticeRoleKindSchema = z.enum([
  'subject',
  'predicate',
  'object',
  'modifier',
])
export type PracticeRoleKind = z.infer<typeof PracticeRoleKindSchema>

export const PracticeSpanTaskSchema = z.object({
  id: z.string(),
  role_kind: PracticeRoleKindSchema,
  role_label: z.string(),
  prompt_id: z.string(),
  prompt_en: z.string(),
  expected_text: z.string(),
  hint_id: z.string(),
  hint_en: z.string(),
  explanation_id: z.string(),
  explanation_en: z.string(),
})
export type PracticeSpanTask = z.infer<typeof PracticeSpanTaskSchema>

export const PracticeTreeBlankSchema = z.object({
  id: z.string(),
  node_path: z.string(),
  blank_kind: z.enum(['label_and_function', 'text']),
  prompt_id: z.string(),
  prompt_en: z.string(),
  options: z.array(z.string()),
  expected: z.string(),
  hint_id: z.string(),
  hint_en: z.string(),
  explanation_id: z.string(),
  explanation_en: z.string(),
})
export type PracticeTreeBlank = z.infer<typeof PracticeTreeBlankSchema>

export const GrammarPracticeExerciseSchema = z.object({
  id: z.string(),
  sentence: z.string(),
  cefr_estimate: CefrEstimateSchema,
  focus_topic_id: z.string(),
  focus_topic_en: z.string(),
  span_tasks: z.array(PracticeSpanTaskSchema),
  tree_root: GrammarNodeSchema,
  tree_blanks: z.array(PracticeTreeBlankSchema),
})
export type GrammarPracticeExercise = z.infer<
  typeof GrammarPracticeExerciseSchema
>

export const GrammarPracticeListResponseSchema = z.object({
  exercises: z.array(GrammarPracticeExerciseSchema),
})
export type GrammarPracticeListResponse = z.infer<
  typeof GrammarPracticeListResponseSchema
>

export const CheckPracticeSpansRequestSchema = z.object({
  exercise_id: z.string(),
  language: ExplanationLanguageSchema,
  answers: z.record(z.string(), z.string()),
})
export type CheckPracticeSpansRequest = z.infer<
  typeof CheckPracticeSpansRequestSchema
>

export const PracticeItemFeedbackSchema = z.object({
  id: z.string(),
  status: z.enum(['correct', 'partial', 'incorrect', 'empty']),
  expected: z.string(),
  hint: z.string(),
  explanation: z.string(),
})
export type PracticeItemFeedback = z.infer<typeof PracticeItemFeedbackSchema>

export const CheckPracticeResponseSchema = z.object({
  exercise_id: z.string(),
  all_correct: z.boolean(),
  correct_count: z.number().int().nonnegative(),
  total_count: z.number().int().positive(),
  summary: z.string(),
  results: z.array(PracticeItemFeedbackSchema),
})
export type CheckPracticeResponse = z.infer<typeof CheckPracticeResponseSchema>

export const CheckPracticeTreeRequestSchema = z.object({
  exercise_id: z.string(),
  language: ExplanationLanguageSchema,
  answers: z.record(z.string(), z.string()),
})
export type CheckPracticeTreeRequest = z.infer<
  typeof CheckPracticeTreeRequestSchema
>

export const PracticeTopicSchema = z.enum([
  'random',
  'relative_clause',
  'adverbial_clause',
  'passive_voice',
  'conditional',
  'noun_clause',
  'infinitive_gerund',
])
export type PracticeTopic = z.infer<typeof PracticeTopicSchema>

export const GeneratePracticeRequestSchema = z.object({
  language: ExplanationLanguageSchema,
  cefr: CefrEstimateSchema.default('B1'),
  topic: PracticeTopicSchema.default('random'),
  custom_sentence: z.string().trim().optional(),
})
export type GeneratePracticeRequest = z.infer<
  typeof GeneratePracticeRequestSchema
>
