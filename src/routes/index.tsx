import { useMemo, useState } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { ArrowRight, GitFork, PenLine, Layers } from 'lucide-react'
import {
  extractApiError,
  fetchDueReviews,
  fetchJournalEntries,
  fetchLearningItems,
  fetchProgressErrors,
  queryKeys,
} from '#/lib/api'
import { formatRelativeDate } from '#/lib/format'
import { usePreferences } from '#/lib/preferences'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import {
  AiNotice,
  EmptyState,
  ErrorState,
  LoadingState,
  PageFrame,
  PageHeader,
} from '#/components/shared/StateViews'
import { buildPageHead } from '#/lib/seo'

export const Route = createFileRoute('/')({
  head: () =>
    buildPageHead({
      title: 'Noema — AI English Tutor & Quiet Study Desk',
      description:
        'Start your English study session with FSRS spaced-repetition reviews, interactive Grammar Trees, writing hints, and personal error tracking.',
      path: '/',
    }),
  component: DashboardPage,
})

function DashboardPage() {
  const { language } = usePreferences()
  const navigate = useNavigate()
  const [quickSentence, setQuickSentence] = useState('')

  const dueQuery = useQuery({
    queryKey: queryKeys.dueReviews,
    queryFn: fetchDueReviews,
  })
  const errorsQuery = useQuery({
    queryKey: queryKeys.progressErrors,
    queryFn: fetchProgressErrors,
  })
  const journalQuery = useQuery({
    queryKey: queryKeys.journalEntries,
    queryFn: fetchJournalEntries,
  })
  const itemsQuery = useQuery({
    queryKey: queryKeys.learningItems,
    queryFn: fetchLearningItems,
  })

  const recentActivity = useMemo(() => {
    const journalEvents = (journalQuery.data?.entries ?? []).map((e) => ({
      id: e.id,
      kind: 'Journal' as const,
      title: e.original_text,
      detail: e.is_correct
        ? 'Already natural'
        : `${e.corrections.length} ${e.corrections.length === 1 ? 'note' : 'notes'}`,
      at: e.created_at,
      to: '/journal' as const,
      sentence: e.original_text,
    }))

    const itemEvents = (itemsQuery.data?.items ?? []).map((i) => ({
      id: i.id,
      kind: 'Mined item' as const,
      title: i.source_text,
      detail: i.target_text,
      at: i.created_at,
      to: '/mining' as const,
      sentence: i.context,
    }))

    return [...journalEvents, ...itemEvents]
      .sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())
      .slice(0, 5)
  }, [itemsQuery.data?.items, journalQuery.data?.entries])

  const topErrors = (errorsQuery.data?.errors ?? []).slice(0, 3)
  const dueCount = dueQuery.data?.due_count ?? 0

  function openInGrammarTree() {
    const cleaned = quickSentence.trim()
    void navigate({
      to: '/grammar-tree',
      search: cleaned ? { sentence: cleaned } : {},
    })
  }

  function openInJournal() {
    const cleaned = quickSentence.trim()
    void navigate({
      to: '/journal',
      search: cleaned ? { text: cleaned } : {},
    })
  }

  return (
    <PageFrame>
      <PageHeader
        title="Study desk"
        description={
          language === 'id'
            ? 'Mulai dari review yang jatuh tempo, tulis satu kalimat, atau bedah struktur kalimat yang sedang kamu baca.'
            : 'Start with what is due for review, write a quick sentence, or unpack a line from your reading.'
        }
      />

      {/* Due Reviews Banner */}
      <section
        aria-label="Due reviews"
        className="mb-10 rounded-lg border border-border bg-surface p-6 sm:p-8"
      >
        {dueQuery.isLoading ? (
          <LoadingState label="Checking due reviews…" lines={2} />
        ) : dueQuery.isError ? (
          <ErrorState
            code={extractApiError(dueQuery.error).code}
            message={extractApiError(dueQuery.error).message}
            onRetry={() => void dueQuery.refetch()}
          />
        ) : (
          <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
            <div className="space-y-1.5">
              <p className="text-sm text-muted-foreground">Spaced repetition</p>
              <h2 className="font-reading text-4xl font-medium text-foreground sm:text-5xl">
                {dueCount === 0
                  ? 'All reviews done'
                  : `${dueCount} ${dueCount === 1 ? 'item' : 'items'} due`}
              </h2>
              <p className="text-base text-muted-foreground">
                {dueCount === 0
                  ? 'Your review queue is clear. Mine a new sentence or write in your journal.'
                  : 'Short active-recall sessions scheduled with FSRS.'}
              </p>
            </div>
            <Button asChild size="lg" className="shrink-0">
              <Link to="/review">
                <Layers className="size-4" />
                {dueCount > 0 ? 'Start review' : 'Open review'}
                <ArrowRight className="size-4" />
              </Link>
            </Button>
          </div>
        )}
      </section>

      {/* Quick Sentence Input */}
      <section
        aria-label="Quick sentence input"
        className="mb-12 space-y-3 border-b border-border pb-10"
      >
        <label
          htmlFor="dashboard-quick-sentence"
          className="font-reading block text-2xl font-medium text-foreground"
        >
          Study a sentence right now
        </label>
        <p className="text-base text-muted-foreground">
          Paste a line you encountered today or draft one of your own.
        </p>

        <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
          <Input
            id="dashboard-quick-sentence"
            value={quickSentence}
            onChange={(e) => setQuickSentence(e.target.value)}
            placeholder="e.g., The student who studied hard passed the exam."
            className="font-reading h-11 bg-surface text-lg"
            onKeyDown={(e) => {
              if (e.key === 'Enter' && quickSentence.trim()) {
                e.preventDefault()
                openInGrammarTree()
              }
            }}
          />
          <div className="flex shrink-0 gap-2">
            <Button
              type="button"
              onClick={openInGrammarTree}
              className="h-11"
            >
              <GitFork className="size-4" />
              Grammar Tree
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={openInJournal}
              className="h-11"
            >
              <PenLine className="size-4" />
              Journal
            </Button>
          </div>
        </div>
        <AiNotice language={language} />
      </section>

      {/* Two-column Desk: Top 3 Error Patterns & Recent Activity */}
      <div className="grid gap-10 lg:grid-cols-2 lg:gap-12">
        {/* Top 3 Error Patterns */}
        <section aria-label="Top error patterns" className="space-y-4">
          <div className="flex items-baseline justify-between border-b border-border pb-3">
            <h2 className="font-reading text-2xl font-medium text-foreground">
              Top error patterns
            </h2>
            <Link
              to="/progress"
              className="text-sm font-medium text-primary no-underline hover:underline"
            >
              See all
            </Link>
          </div>

          {errorsQuery.isLoading ? (
            <LoadingState label="Loading error patterns…" lines={3} />
          ) : errorsQuery.isError ? (
            <ErrorState
              code={extractApiError(errorsQuery.error).code}
              message={extractApiError(errorsQuery.error).message}
              onRetry={() => void errorsQuery.refetch()}
            />
          ) : topErrors.length === 0 ? (
            <EmptyState
              title="No recurring patterns yet"
              description="Once you check writing in Journal, recurring error categories will appear here."
            />
          ) : (
            <ul className="divide-y divide-border">
              {topErrors.map((err) => (
                <li
                  key={err.id}
                  className="flex items-start justify-between gap-4 py-4 first:pt-1"
                >
                  <div className="min-w-0 space-y-1">
                    <p className="text-base font-medium text-foreground">
                      {err.concept}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      Last seen {formatRelativeDate(err.last_seen_at)}
                    </p>
                  </div>
                  <span className="shrink-0 text-sm font-medium text-primary">
                    {err.count} {err.count === 1 ? 'time' : 'times'}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Recent Activity */}
        <section aria-label="Recent study activity" className="space-y-4">
          <div className="flex items-baseline justify-between border-b border-border pb-3">
            <h2 className="font-reading text-2xl font-medium text-foreground">
              Recent activity
            </h2>
            <Link
              to="/mining"
              className="text-sm font-medium text-primary no-underline hover:underline"
            >
              Collection
            </Link>
          </div>

          {journalQuery.isLoading || itemsQuery.isLoading ? (
            <LoadingState label="Loading recent study activity…" lines={4} />
          ) : journalQuery.isError || itemsQuery.isError ? (
            <ErrorState
              code={
                extractApiError(journalQuery.error ?? itemsQuery.error).code
              }
              message={
                extractApiError(journalQuery.error ?? itemsQuery.error).message
              }
              onRetry={() => {
                void journalQuery.refetch()
                void itemsQuery.refetch()
              }}
            />
          ) : recentActivity.length === 0 ? (
            <EmptyState
              title="Nothing recorded yet"
              description="Write a journal entry or mine a sentence to see your study trail here."
            />
          ) : (
            <ul className="divide-y divide-border">
              {recentActivity.map((act) => (
                <li key={act.id} className="py-4 first:pt-1">
                  <Link
                    to={act.to}
                    className="group block space-y-1 no-underline"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
                      <span className="font-medium text-primary">
                        {act.kind}
                      </span>
                      <span>{formatRelativeDate(act.at)}</span>
                    </div>
                    <p className="font-reading line-clamp-2 text-lg leading-snug text-foreground group-hover:text-primary">
                      {act.title}
                    </p>
                    <p className="line-clamp-1 text-sm text-muted-foreground">
                      {act.detail}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </PageFrame>
  )
}
