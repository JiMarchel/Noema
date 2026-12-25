import { useEffect, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { z } from 'zod'
import {
  CheckCircle2,
  Eye,
  GitFork,
  Lightbulb,
  Trash2,
} from 'lucide-react'
import {
  JOURNAL_STARTER_PROMPTS,
  deleteJournalEntry,
  extractApiError,
  fetchJournalEntries,
  queryKeys,
  submitJournalCorrection
  
  
} from '#/lib/api'
import type {CorrectionCategory, JournalEntry} from '#/lib/api';
import { formatRelativeDate } from '#/lib/format'
import { usePreferences } from '#/lib/preferences'
import { Button } from '#/components/ui/button'
import { Textarea } from '#/components/ui/textarea'
import {
  AiNotice,
  DESK_EASE,
  EmptyState,
  ErrorState,
  LoadingState,
  PageFrame,
  PageHeader,
} from '#/components/shared/StateViews'
import { cn } from '#/lib/utils'
import { buildPageHead } from '#/lib/seo'

const JournalSearchSchema = z.object({
  text: z.string().optional(),
})

export const Route = createFileRoute('/journal')({
  head: () =>
    buildPageHead({
      title: 'English Journal — Writing Practice with Hints',
      description:
        'Write English sentences or short paragraphs and get tutor hints first, side-by-side corrections, and clear explanations in Bahasa Indonesia or English.',
      path: '/journal',
    }),
  validateSearch: (search) => JournalSearchSchema.parse(search),
  component: JournalPage,
})

function getCategoryMeta(category: CorrectionCategory): {
  label: string
  color: string
  bg: string
} {
  switch (category) {
    case 'grammar_error':
      return {
        label: 'Grammar error',
        color: 'var(--tone-error)',
        bg: 'var(--tone-error-bg)',
      }
    case 'unnatural':
      return {
        label: 'Unnatural phrasing',
        color: 'var(--tone-unnatural)',
        bg: 'var(--tone-unnatural-bg)',
      }
    case 'wrong_in_context':
      return {
        label: 'Wrong in context',
        color: 'var(--tone-context)',
        bg: 'var(--tone-context-bg)',
      }
  }
}

function JournalPage() {
  const { text: initialText } = Route.useSearch()
  const { language } = usePreferences()
  const queryClient = useQueryClient()

  const [draft, setDraft] = useState(initialText ?? '')
  const [activeEntry, setActiveEntry] = useState<JournalEntry | null>(null)
  const [stage, setStage] = useState<'prompt' | 'hint' | 'revealed'>('prompt')

  useEffect(() => {
    if (initialText) {
      setDraft(initialText)
    }
  }, [initialText])

  const historyQuery = useQuery({
    queryKey: queryKeys.journalEntries,
    queryFn: fetchJournalEntries,
  })

  const checkMutation = useMutation({
    mutationFn: (text: string) =>
      submitJournalCorrection({ text, language }),
    onSuccess: (entry) => {
      setActiveEntry(entry)
      setStage(entry.is_correct ? 'revealed' : 'prompt')
      void queryClient.invalidateQueries({ queryKey: queryKeys.journalEntries })
      void queryClient.invalidateQueries({ queryKey: queryKeys.progressErrors })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteJournalEntry(id),
    onSuccess: (_, id) => {
      if (activeEntry?.id === id) {
        setActiveEntry(null)
      }
      void queryClient.invalidateQueries({ queryKey: queryKeys.journalEntries })
    },
  })

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const trimmed = draft.trim()
    if (!trimmed) return
    checkMutation.mutate(trimmed)
  }

  function handleOpenHistoryEntry(entry: JournalEntry) {
    setActiveEntry(entry)
    setStage('revealed')
    setDraft(entry.original_text)
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' })
    }
  }

  const checkError = checkMutation.isError
    ? extractApiError(checkMutation.error)
    : null

  return (
    <PageFrame>
      <PageHeader
        title="Journal"
        description={
          language === 'id'
            ? 'Tulis satu kalimat atau paragraf pendek. Minta petunjuk dulu sebelum membuka koreksi agar kamu berlatih menemukan polanya sendiri.'
            : 'Write a sentence or short paragraph. Ask for a hint before revealing edits so you practice spotting patterns yourself.'
        }
      />

      {/* Writing Area */}
      <section aria-label="Journal editor" className="mb-10 space-y-4">
        <form onSubmit={handleSubmit} className="space-y-3">
          <label
            htmlFor="journal-textarea"
            className="block text-sm font-medium text-foreground"
          >
            Your writing
          </label>
          <Textarea
            id="journal-textarea"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={4}
            placeholder={
              language === 'id'
                ? 'Tulis catatan singkat dalam bahasa Inggris di sini…'
                : 'Write a sentence or short paragraph in English…'
            }
            className="font-reading min-h-32 bg-surface px-4 py-3 text-xl leading-relaxed"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <AiNotice language={language} />
            <Button
              type="submit"
              disabled={!draft.trim() || checkMutation.isPending}
            >
              {checkMutation.isPending ? 'Checking writing…' : 'Check writing'}
            </Button>
          </div>
        </form>

        {/* Starter Examples */}
        <div className="flex flex-wrap items-center gap-2 pt-1 text-sm">
          <span className="text-muted-foreground">Try an example:</span>
          {JOURNAL_STARTER_PROMPTS.map((sample) => (
            <button
              key={sample.label}
              type="button"
              onClick={() => {
                setDraft(sample.text)
                setActiveEntry(null)
              }}
              className="rounded border border-border bg-surface px-2.5 py-1 text-sm text-foreground transition-colors hover:bg-accent"
            >
              {sample.label}
            </button>
          ))}
        </div>
      </section>

      {/* Feedback Result Area */}
      {checkMutation.isPending ? (
        <div className="mb-10">
          <LoadingState label="Reading your draft carefully…" lines={4} />
        </div>
      ) : checkError ? (
        <div className="mb-10">
          <ErrorState
            code={checkError.code}
            message={checkError.message}
            onRetry={() => {
              if (draft.trim()) checkMutation.mutate(draft.trim())
            }}
          />
        </div>
      ) : activeEntry ? (
        <section
          aria-label="Tutor feedback"
          className="mb-12 rounded-lg border border-border bg-surface p-6 sm:p-8"
        >
          <AnimatePresence mode="wait">
            {activeEntry.is_correct ? (
              <motion.div
                key={`${activeEntry.id}-correct`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.24, ease: DESK_EASE }}
                className="space-y-4"
              >
                <div className="flex items-start gap-3">
                  <CheckCircle2
                    className="mt-1 size-5 shrink-0 text-primary"
                    aria-hidden="true"
                  />
                  <div className="space-y-1.5">
                    <h2 className="font-reading text-2xl font-medium text-foreground">
                      Already accurate and natural
                    </h2>
                    <p className="text-base text-muted-foreground">
                      {activeEntry.summary}
                    </p>
                  </div>
                </div>
                <p className="font-reading border-t border-border pt-4 text-2xl leading-relaxed text-foreground">
                  {activeEntry.original_text}
                </p>
                <div className="pt-1">
                  <Link
                    to="/grammar-tree"
                    search={{ sentence: activeEntry.original_text }}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-primary no-underline hover:underline"
                  >
                    <GitFork className="size-3.5" />
                    Inspect structure in Grammar Tree
                  </Link>
                </div>
              </motion.div>
            ) : stage !== 'revealed' ? (
              <motion.div
                key={`${activeEntry.id}-${stage}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.24, ease: DESK_EASE }}
                className="space-y-5"
              >
                <div className="space-y-1.5">
                  <h2 className="font-reading text-2xl font-medium text-foreground">
                    Found {activeEntry.corrections.length}{' '}
                    {activeEntry.corrections.length === 1
                      ? 'point to refine'
                      : 'points to refine'}
                  </h2>
                  <p className="text-base text-muted-foreground">
                    {language === 'id'
                      ? 'Coba lihat petunjuk dulu dan sunting ulang tulisanmu, atau langsung buka koreksinya.'
                      : 'Try taking a hint and revising your draft above first, or reveal the full explanation when ready.'}
                  </p>
                </div>

                {stage === 'hint' ? (
                  <motion.div
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.22, ease: DESK_EASE }}
                    className="rounded-md border border-border bg-background p-4"
                  >
                    <div className="mb-1.5 flex items-center gap-2 text-sm font-medium text-primary">
                      <Lightbulb className="size-4" aria-hidden="true" />
                      <span>Tutor hint</span>
                    </div>
                    <p className="text-base leading-relaxed text-foreground">
                      {activeEntry.hint}
                    </p>
                  </motion.div>
                ) : null}

                <div className="flex flex-wrap gap-3">
                  {stage === 'prompt' ? (
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => setStage('hint')}
                    >
                      <Lightbulb className="size-4" />
                      Give me a hint
                    </Button>
                  ) : null}
                  <Button
                    type="button"
                    onClick={() => setStage('revealed')}
                  >
                    <Eye className="size-4" />
                    Reveal corrections
                  </Button>
                </div>
              </motion.div>
            ) : (
              <motion.div
                key={`${activeEntry.id}-revealed`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.26, ease: DESK_EASE }}
                className="space-y-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h2 className="font-reading text-2xl font-medium text-foreground">
                      Side-by-side comparison
                    </h2>
                    <p className="text-base text-muted-foreground">
                      {activeEntry.summary}
                    </p>
                  </div>
                  <Link
                    to="/grammar-tree"
                    search={{ sentence: activeEntry.corrected_text }}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-primary no-underline hover:underline"
                  >
                    <GitFork className="size-3.5" />
                    Open corrected in Grammar Tree
                  </Link>
                </div>

                {/* Original beside Corrected */}
                <div className="grid gap-6 border-y border-border py-5 md:grid-cols-2 md:divide-x md:divide-border">
                  <div className="space-y-2 md:pr-6">
                    <p className="text-sm font-medium text-muted-foreground">
                      Your original
                    </p>
                    <p className="font-reading text-xl leading-relaxed text-foreground/85">
                      {activeEntry.original_text}
                    </p>
                  </div>
                  <div className="space-y-2 md:pl-6">
                    <p className="text-sm font-medium text-primary">
                      Suggested version
                    </p>
                    <p className="font-reading text-xl leading-relaxed text-foreground">
                      {activeEntry.corrected_text}
                    </p>
                  </div>
                </div>

                {/* Per-correction explanations */}
                <div className="space-y-4">
                  <h3 className="font-sans text-sm font-medium text-muted-foreground">
                    Why each change helps
                  </h3>
                  <ul className="divide-y divide-border">
                    {activeEntry.corrections.map((item) => {
                      const cat = getCategoryMeta(item.category)
                      return (
                        <li
                          key={item.id}
                          className="space-y-2.5 py-4 first:pt-0 last:pb-0"
                        >
                          <div className="flex flex-wrap items-center gap-2.5">
                            <span
                              className="inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-xs font-medium"
                              style={{
                                color: cat.color,
                                backgroundColor: cat.bg,
                              }}
                            >
                              <span
                                className="size-1.5 rounded-full"
                                style={{ backgroundColor: cat.color }}
                                aria-hidden="true"
                              />
                              {cat.label}
                            </span>
                            <span className="text-sm font-medium text-foreground">
                              {item.concept}
                            </span>
                          </div>

                          <p className="font-reading text-lg text-foreground">
                            <span className="line-through opacity-65">
                              {item.original}
                            </span>
                            <span className="mx-2 text-muted-foreground">→</span>
                            <span className="font-medium text-primary">
                              {item.corrected}
                            </span>
                          </p>

                          <p className="text-base leading-relaxed text-muted-foreground">
                            {item.explanation}
                          </p>

                          {item.alternative ? (
                            <p className="text-sm text-muted-foreground">
                              Alternative phrasing:{' '}
                              <span className="font-reading text-base text-foreground">
                                “{item.alternative}”
                              </span>
                            </p>
                          ) : null}
                        </li>
                      )
                    })}
                  </ul>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </section>
      ) : null}

      {/* Entry History */}
      <section aria-label="Journal history" className="space-y-4">
        <div className="flex items-baseline justify-between border-b border-border pb-3">
          <h2 className="font-reading text-2xl font-medium text-foreground">
            Entry history
          </h2>
          {historyQuery.data ? (
            <span className="text-sm text-muted-foreground">
              {historyQuery.data.entries.length} saved
            </span>
          ) : null}
        </div>

        {historyQuery.isLoading ? (
          <LoadingState label="Loading past journal entries…" lines={3} />
        ) : historyQuery.isError ? (
          <ErrorState
            code={extractApiError(historyQuery.error).code}
            message={extractApiError(historyQuery.error).message}
            onRetry={() => void historyQuery.refetch()}
          />
        ) : !historyQuery.data || historyQuery.data.entries.length === 0 ? (
          <EmptyState
            title="No journal entries yet"
            description="Your checked sentences and short paragraphs will appear here so you can revisit explanations anytime."
          />
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
            {historyQuery.data.entries.map((entry) => {
              const isSelected = activeEntry?.id === entry.id
              return (
                <li
                  key={entry.id}
                  className={cn(
                    'flex items-start justify-between gap-4 px-5 py-4 transition-colors',
                    isSelected && 'bg-accent/55',
                  )}
                >
                  <button
                    type="button"
                    onClick={() => handleOpenHistoryEntry(entry)}
                    className="min-w-0 flex-1 space-y-1 text-left"
                  >
                    <p className="font-reading text-lg leading-snug text-foreground">
                      {entry.original_text}
                    </p>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span>{formatRelativeDate(entry.created_at)}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {entry.is_correct
                          ? 'Already natural'
                          : `${entry.corrections.length} ${entry.corrections.length === 1 ? 'note' : 'notes'}`}
                      </span>
                    </div>
                  </button>

                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label="Delete journal entry"
                    disabled={deleteMutation.isPending}
                    onClick={() => deleteMutation.mutate(entry.id)}
                    className="shrink-0 text-muted-foreground hover:text-destructive"
                  >
                    <Trash2 className="size-4" />
                  </Button>
                </li>
              )
            })}
          </ul>
        )}
      </section>
    </PageFrame>
  )
}
