import { useMemo, useState  } from 'react'
import type {ReactNode} from 'react';
import { createFileRoute, Link } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import {
  BookMarked,
  BookmarkCheck,
  BookmarkPlus,
  ChevronRight,
  ExternalLink,
  GitFork,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from 'lucide-react'
import {
  SAMPLE_MINING_PASSAGE,
  analyzeGrammar,
  analyzeSentenceMining,
  createLearningItem,
  deleteLearningItem,
  extractApiError,
  fetchLearningItems,
  queryKeys
  
  
  
  
} from '#/lib/api'
import type {CefrEstimate, GrammarAnalysisResponse, LearningItemType, MiningSuggestion} from '#/lib/api';
import { formatShortDate, splitIntoSentences } from '#/lib/format'
import { usePreferences } from '#/lib/preferences'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select'
import { Textarea } from '#/components/ui/textarea'
import {
  AiNotice,
  DESK_EASE,
  EmptyState,
  ErrorState,
  LoadingState,
  PageFrame,
  PageHeader,
  RoleLabel,
} from '#/components/shared/StateViews'
import { cn } from '#/lib/utils'
import { buildPageHead } from '#/lib/seo'

export const Route = createFileRoute('/mining')({
  head: () =>
    buildPageHead({
      title: 'Sentence Mining & Grammar Analysis',
      description:
        'Extract vocabulary, collocations, and grammar patterns from authentic reading passages with editable notes and expandable grammar analysis.',
      path: '/mining',
    }),
  component: SentenceMiningPage,
})

const ITEM_TYPE_LABELS: Record<LearningItemType, string> = {
  word: 'Word',
  phrase: 'Phrase',
  sentence: 'Sentence',
  grammar_pattern: 'Grammar pattern',
}

const CEFR_OPTIONS: CefrEstimate[] = ['A2', 'B1', 'B2', 'C1']

interface EditableDraft extends MiningSuggestion {
  saved?: boolean
}

function SentenceMiningPage() {
  const { language } = usePreferences()
  const queryClient = useQueryClient()

  // Input & passage state
  const [sourceText, setSourceText] = useState(SAMPLE_MINING_PASSAGE.passage)
  const [sourceTitle, setSourceTitle] = useState(SAMPLE_MINING_PASSAGE.title)
  const [sourceUrl, setSourceUrl] = useState(SAMPLE_MINING_PASSAGE.url)
  const [selectedSentence, setSelectedSentence] = useState(
    splitIntoSentences(SAMPLE_MINING_PASSAGE.passage)[0] ?? '',
  )

  // Editable AI suggestions & manual draft
  const [drafts, setDrafts] = useState<EditableDraft[]>([])
  const [analysis, setAnalysis] = useState<GrammarAnalysisResponse | null>(null)

  // Collection filters
  const [searchQuery, setSearchQuery] = useState('')
  const [typeFilter, setTypeFilter] = useState<LearningItemType | 'all'>('all')
  const [cefrFilter, setCefrFilter] = useState<CefrEstimate | 'all'>('all')

  const sentences = useMemo(() => splitIntoSentences(sourceText), [sourceText])

  const activeSentence = useMemo(() => {
    if (selectedSentence.trim()) return selectedSentence.trim()
    return sentences[0] ?? ''
  }, [selectedSentence, sentences])

  const itemsQuery = useQuery({
    queryKey: queryKeys.learningItems,
    queryFn: fetchLearningItems,
  })

  const mineMutation = useMutation({
    mutationFn: (sentence: string) =>
      analyzeSentenceMining({
        sentence,
        context: sourceText.trim() || undefined,
        language,
      }),
    onSuccess: (res) => {
      setDrafts(res.suggestions.map((s) => ({ ...s, saved: false })))
    },
  })

  const grammarMutation = useMutation({
    mutationFn: (sentence: string) =>
      analyzeGrammar({
        sentence,
        language,
      }),
    onSuccess: (res) => {
      setAnalysis(res)
    },
  })

  const saveItemMutation = useMutation({
    mutationFn: async (draft: EditableDraft) => {
      const saved = await createLearningItem({
        item_type: draft.item_type,
        source_text: draft.source_text,
        target_text: draft.target_text,
        context: draft.context || activeSentence,
        example: draft.example || undefined,
        explanation: draft.explanation,
        source_title: sourceTitle.trim() || null,
        source_url: sourceUrl.trim() || null,
        cefr_estimate: draft.cefr_estimate,
      })
      return { tempId: draft.temp_id, saved }
    },
    onSuccess: ({ tempId }) => {
      setDrafts((prev) =>
        prev.map((d) => (d.temp_id === tempId ? { ...d, saved: true } : d)),
      )
      void queryClient.invalidateQueries({ queryKey: queryKeys.learningItems })
      void queryClient.invalidateQueries({ queryKey: queryKeys.dueReviews })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: (id: string) => deleteLearningItem(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.learningItems })
      void queryClient.invalidateQueries({ queryKey: queryKeys.dueReviews })
    },
  })

  function handleUpdateDraft(
    tempId: string,
    patch: Partial<EditableDraft>,
  ) {
    setDrafts((prev) =>
      prev.map((d) =>
        d.temp_id === tempId ? { ...d, ...patch, saved: false } : d,
      ),
    )
  }

  function handleAddBlankDraft() {
    if (!activeSentence) return
    const id = `manual-${Date.now()}`
    setDrafts((prev) => [
      {
        temp_id: id,
        item_type: 'phrase',
        source_text: activeSentence,
        target_text: '',
        context: activeSentence,
        example: '',
        explanation: '',
        cefr_estimate: 'B1',
        saved: false,
      },
      ...prev,
    ])
  }

  const filteredItems = useMemo(() => {
    const all = itemsQuery.data?.items ?? []
    const q = searchQuery.trim().toLowerCase()
    return all.filter((item) => {
      if (typeFilter !== 'all' && item.item_type !== typeFilter) return false
      if (cefrFilter !== 'all' && item.cefr_estimate !== cefrFilter) return false
      if (!q) return true
      return (
        item.source_text.toLowerCase().includes(q) ||
        item.target_text.toLowerCase().includes(q) ||
        item.context.toLowerCase().includes(q) ||
        item.explanation.toLowerCase().includes(q) ||
        (item.source_title?.toLowerCase().includes(q) ?? false)
      )
    })
  }, [cefrFilter, itemsQuery.data?.items, searchQuery, typeFilter])

  return (
    <PageFrame>
      <PageHeader
        title="Sentence Mining"
        description={
          language === 'id'
            ? 'Tempel bacaan pendek lalu klik satu kalimat untuk menggali kosakata, frasa, pola tata bahasa, atau menganalisis strukturnya.'
            : 'Paste a short passage and click a sentence—or type one—to mine vocabulary, phrases, and patterns or inspect its grammar.'
        }
      />

      {/* Passage & Source Input */}
      <section
        aria-label="Reading excerpt input"
        className="mb-10 space-y-5 rounded-lg border border-border bg-surface p-6"
      >
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="mining-passage"
              className="text-sm font-medium text-foreground"
            >
              Paste a short text or type a sentence
            </label>
            <button
              type="button"
              onClick={() => {
                setSourceText(SAMPLE_MINING_PASSAGE.passage)
                setSourceTitle(SAMPLE_MINING_PASSAGE.title)
                setSourceUrl(SAMPLE_MINING_PASSAGE.url)
                setSelectedSentence(
                  splitIntoSentences(SAMPLE_MINING_PASSAGE.passage)[0] ?? '',
                )
              }}
              className="text-xs font-medium text-primary hover:underline"
            >
              Load sample passage
            </button>
          </div>
          <Textarea
            id="mining-passage"
            rows={3}
            value={sourceText}
            onChange={(e) => {
              const next = e.target.value
              setSourceText(next)
              const nextList = splitIntoSentences(next)
              if (nextList.length === 1) {
                setSelectedSentence(nextList[0])
              } else if (
                nextList.length > 0 &&
                !nextList.includes(selectedSentence)
              ) {
                setSelectedSentence(nextList[0])
              }
            }}
            placeholder="Paste a paragraph from an article, book, or note…"
            className="font-reading bg-background text-lg leading-relaxed"
          />
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1">
            <label
              htmlFor="mining-source-title"
              className="text-xs text-muted-foreground"
            >
              Source title (optional)
            </label>
            <Input
              id="mining-source-title"
              value={sourceTitle}
              onChange={(e) => setSourceTitle(e.target.value)}
              placeholder="e.g., Essay on slow reading"
              className="bg-background"
            />
          </div>
          <div className="space-y-1">
            <label
              htmlFor="mining-source-url"
              className="text-xs text-muted-foreground"
            >
              Source URL (optional)
            </label>
            <Input
              id="mining-source-url"
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              placeholder="https://…"
              className="bg-background"
            />
          </div>
        </div>

        {/* Clickable Sentences */}
        {sentences.length > 1 ? (
          <div className="space-y-2 border-t border-border pt-4">
            <p className="text-xs text-muted-foreground">
              Click a sentence to focus it:
            </p>
            <div className="space-y-1.5">
              {sentences.map((s, idx) => {
                const isSelected = activeSentence === s
                return (
                  <button
                    key={`${idx}-${s.slice(0, 16)}`}
                    type="button"
                    onClick={() => {
                      setSelectedSentence(s)
                      setDrafts([])
                      setAnalysis(null)
                    }}
                    className={cn(
                      'font-reading block w-full rounded-md border px-3.5 py-2.5 text-left text-lg leading-snug transition-colors duration-200',
                      isSelected
                        ? 'border-primary/50 bg-accent text-foreground'
                        : 'border-transparent bg-background text-muted-foreground hover:border-border hover:text-foreground',
                    )}
                  >
                    {s}
                  </button>
                )
              })}
            </div>
          </div>
        ) : null}

        {/* Active Focus Sentence + Actions */}
        {activeSentence ? (
          <div className="space-y-4 border-t border-border pt-5">
            <div className="space-y-1.5">
              <p className="text-xs text-muted-foreground">Focused sentence</p>
              <p className="font-reading text-2xl leading-snug text-foreground sm:text-3xl">
                {activeSentence}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <Button
                type="button"
                disabled={mineMutation.isPending}
                onClick={() => mineMutation.mutate(activeSentence)}
              >
                <Sparkles className="size-4" />
                {mineMutation.isPending
                  ? 'Finding items…'
                  : 'Suggest items to mine'}
              </Button>

              <Button
                type="button"
                variant="outline"
                disabled={grammarMutation.isPending}
                onClick={() => grammarMutation.mutate(activeSentence)}
              >
                <BookMarked className="size-4" />
                {grammarMutation.isPending
                  ? 'Analyzing grammar…'
                  : 'Analyze grammar'}
              </Button>

              <Button type="button" variant="ghost" onClick={handleAddBlankDraft}>
                <Plus className="size-4" />
                Add manually
              </Button>

              <Button asChild type="button" variant="ghost">
                <Link
                  to="/grammar-tree"
                  search={{ sentence: activeSentence }}
                >
                  <GitFork className="size-4" />
                  Grammar Tree
                </Link>
              </Button>
            </div>

            <AiNotice language={language} />
          </div>
        ) : null}
      </section>

      {/* Mining Suggestions (Editable Before Saving) */}
      {mineMutation.isPending ? (
        <div className="mb-10">
          <LoadingState
            label="Extracting useful words, phrases, and patterns…"
            lines={4}
          />
        </div>
      ) : mineMutation.isError ? (
        <div className="mb-10">
          <ErrorState
            code={extractApiError(mineMutation.error).code}
            message={extractApiError(mineMutation.error).message}
            onRetry={() => {
              if (activeSentence) mineMutation.mutate(activeSentence)
            }}
          />
        </div>
      ) : drafts.length > 0 ? (
        <section
          aria-label="Editable learning item suggestions"
          className="mb-12 space-y-4"
        >
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-3">
            <h2 className="font-reading text-2xl font-medium text-foreground">
              Suggested learning items
            </h2>
            <span className="text-sm text-muted-foreground">
              Edit any field before saving · CEFR levels are estimates
            </span>
          </div>

          <div className="space-y-4">
            {drafts.map((draft) => {
              const canSave =
                draft.source_text.trim().length > 0 &&
                draft.target_text.trim().length > 0 &&
                draft.explanation.trim().length > 0
              return (
                <div
                  key={draft.temp_id}
                  className="space-y-4 rounded-lg border border-border bg-surface p-5"
                >
                  <div className="grid gap-3 sm:grid-cols-[180px_140px_1fr]">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">
                        Item type
                      </label>
                      <Select
                        value={draft.item_type}
                        onValueChange={(val) =>
                          handleUpdateDraft(draft.temp_id, {
                            item_type: val as LearningItemType,
                          })
                        }
                      >
                        <SelectTrigger className="w-full bg-background">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {(
                            Object.keys(ITEM_TYPE_LABELS) as LearningItemType[]
                          ).map((k) => (
                            <SelectItem key={k} value={k}>
                              {ITEM_TYPE_LABELS[k]}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">
                        Estimated CEFR
                      </label>
                      <Select
                        value={draft.cefr_estimate}
                        onValueChange={(val) =>
                          handleUpdateDraft(draft.temp_id, {
                            cefr_estimate: val as CefrEstimate,
                          })
                        }
                      >
                        <SelectTrigger className="w-full bg-background">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {CEFR_OPTIONS.map((lvl) => (
                            <SelectItem key={lvl} value={lvl}>
                              ~{lvl}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>

                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">
                        Expression / word / pattern
                      </label>
                      <Input
                        value={draft.source_text}
                        onChange={(e) =>
                          handleUpdateDraft(draft.temp_id, {
                            source_text: e.target.value,
                          })
                        }
                        className="font-reading bg-background text-lg"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">
                        Meaning in context
                      </label>
                      <Input
                        value={draft.target_text}
                        onChange={(e) =>
                          handleUpdateDraft(draft.temp_id, {
                            target_text: e.target.value,
                          })
                        }
                        placeholder="Meaning or paraphrase…"
                        className="bg-background"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs text-muted-foreground">
                        Example sentence
                      </label>
                      <Input
                        value={draft.example}
                        onChange={(e) =>
                          handleUpdateDraft(draft.temp_id, {
                            example: e.target.value,
                          })
                        }
                        placeholder="Another example…"
                        className="bg-background"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs text-muted-foreground">
                      Tutor note / explanation
                    </label>
                    <Textarea
                      rows={2}
                      value={draft.explanation}
                      onChange={(e) =>
                        handleUpdateDraft(draft.temp_id, {
                          explanation: e.target.value,
                        })
                      }
                      className="bg-background"
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                    <button
                      type="button"
                      onClick={() =>
                        setDrafts((prev) =>
                          prev.filter((d) => d.temp_id !== draft.temp_id),
                        )
                      }
                      className="text-xs text-muted-foreground hover:text-foreground"
                    >
                      Dismiss suggestion
                    </button>

                    <Button
                      type="button"
                      size="sm"
                      disabled={
                        !canSave ||
                        draft.saved ||
                        saveItemMutation.isPending
                      }
                      onClick={() => saveItemMutation.mutate(draft)}
                    >
                      {draft.saved ? (
                        <>
                          <BookmarkCheck className="size-3.5" />
                          Saved to collection
                        </>
                      ) : (
                        <>
                          <BookmarkPlus className="size-3.5" />
                          Save item
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>

          {saveItemMutation.isError ? (
            <ErrorState
              code={extractApiError(saveItemMutation.error).code}
              message={extractApiError(saveItemMutation.error).message}
            />
          ) : null}
        </section>
      ) : null}

      {/* Expandable Grammar Analysis */}
      {grammarMutation.isPending ? (
        <div className="mb-10">
          <LoadingState label="Analyzing sentence grammar…" lines={4} />
        </div>
      ) : grammarMutation.isError ? (
        <div className="mb-10">
          <ErrorState
            code={extractApiError(grammarMutation.error).code}
            message={extractApiError(grammarMutation.error).message}
            onRetry={() => {
              if (activeSentence) grammarMutation.mutate(activeSentence)
            }}
          />
        </div>
      ) : analysis ? (
        <section
          aria-label="Grammar analysis"
          className="mb-12 rounded-lg border border-border bg-surface p-6"
        >
          <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-4">
            <div>
              <h2 className="font-reading text-2xl font-medium text-foreground">
                Grammar analysis
              </h2>
              <p className="font-reading mt-1 text-lg text-muted-foreground">
                “{analysis.sentence}”
              </p>
            </div>
            <Link
              to="/grammar-tree"
              search={{ sentence: analysis.sentence }}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary no-underline hover:underline"
            >
              <GitFork className="size-3.5" />
              Open in Grammar Tree
            </Link>
          </div>

          <div className="divide-y divide-border">
            <ExpandableSection title="Meaning" defaultOpen>
              <p className="text-base leading-relaxed text-foreground">
                {analysis.meaning}
              </p>
            </ExpandableSection>

            <ExpandableSection title="Clauses" defaultOpen>
              <ul className="space-y-3">
                {analysis.clauses.map((c, idx) => (
                  <li key={idx} className="space-y-1">
                    <p className="text-sm font-medium text-primary">{c.kind}</p>
                    <p className="font-reading text-lg text-foreground">
                      {c.text}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {c.explanation}
                    </p>
                  </li>
                ))}
              </ul>
            </ExpandableSection>

            <ExpandableSection title="Sentence type">
              <p className="text-base font-medium text-foreground">
                {analysis.sentence_type}
              </p>
              <p className="mt-1 text-base text-muted-foreground">
                {analysis.sentence_type_note}
              </p>
            </ExpandableSection>

            <ExpandableSection title="Grammatical roles" defaultOpen>
              <ul className="space-y-3">
                {analysis.roles.map((r, idx) => (
                  <li key={idx} className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <RoleLabel label={r.role} />
                      <span className="font-reading text-lg text-foreground">
                        {r.text}
                      </span>
                    </div>
                    <p className="text-sm text-muted-foreground">
                      {r.explanation}
                    </p>
                  </li>
                ))}
              </ul>
            </ExpandableSection>

            <ExpandableSection title="Tense, aspect, voice & mood">
              <dl className="grid gap-3 sm:grid-cols-2">
                <div>
                  <dt className="text-xs text-muted-foreground">Tense</dt>
                  <dd className="text-base text-foreground">
                    {analysis.verb_system.tense}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Aspect</dt>
                  <dd className="text-base text-foreground">
                    {analysis.verb_system.aspect}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Voice</dt>
                  <dd className="text-base text-foreground">
                    {analysis.verb_system.voice}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs text-muted-foreground">Mood</dt>
                  <dd className="text-base text-foreground">
                    {analysis.verb_system.mood}
                  </dd>
                </div>
              </dl>
              <p className="mt-3 text-sm text-muted-foreground">
                {analysis.verb_system.note}
              </p>
            </ExpandableSection>

            <ExpandableSection title="Patterns & concepts">
              <ul className="space-y-3">
                {analysis.patterns.map((p, idx) => (
                  <li key={idx} className="space-y-1">
                    <p className="font-reading text-lg font-medium text-foreground">
                      {p.pattern}
                    </p>
                    <p className="text-sm font-medium text-primary">
                      {p.concept}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {p.explanation}
                    </p>
                  </li>
                ))}
              </ul>
            </ExpandableSection>

            <ExpandableSection title="Alternate readings & ambiguity">
              <ul className="space-y-2 text-base text-muted-foreground">
                {analysis.alternate_readings.map((note, idx) => (
                  <li key={idx}>{note}</li>
                ))}
              </ul>
            </ExpandableSection>
          </div>
        </section>
      ) : null}

      {/* Saved Collection */}
      <section aria-label="Saved learning items" className="space-y-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border pb-3">
          <h2 className="font-reading text-2xl font-medium text-foreground">
            Saved collection
          </h2>
          {itemsQuery.data ? (
            <span className="text-sm text-muted-foreground">
              {filteredItems.length} of {itemsQuery.data.items.length} items
            </span>
          ) : null}
        </div>

        {/* Search & Filter Row */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <Input
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search saved words, phrases, or sources…"
              aria-label="Search saved learning items"
              className="bg-surface pl-9"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Select
              value={typeFilter}
              onValueChange={(val) =>
                setTypeFilter(val as LearningItemType | 'all')
              }
            >
              <SelectTrigger
                aria-label="Filter by item type"
                className="min-w-[140px]"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All types</SelectItem>
                {(Object.keys(ITEM_TYPE_LABELS) as LearningItemType[]).map(
                  (k) => (
                    <SelectItem key={k} value={k}>
                      {ITEM_TYPE_LABELS[k]}
                    </SelectItem>
                  ),
                )}
              </SelectContent>
            </Select>

            <Select
              value={cefrFilter}
              onValueChange={(val) =>
                setCefrFilter(val as CefrEstimate | 'all')
              }
            >
              <SelectTrigger
                aria-label="Filter by estimated CEFR level"
                className="min-w-[155px]"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All CEFR estimates</SelectItem>
                {CEFR_OPTIONS.map((lvl) => (
                  <SelectItem key={lvl} value={lvl}>
                    ~{lvl}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>

        {itemsQuery.isLoading ? (
          <LoadingState label="Loading your saved collection…" lines={4} />
        ) : itemsQuery.isError ? (
          <ErrorState
            code={extractApiError(itemsQuery.error).code}
            message={extractApiError(itemsQuery.error).message}
            onRetry={() => void itemsQuery.refetch()}
          />
        ) : filteredItems.length === 0 ? (
          <EmptyState
            title={
              (itemsQuery.data?.items.length ?? 0) === 0
                ? 'Your collection is empty'
                : 'No saved items match these filters'
            }
            description={
              (itemsQuery.data?.items.length ?? 0) === 0
                ? 'Select a sentence above and save words, phrases, or grammar patterns to review them later.'
                : 'Try clearing your search term or switching the type filter.'
            }
            action={
              searchQuery || typeFilter !== 'all' || cefrFilter !== 'all' ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setSearchQuery('')
                    setTypeFilter('all')
                    setCefrFilter('all')
                  }}
                >
                  Clear filters
                </Button>
              ) : undefined
            }
          />
        ) : (
          <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
            {filteredItems.map((item) => (
              <li key={item.id} className="space-y-2.5 px-5 py-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                      <span className="font-medium text-primary">
                        {ITEM_TYPE_LABELS[item.item_type]}
                      </span>
                      {item.cefr_estimate ? (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>Est. {item.cefr_estimate}</span>
                        </>
                      ) : null}
                      <span aria-hidden="true">·</span>
                      <span>Saved {formatShortDate(item.created_at)}</span>
                    </div>
                    <h3 className="font-reading text-2xl font-medium text-foreground">
                      {item.source_text}
                    </h3>
                    <p className="text-base text-foreground/90">
                      {item.target_text}
                    </p>
                  </div>

                  <div className="flex shrink-0 items-center gap-1">
                    <Button
                      asChild
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      title="Open sentence in Grammar Tree"
                    >
                      <Link
                        to="/grammar-tree"
                        search={{ sentence: item.context }}
                        aria-label={`Open "${item.source_text}" in Grammar Tree`}
                      >
                        <GitFork className="size-4 text-muted-foreground" />
                      </Link>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Delete "${item.source_text}"`}
                      disabled={deleteMutation.isPending}
                      onClick={() => deleteMutation.mutate(item.id)}
                      className="text-muted-foreground hover:text-destructive"
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>

                <p className="font-reading border-l-2 border-border pl-3.5 text-base italic text-muted-foreground">
                  “{item.context}”
                </p>

                <p className="text-sm leading-relaxed text-muted-foreground">
                  {item.explanation}
                </p>

                {item.source_title || item.source_url ? (
                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs text-muted-foreground">
                    <span>Source: {item.source_title ?? item.source_url}</span>
                    {item.source_url ? (
                      <a
                        href={item.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-primary hover:underline"
                      >
                        Open link
                        <ExternalLink className="size-3" />
                      </a>
                    ) : null}
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </PageFrame>
  )
}

function ExpandableSection({
  title,
  defaultOpen = false,
  children,
}: {
  title: string
  defaultOpen?: boolean
  children: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)

  return (
    <div className="py-3">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between py-1 text-left text-base font-medium text-foreground transition-colors hover:text-primary"
      >
        <span>{title}</span>
        <ChevronRight
          className={cn(
            'size-4 text-muted-foreground transition-transform duration-200',
            open && 'rotate-90',
          )}
          aria-hidden="true"
        />
      </button>
      <AnimatePresence initial={false}>
        {open ? (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.22, ease: DESK_EASE }}
            className="overflow-hidden"
          >
            <div className="pt-3 pb-2">{children}</div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
