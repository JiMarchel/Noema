import {
  boolean,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import type {
  CorrectionItem,
  ErrorExample,
  GrammarAnalysisResponse,
  GrammarTreeResponse,
} from '#/lib/api/schemas'

export const DEFAULT_USER_ID = 'local-learner'

export interface StoredFsrsCard {
  due: string
  stability: number
  difficulty: number
  scheduled_days: number
  reps: number
  lapses: number
  learning_steps: number
  state: number
  last_review?: string
}

export const learningItems = pgTable(
  'learning_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id').notNull().default(DEFAULT_USER_ID),
    itemType: text('item_type').notNull(), // word | phrase | sentence | grammar_pattern
    sourceText: text('source_text').notNull(),
    targetText: text('target_text').notNull(),
    context: text('context').notNull(),
    example: text('example'),
    explanation: text('explanation').notNull(),
    sourceTitle: text('source_title'),
    sourceUrl: text('source_url'),
    cefrEstimate: text('cefr_estimate'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('learning_items_user_created_idx').on(table.userId, table.createdAt),
  ],
)

export const reviewStates = pgTable(
  'review_states',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id').notNull().default(DEFAULT_USER_ID),
    learningItemId: uuid('learning_item_id')
      .notNull()
      .references(() => learningItems.id, { onDelete: 'cascade' }),
    format: text('format').notNull(), // cloze | meaning_recall | phrase_completion | pattern_production
    prompt: text('prompt').notNull(),
    focusExcerpt: text('focus_excerpt').notNull(),
    hintId: text('hint_id').notNull(),
    hintEn: text('hint_en').notNull(),
    answer: text('answer').notNull(),
    explanationId: text('explanation_id').notNull(),
    explanationEn: text('explanation_en').notNull(),
    schedulerState: jsonb('scheduler_state').$type<StoredFsrsCard>().notNull(),
    dueAt: timestamp('due_at', { withTimezone: true }).notNull().defaultNow(),
    lastReviewAt: timestamp('last_review_at', { withTimezone: true }),
    reviewCount: integer('review_count').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('review_states_learning_item_idx').on(table.learningItemId),
    index('review_states_user_due_idx').on(table.userId, table.dueAt),
  ],
)

export const journalEntries = pgTable(
  'journal_entries',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id').notNull().default(DEFAULT_USER_ID),
    originalText: text('original_text').notNull(),
    correctedText: text('corrected_text').notNull(),
    isCorrect: boolean('is_correct').notNull().default(false),
    hint: text('hint').notNull(),
    summary: text('summary').notNull(),
    corrections: jsonb('corrections').$type<CorrectionItem[]>().notNull(),
    language: text('language').notNull().default('id'),
    modelProvider: text('model_provider'),
    modelName: text('model_name'),
    promptVersion: text('prompt_version'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('journal_entries_user_created_idx').on(table.userId, table.createdAt),
  ],
)

export const grammarAnalyses = pgTable(
  'grammar_analyses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id').notNull().default(DEFAULT_USER_ID),
    sentence: text('sentence').notNull(),
    language: text('language').notNull().default('id'),
    analysisJson: jsonb('analysis_json')
      .$type<GrammarAnalysisResponse>()
      .notNull(),
    modelProvider: text('model_provider'),
    modelName: text('model_name'),
    promptVersion: text('prompt_version'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('grammar_analyses_user_created_idx').on(
      table.userId,
      table.createdAt,
    ),
  ],
)

export const grammarTreeAnalyses = pgTable(
  'grammar_tree_analyses',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id').notNull().default(DEFAULT_USER_ID),
    sentence: text('sentence').notNull(),
    treeType: text('tree_type').notNull(), // constituency | dependency
    language: text('language').notNull().default('id'),
    treeJson: jsonb('tree_json').$type<GrammarTreeResponse>().notNull(),
    confidence: text('confidence').notNull(),
    modelProvider: text('model_provider'),
    modelName: text('model_name'),
    promptVersion: text('prompt_version'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index('grammar_tree_user_created_idx').on(table.userId, table.createdAt),
  ],
)

export const userErrors = pgTable(
  'user_errors',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id').notNull().default(DEFAULT_USER_ID),
    errorCategory: text('error_category').notNull(), // grammar_error | unnatural | wrong_in_context
    concept: text('concept').notNull(),
    occurrenceCount: integer('occurrence_count').notNull().default(1),
    examples: jsonb('examples').$type<ErrorExample[]>().notNull(),
    firstSeenAt: timestamp('first_seen_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('user_errors_user_cat_concept_uidx').on(
      table.userId,
      table.errorCategory,
      table.concept,
    ),
    index('user_errors_user_count_idx').on(
      table.userId,
      table.occurrenceCount,
      table.lastSeenAt,
    ),
  ],
)

export const userAiSettings = pgTable(
  'user_ai_settings',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: text('user_id').notNull(),
    provider: text('provider').notNull(),
    model: text('model').notNull(),
    baseUrl: text('base_url').notNull(),
    encryptedApiKey: text('encrypted_api_key'),
    keyHint: text('key_hint'),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex('user_ai_settings_user_uidx').on(table.userId)],
)
