import { useCallback, useEffect, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowRight,
  CalendarClock,
  Check,
  Lightbulb,
  Sparkles,
} from 'lucide-react'
import {
  extractApiError,
  fetchDueReviews,
  gradeReview,
  queryKeys
  
  
  
} from '#/lib/api'
import type {DueReviewItem, ReviewFormat, ReviewRating} from '#/lib/api';
import { formatDueDate } from '#/lib/format'
import { usePreferences } from '#/lib/preferences'
import { Button } from '#/components/ui/button'
import { Textarea } from '#/components/ui/textarea'
import {
  DESK_EASE,
  ErrorState,
  LoadingState,
  PageFrame,
  PageHeader,
} from '#/components/shared/StateViews'
import { buildPageHead } from '#/lib/seo'

export const Route = createFileRoute('/review')({
  head: () =>
    buildPageHead({
      title: 'Review — FSRS Spaced Repetition',
      description:
        'Calm focus-mode English reviews with cloze deletion, meaning recall, phrase completion, and pattern production scheduled deterministically with FSRS.',
      path: '/review',
    }),
  component: ReviewPage,
})

const FORMAT_LABELS: Record<ReviewFormat, string> = {
  cloze: 'Cloze recall',
  meaning_recall: 'Meaning in context',
  phrase_completion: 'Phrase completion',
  pattern_production: 'Write with pattern',
}

const RATINGS: Array<{
  value: ReviewRating
  label: string
  keyHint: string
}> = [
  { value: 'again', label: 'Again', keyHint: '1' },
  { value: 'hard', label: 'Hard', keyHint: '2' },
  { value: 'good', label: 'Good', keyHint: '3' },
  { value: 'easy', label: 'Easy', keyHint: '4' },
]

