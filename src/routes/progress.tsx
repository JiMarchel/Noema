import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { ChevronRight, GitFork, PenLine } from 'lucide-react'
import {
  extractApiError,
  fetchProgressErrors,
  queryKeys
  
  
} from '#/lib/api'
import type {CorrectionCategory, ErrorPattern} from '#/lib/api';
import { formatRelativeDate, formatShortDate } from '#/lib/format'
import { usePreferences } from '#/lib/preferences'
import { Button } from '#/components/ui/button'
import {
  DESK_EASE,
  EmptyState,
  ErrorState,
  LoadingState,
  PageFrame,
  PageHeader,
} from '#/components/shared/StateViews'
import { cn } from '#/lib/utils'
import { buildPageHead } from '#/lib/seo'

export const Route = createFileRoute('/progress')({
  head: () =>
    buildPageHead({
      title: 'Progress — Recurring Grammar Error Patterns',
      description:
        'Track real recurring grammar and phrasing patterns from your English journal with counts, recency, and concrete examples.',
      path: '/progress',
    }),
  component: ProgressPage,
})

function categoryMeta(category: CorrectionCategory): {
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

function ProgressPage() {
  const { language } = usePreferences()
  const errorsQuery = useQuery({
    queryKey: queryKeys.progressErrors,
    queryFn: fetchProgressErrors,
  })

  const errors = errorsQuery.data?.errors ?? []
  const maxCount = errors.reduce((max, e) => Math.max(max, e.count), 1)

  return (
    <PageFrame>
      <PageHeader
        title="Progress"
        description={
          language === 'id'
            ? 'Pola kesalahan yang benar-benar muncul dari tulisan jurnalmu—dengan jumlah kejadian, waktu terakhir terlihat, dan contoh nyata.'
            : 'Recurring patterns observed directly in your writing—shown with counts, recency, and real examples, without invented scores.'
        }
        actions={
          <Button asChild variant="outline">
            <Link to="/journal">
              <PenLine className="size-4" />
              Practice in Journal
            </Link>
          </Button>
        }
      />

      {errorsQuery.isLoading ? (
        <LoadingState label="Loading recurring error patterns…" lines={5} />
      ) : errorsQuery.isError ? (
        <ErrorState
          code={extractApiError(errorsQuery.error).code}
          message={extractApiError(errorsQuery.error).message}
          onRetry={() => void errorsQuery.refetch()}
        />
      ) : errors.length === 0 ? (
        <EmptyState
          title="No recorded error patterns yet"
          description="Write a few entries in Journal. Recurring grammar or phrasing notes will collect here so you know what to notice next."
          action={
            <Button asChild>
              <Link to="/journal">Write your first entry</Link>
            </Button>
          }
        />
      ) : (
        <section aria-label="Recurring error categories" className="space-y-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm text-muted-foreground">
            <span>
              {errors.length}{' '}
              {errors.length === 1 ? 'tracked pattern' : 'tracked patterns'} ·{' '}
              {errorsQuery.data?.total_occurrences ?? 0} total notes recorded
            </span>
            <span>Sorted by frequency</span>
          </div>

          <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
            {errors.map((pattern) => (
              <ErrorPatternRow
                key={pattern.id}
                pattern={pattern}
                maxCount={maxCount}
                language={language}
              />
            ))}
          </ul>
        </section>
      )}
    </PageFrame>
  )
}

function ErrorPatternRow({
  pattern,
  maxCount,
  language,
}: {
  pattern: ErrorPattern
  maxCount: number
  language: 'id' | 'en'
}) {
  const [expanded, setExpanded] = useState(false)
  const meta = categoryMeta(pattern.category)
  const widthPercent = Math.max(8, Math.round((pattern.count / maxCount) * 100))

  return (
    <li className="px-5 py-5">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((v) => !v)}
        className="w-full space-y-3 text-left"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-reading text-2xl font-medium text-foreground">
                {pattern.concept}
              </span>
              <span
                className="inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-xs font-medium"
                style={{ color: meta.color, backgroundColor: meta.bg }}
              >
                <span
                  className="size-1.5 rounded-full"
                  style={{ backgroundColor: meta.color }}
                  aria-hidden="true"
                />
                {meta.label}
              </span>
            </div>
            <p className="text-sm text-muted-foreground">
              Last seen {formatRelativeDate(pattern.last_seen_at)} · First noted{' '}
              {formatShortDate(pattern.first_seen_at)}
            </p>
          </div>

          <div className="flex items-center gap-2 text-sm font-medium text-foreground">
            <span>
              {pattern.count} {pattern.count === 1 ? 'note' : 'notes'}
            </span>
            <ChevronRight
              className={cn(
                'size-4 text-muted-foreground transition-transform duration-200',
                expanded && 'rotate-90',
              )}
              aria-hidden="true"
            />
          </div>
        </div>

        {/* Simple Proportional Bar */}
        <div
          className="h-2 w-full overflow-hidden rounded-full bg-muted"
          aria-hidden="true"
        >
          <div
            className="h-full rounded-full transition-all duration-300"
            style={{
              width: `${widthPercent}%`,
              backgroundColor: meta.color,
            }}
          />
        </div>
      </button>

      <AnimatePresence initial={false}>
        {expanded ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: DESK_EASE }}
            className="overflow-hidden"
          >
            <div className="mt-4 space-y-4 border-t border-border pt-4">
              <p className="text-xs text-muted-foreground">
                Recent examples from your writing
              </p>
              <ul className="space-y-4">
                {pattern.examples.map((ex, idx) => (
                  <li
                    key={idx}
                    className="space-y-1.5 border-l-2 border-border pl-4"
                  >
                    <p className="font-reading text-lg text-foreground">
                      <span className="line-through opacity-65">
                        {ex.original}
                      </span>
                      <span className="mx-2 text-muted-foreground">→</span>
                      <span className="font-medium text-primary">
                        {ex.corrected}
                      </span>
                    </p>
                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {language === 'id'
                        ? ex.explanation_id
                        : ex.explanation_en}
                    </p>
                    <div className="flex items-center gap-3 pt-0.5 text-xs text-muted-foreground">
                      <span>{formatRelativeDate(ex.seen_at)}</span>
                      <Link
                        to="/grammar-tree"
                        search={{ sentence: ex.corrected }}
                        className="inline-flex items-center gap-1 font-medium text-primary no-underline hover:underline"
                      >
                        <GitFork className="size-3" />
                        Inspect in Grammar Tree
                      </Link>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </li>
  )
}