function ReviewPage() {
  const { language } = usePreferences()
  const queryClient = useQueryClient()

  const dueQuery = useQuery({
    queryKey: queryKeys.dueReviews,
    queryFn: fetchDueReviews,
  })

  const [revealed, setRevealed] = useState(false)
  const [hintShown, setHintShown] = useState(false)
  const [userProduction, setUserProduction] = useState('')
  const [reviewedCount, setReviewedCount] = useState(0)
  const [lastScheduled, setLastScheduled] = useState<{
    rating: ReviewRating
    nextDueAt: string
  } | null>(null)

  const items = dueQuery.data?.items ?? []
  const currentItem: DueReviewItem | null = items.at(0) ?? null

  // Reset per-card state when active item changes
  useEffect(() => {
    setRevealed(false)
    setHintShown(false)
    setUserProduction('')
  }, [currentItem?.id])

  const gradeMutation = useMutation({
    mutationFn: ({ id, rating }: { id: string; rating: ReviewRating }) =>
      gradeReview(id, rating),
    onSuccess: (result) => {
      setReviewedCount((n) => n + 1)
      setLastScheduled({
        rating: result.rating,
        nextDueAt: result.next_due_at,
      })
      void queryClient.invalidateQueries({ queryKey: queryKeys.dueReviews })
    },
  })

  const handleGrade = useCallback(
    (rating: ReviewRating) => {
      if (!currentItem || !revealed || gradeMutation.isPending) return
      gradeMutation.mutate({ id: currentItem.id, rating })
    },
    [currentItem, gradeMutation, revealed],
  )

  // Keyboard shortcuts: Space to reveal, 1-4 to grade
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      const target = e.target as HTMLElement | null
      const isTyping =
        target &&
        (target.tagName === 'TEXTAREA' ||
          target.tagName === 'INPUT' ||
          target.isContentEditable)
      if (isTyping || !currentItem) return

      if (e.code === 'Space' && !revealed) {
        e.preventDefault()
        setRevealed(true)
        return
      }

      if (revealed && !gradeMutation.isPending) {
        if (e.key === '1') {
          e.preventDefault()
          handleGrade('again')
        } else if (e.key === '2') {
          e.preventDefault()
          handleGrade('hard')
        } else if (e.key === '3') {
          e.preventDefault()
          handleGrade('good')
        } else if (e.key === '4') {
          e.preventDefault()
          handleGrade('easy')
        }
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [currentItem, gradeMutation.isPending, handleGrade, revealed])

  const totalSession = items.length + reviewedCount
  const currentPosition = Math.min(reviewedCount + 1, totalSession)

  return (
    <PageFrame className="max-w-3xl">
      <PageHeader
        title="Review"
        description={
          language === 'id'
            ? 'Mode fokus satu item sekaligus. Ingat jawabannya terlebih dahulu, lalu nilai seberapa mudah kamu mengingatnya.'
            : 'Focus mode, one item at a time. Retrieve the answer first, then grade how cleanly you recalled it.'
        }
        actions={
          items.length > 0 ? (
            <span className="text-sm text-muted-foreground">
              {currentPosition} of {totalSession}
            </span>
          ) : null
        }
      />

      {/* Last FSRS scheduled due date confirmation */}
      <AnimatePresence>
        {lastScheduled ? (
          <motion.div
            key={lastScheduled.nextDueAt}
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: DESK_EASE }}
            className="mb-6 flex items-center gap-2 rounded-md border border-border bg-surface px-4 py-2.5 text-sm text-muted-foreground"
          >
            <CalendarClock
              className="size-4 shrink-0 text-primary"
              aria-hidden="true"
            />
            <span>
              Next review scheduled for{' '}
              <strong className="font-medium text-foreground">
                {formatDueDate(lastScheduled.nextDueAt)}
              </strong>
              .
            </span>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {dueQuery.isLoading ? (
        <LoadingState label="Preparing due review items…" lines={4} />
      ) : dueQuery.isError ? (
        <ErrorState
          code={extractApiError(dueQuery.error).code}
          message={extractApiError(dueQuery.error).message}
          onRetry={() => void dueQuery.refetch()}
        />
      ) : !currentItem ? (
        <motion.section
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.26, ease: DESK_EASE }}
          className="rounded-lg border border-border bg-surface px-6 py-12 text-center sm:px-10"
        >
          <div className="mx-auto mb-4 flex size-10 items-center justify-center rounded-full border border-border bg-background text-primary">
            <Check className="size-5" aria-hidden="true" />
          </div>
          <h2 className="font-reading text-3xl font-medium text-foreground">
            All caught up for now
          </h2>
          <p className="mx-auto mt-3 max-w-md text-base text-muted-foreground">
            {reviewedCount > 0
              ? `You completed ${reviewedCount} ${reviewedCount === 1 ? 'review' : 'reviews'} this session. Take a quiet break or mine a new sentence from your reading.`
              : 'There are no due items waiting right now. Save words, phrases, or patterns in Sentence Mining to build your queue.'}
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-3">
            <Button asChild>
              <Link to="/mining">
                Go to Sentence Mining
                <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button asChild variant="outline">
              <Link to="/journal">Write in Journal</Link>
            </Button>
          </div>
        </motion.section>
      ) : (
        <div className="space-y-6">
          <AnimatePresence mode="wait">
            <motion.article
              key={currentItem.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.24, ease: DESK_EASE }}
              className="rounded-lg border border-border bg-surface p-6 sm:p-10"
            >
              {/* Meta Header */}
              <div className="mb-6 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-4 text-sm text-muted-foreground">
                <span className="font-medium text-primary">
                  {FORMAT_LABELS[currentItem.format]}
                </span>
                <span>
                  {currentItem.source_title
                    ? `From: ${currentItem.source_title}`
                    : 'Saved learning item'}
                </span>
              </div>

              {/* Prompt & Focus Sentence */}
              <div className="space-y-4">
                <p className="text-base text-muted-foreground">
                  {currentItem.prompt}
                </p>
                <p className="focus-sentence text-foreground">
                  {currentItem.focus_excerpt}
                </p>
              </div>

              {/* Production Scratchpad for pattern_production */}
              {currentItem.format === 'pattern_production' ? (
                <div className="mt-6 space-y-2">
                  <label
                    htmlFor="review-production-input"
                    className="block text-sm text-muted-foreground"
                  >
                    Draft your sentence before checking the model
                  </label>
                  <Textarea
                    id="review-production-input"
                    value={userProduction}
                    onChange={(e) => setUserProduction(e.target.value)}
                    rows={2}
                    placeholder="Write your own sentence using this pattern…"
                    className="font-reading bg-background text-lg"
                  />
                </div>
              ) : null}

              {/* Hint / Reveal Crossfade Area */}
              <div className="mt-8 border-t border-border pt-6">
                <AnimatePresence mode="wait">
                  {!revealed ? (
                    <motion.div
                      key="before-reveal"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.2, ease: DESK_EASE }}
                      className="space-y-4"
                    >
                      {hintShown ? (
                        <div className="rounded-md border border-border bg-background p-4 text-base text-foreground">
                          <span className="mr-2 font-medium text-primary">
                            Hint:
                          </span>
                          <span>
                            {language === 'id'
                              ? currentItem.hint_id
                              : currentItem.hint_en}
                          </span>
                        </div>
                      ) : null}

                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex flex-wrap gap-2.5">
                          <Button
                            type="button"
                            size="lg"
                            onClick={() => setRevealed(true)}
                          >
                            Reveal answer
                          </Button>
                          {!hintShown ? (
                            <Button
                              type="button"
                              variant="outline"
                              size="lg"
                              onClick={() => setHintShown(true)}
                            >
                              <Lightbulb className="size-4" />
                              Hint
                            </Button>
                          ) : null}
                        </div>
                        <span className="hidden text-xs text-muted-foreground sm:inline">
                          Press Space to reveal
                        </span>
                      </div>
                    </motion.div>
                  ) : (
                    <motion.div
                      key="after-reveal"
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.24, ease: DESK_EASE }}
                      className="space-y-6"
                    >
                      <div className="space-y-2">
                        <div className="flex items-center gap-1.5 text-sm font-medium text-primary">
                          <Sparkles className="size-3.5" aria-hidden="true" />
                          <span>Answer</span>
                        </div>
                        <p className="font-reading text-2xl leading-snug text-foreground">
                          {currentItem.answer}
                        </p>
                        <p className="text-base leading-relaxed text-muted-foreground">
                          {language === 'id'
                            ? currentItem.explanation_id
                            : currentItem.explanation_en}
                        </p>
                      </div>

                      {userProduction.trim() ? (
                        <div className="rounded-md border border-border bg-background p-3.5 text-sm">
                          <p className="text-muted-foreground">Your draft:</p>
                          <p className="font-reading mt-1 text-lg text-foreground">
                            {userProduction}
                          </p>
                        </div>
                      ) : null}

                      <div className="space-y-2.5 border-t border-border pt-5">
                        <div className="flex items-center justify-between text-sm text-muted-foreground">
                          <span>How well did you recall this?</span>
                          <span className="hidden text-xs sm:inline">
                            Keys 1–4
                          </span>
                        </div>
                        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                          {RATINGS.map((r) => (
                            <Button
                              key={r.value}
                              type="button"
                              variant={
                                r.value === 'good' ? 'default' : 'outline'
                              }
                              disabled={gradeMutation.isPending}
                              onClick={() => handleGrade(r.value)}
                              className="h-11 justify-between px-3.5"
                            >
                              <span>{r.label}</span>
                              <span className="text-xs opacity-65">
                                {r.keyHint}
                              </span>
                            </Button>
                          ))}
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.article>
          </AnimatePresence>

          {gradeMutation.isError ? (
            <ErrorState
              code={extractApiError(gradeMutation.error).code}
              message={extractApiError(gradeMutation.error).message}
            />
          ) : null}
        </div>
      )}
    </PageFrame>
  )
}
