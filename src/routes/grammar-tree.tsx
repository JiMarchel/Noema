import { useEffect, useMemo, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import { z } from 'zod'
import {
  ArrowRight,
  BookmarkCheck,
  BookmarkPlus,
  ChevronsDownUp,
  ChevronsUpDown,
  CornerLeftUp,
  Info,
  RotateCcw,
  X,
} from 'lucide-react'
import {
  DEFAULT_GRAMMAR_SENTENCE,
  createLearningItem,
  extractApiError,
  fetchGrammarTree,
  queryKeys
  
} from '#/lib/api'
import type {TreeType} from '#/lib/api';
import {
  collectAllBranchIds,
  indexGrammarTree
  
} from '#/lib/grammar-span'
import type {IndexedGrammarNode} from '#/lib/grammar-span';
import { usePreferences } from '#/lib/preferences'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { GrammarTreeView } from '#/components/grammar/GrammarTreeView'
import { GrammarPracticeMode } from '#/components/grammar/GrammarPracticeMode'
import {
  AiNotice,
  DESK_EASE,
  EmptyState,
  ErrorState,
  LoadingState,
  PageFrame,
  PageHeader,
  RoleLabel,
  getRoleColors,
  inferRoleKind,
} from '#/components/shared/StateViews'
import { cn } from '#/lib/utils'
import { buildPageHead } from '#/lib/seo'

const GrammarTreeSearchSchema = z.object({
  sentence: z.string().optional(),
  mode: z.enum(['explore', 'practice']).optional(),
})

export const Route = createFileRoute('/grammar-tree')({
  head: () =>
    buildPageHead({
      title: 'Grammar Tree — Interactive Sentence Structure & Practice',
      description:
        'Visualize constituency and dependency grammar trees for English sentences, highlight phrase spans, and practice dissecting clauses with tutor hints.',
      path: '/grammar-tree',
    }),
  validateSearch: (search) => GrammarTreeSearchSchema.parse(search),
  component: GrammarTreePage,
})

function GrammarTreePage() {
  const { sentence: initialSearchSentence, mode: initialMode } =
    Route.useSearch()
  const { language } = usePreferences()
  const queryClient = useQueryClient()

  const startingSentence =
    initialSearchSentence?.trim() || DEFAULT_GRAMMAR_SENTENCE

  const [pageMode, setPageMode] = useState<'explore' | 'practice'>(
    initialMode ?? 'explore',
  )
  const [draftSentence, setDraftSentence] = useState(startingSentence)
  const [activeSentence, setActiveSentence] = useState(startingSentence)
  const [treeType, setTreeType] = useState<TreeType>('constituency')
  const [expandedIds, setExpandedIds] = useState<Set<string>>(() => new Set())
  const [selectedId, setSelectedId] = useState<string>('root')
  const [focusedId, setFocusedId] = useState<string>('root')
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false)
  const [savedNotice, setSavedNotice] = useState(false)

  useEffect(() => {
    if (initialSearchSentence && initialSearchSentence.trim()) {
      const next = initialSearchSentence.trim()
      setDraftSentence(next)
      setActiveSentence(next)
      setPageMode('explore')
    }
  }, [initialSearchSentence])

  useEffect(() => {
    if (initialMode) {
      setPageMode(initialMode)
    }
  }, [initialMode])

  const treeQuery = useQuery({
    queryKey: queryKeys.grammarTree(activeSentence, treeType, language),
    queryFn: () =>
      fetchGrammarTree({
        sentence: activeSentence,
        tree_type: treeType,
        language,
      }),
    enabled: pageMode === 'explore',
    staleTime: Infinity,
    gcTime: 1000 * 60 * 60,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    refetchOnMount: false,
    retry: false,
  })

  const regenerateMutation = useMutation({
    mutationFn: () =>
      fetchGrammarTree(
        {
          sentence: activeSentence,
          tree_type: treeType,
          language,
        },
        { forceRefresh: true },
      ),
    onSuccess: (freshTree) => {
      queryClient.setQueryData(
        queryKeys.grammarTree(activeSentence, treeType, language),
        freshTree,
      )
    },
  })

  const indexed = useMemo(() => {
    if (!treeQuery.data) return null
    return indexGrammarTree(treeQuery.data.sentence, treeQuery.data.root)
  }, [treeQuery.data])

  // Expand all branches by default whenever a new tree loads
  useEffect(() => {
    if (!indexed) return
    const branches = collectAllBranchIds(indexed.rootNode)
    setExpandedIds(new Set(branches))
    const defaultSelect = indexed.rootNode.children[0]?.id ?? indexed.rootNode.id
    setSelectedId(defaultSelect)
    setFocusedId(defaultSelect)
    setSavedNotice(false)
  }, [indexed])

  useEffect(() => {
    if (!mobileDrawerOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileDrawerOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [mobileDrawerOpen])

  const saveMutation = useMutation({
    mutationFn: () => {
      const tree = treeQuery.data
      if (!tree) throw new Error('No sentence loaded')
      return createLearningItem({
        item_type: 'sentence',
        source_text: tree.sentence,
        target_text:
          language === 'id'
            ? `Struktur kalimat (${tree.tree_type})`
            : `Sentence structure (${tree.tree_type})`,
        context: tree.sentence,
        explanation:
          tree.notes[0] ?? tree.root.explanation,
        source_title: 'Grammar Tree study',
        cefr_estimate: 'B1',
      })
    },
    onSuccess: () => {
      setSavedNotice(true)
      void queryClient.invalidateQueries({ queryKey: queryKeys.learningItems })
      void queryClient.invalidateQueries({ queryKey: queryKeys.dueReviews })
    },
  })

  const selectedNode: IndexedGrammarNode | null =
    (indexed && indexed.nodeMap.get(selectedId)) ?? indexed?.rootNode ?? null

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    const cleaned = draftSentence.trim()
    if (!cleaned) return
    setActiveSentence(cleaned)
    setSavedNotice(false)
  }

  function handleSelectNode(id: string, openMobile = false) {
    setSelectedId(id)
    setFocusedId(id)
    if (openMobile && typeof window !== 'undefined' && window.innerWidth < 1024) {
      setMobileDrawerOpen(true)
    }
  }

  function handleToggleExpand(id: string) {
    setExpandedIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) {
        next.delete(id)
      } else {
        next.add(id)
      }
      return next
    })
  }

  function handleExpandAll() {
    if (!indexed) return
    setExpandedIds(new Set(collectAllBranchIds(indexed.rootNode)))
  }

  function handleCollapseAll() {
    if (!indexed) return
    setExpandedIds(new Set([indexed.rootNode.id]))
  }

  const parsedError = treeQuery.isError
    ? extractApiError(treeQuery.error)
    : null
  const isDependencyUnavailable = parsedError?.code === 'DEPENDENCY_UNAVAILABLE'

  return (
    <PageFrame className="max-w-6xl">
      <PageHeader
        title="Grammar Tree"
        description={
          pageMode === 'practice'
            ? language === 'id'
              ? 'Latih kemampuan membedah kalimat sendiri: tandai peran gramatikal langsung di kalimat atau lengkapi cabang pohon yang kosong.'
              : 'Practice dissecting sentences yourself: mark grammatical roles directly on the sentence or complete missing tree branches.'
            : language === 'id'
              ? 'Urai satu kalimat menjadi struktur frasa atau dependensi. Pilih setiap simpul untuk melihat peran dan alasannya.'
              : 'Unpack one sentence into phrase or dependency structure. Select any node to highlight its span and read why it works.'
        }
        actions={
          <div
            role="tablist"
            aria-label="Grammar Tree mode"
            className="inline-flex rounded-md border border-border bg-surface p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={pageMode === 'explore'}
              onClick={() => setPageMode('explore')}
              className={cn(
                'rounded px-3.5 py-1.5 text-sm font-medium transition-colors duration-200',
                pageMode === 'explore'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {language === 'id' ? 'Explore' : 'Explore'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={pageMode === 'practice'}
              onClick={() => setPageMode('practice')}
              className={cn(
                'rounded px-3.5 py-1.5 text-sm font-medium transition-colors duration-200',
                pageMode === 'practice'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              {language === 'id' ? 'Latihan bedah' : 'Practice'}
            </button>
          </div>
        }
      />

      {pageMode === 'practice' ? (
        <GrammarPracticeMode
          onOpenInExplore={(sentence) => {
            setDraftSentence(sentence)
            setActiveSentence(sentence)
            setTreeType('constituency')
            setPageMode('explore')
          }}
        />
      ) : (
        <>
          {/* Sentence Input Bar */}
          <section aria-label="Sentence input" className="mb-8 space-y-2.5">
        <form
          onSubmit={handleSubmit}
          className="flex flex-col gap-2.5 sm:flex-row sm:items-center"
        >
          <label htmlFor="grammar-sentence-input" className="sr-only">
            Sentence to parse
          </label>
          <Input
            id="grammar-sentence-input"
            value={draftSentence}
            onChange={(e) => setDraftSentence(e.target.value)}
            placeholder="Enter an English sentence to inspect…"
            className="h-11 bg-surface text-base"
          />
          <Button type="submit" size="lg" className="h-11 shrink-0 px-5">
            Build grammar tree
          </Button>
        </form>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <AiNotice language={language} />
          {activeSentence !== DEFAULT_GRAMMAR_SENTENCE ? (
            <button
              type="button"
              onClick={() => {
                setDraftSentence(DEFAULT_GRAMMAR_SENTENCE)
                setActiveSentence(DEFAULT_GRAMMAR_SENTENCE)
              }}
              className="text-sm font-medium text-primary underline-offset-4 hover:underline"
            >
              Restore featured example
            </button>
          ) : null}
        </div>
      </section>

      {/* Tabs + Controls Strip */}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-border pb-4">
        <div
          role="tablist"
          aria-label="Tree representation"
          className="inline-flex rounded-md border border-border bg-surface p-0.5"
        >
          {(['constituency', 'dependency'] as const).map((tab) => {
            const active = treeType === tab
            return (
              <button
                key={tab}
                role="tab"
                type="button"
                aria-selected={active}
                onClick={() => setTreeType(tab)}
                className={cn(
                  'rounded px-3.5 py-1.5 text-sm font-medium transition-colors duration-200',
                  active
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {tab === 'constituency' ? 'Constituency' : 'Dependency'}
              </button>
            )
          })}
        </div>

        {treeQuery.data ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm text-muted-foreground">
              Confidence:{' '}
              <strong className="font-medium text-foreground">
                {treeQuery.data.confidence === 'high'
                  ? 'High'
                  : treeQuery.data.confidence === 'medium'
                    ? 'Medium'
                    : 'Low (simplified view)'}
              </strong>
            </span>
            <span className="text-border" aria-hidden="true">
              |
            </span>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleExpandAll}
            >
              <ChevronsUpDown className="size-3.5" />
              Expand all
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={handleCollapseAll}
            >
              <ChevronsDownUp className="size-3.5" />
              Collapse
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={regenerateMutation.isPending}
              onClick={() => regenerateMutation.mutate()}
              title={
                language === 'id'
                  ? 'Buat ulang pohon ini dengan AI (mengabaikan cache)'
                  : 'Regenerate this tree with AI (bypassing cache)'
              }
            >
              <RotateCcw className="size-3.5" />
              {regenerateMutation.isPending ? 'Regenerating…' : 'Regenerate'}
            </Button>
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={saveMutation.isPending || savedNotice}
              onClick={() => saveMutation.mutate()}
            >
              {savedNotice ? (
                <>
                  <BookmarkCheck className="size-3.5 text-primary" />
                  Saved
                </>
              ) : (
                <>
                  <BookmarkPlus className="size-3.5" />
                  {saveMutation.isPending
                    ? 'Saving…'
                    : 'Save as learning item'}
                </>
              )}
            </Button>
          </div>
        ) : null}
      </div>

      {/* Main Study Area */}
      {treeQuery.isLoading ? (
        <LoadingState label="Building grammar tree…" lines={5} />
      ) : isDependencyUnavailable ? (
        <div className="rounded-lg border border-border bg-surface p-6">
          <h2 className="font-reading text-2xl font-medium text-foreground">
            Dependency view is unavailable for this sentence
          </h2>
          <p className="mt-2 max-w-2xl text-base text-muted-foreground">
            {parsedError.message}
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button
              type="button"
              onClick={() => setTreeType('constituency')}
            >
              View constituency structure
            </Button>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setDraftSentence(DEFAULT_GRAMMAR_SENTENCE)
                setActiveSentence(DEFAULT_GRAMMAR_SENTENCE)
              }}
            >
              Try featured sentence in Dependency view
            </Button>
          </div>
        </div>
      ) : treeQuery.isError && parsedError ? (
        <ErrorState
          code={parsedError.code}
          message={parsedError.message}
          onRetry={() => void treeQuery.refetch()}
        />
      ) : !treeQuery.data || !indexed ? (
        <EmptyState
          title="Enter a sentence to explore its structure"
          description="Type any English sentence above to inspect how its phrases and clauses fit together."
        />
      ) : (
        <div className="space-y-8">
          {/* Hero Sentence with Gliding Span Highlight */}
          <section
            aria-label="Focused sentence"
            className="rounded-lg border border-border bg-surface px-6 py-8 sm:px-9 sm:py-10"
          >
            <HeroSentenceHighlight
              sentence={treeQuery.data.sentence}
              selectedNode={selectedNode}
            />

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <span>Roles:</span>
                <RoleLabel label="Subject" role="subject" />
                <RoleLabel label="Predicate" role="predicate" />
                <RoleLabel label="Object" role="object" />
                <RoleLabel label="Modifier" role="modifier" />
              </div>

              {savedNotice ? (
                <Link
                  to="/mining"
                  className="inline-flex items-center gap-1 text-sm font-medium text-primary no-underline hover:underline"
                >
                  View in Sentence Mining
                  <ArrowRight className="size-3.5" />
                </Link>
              ) : null}
            </div>
          </section>

          {/* Two-column Tree + Inspector Panel (Desktop) */}
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-start">
            <section
              aria-label="Interactive grammar tree"
              className="rounded-lg border border-border bg-surface p-4 sm:p-6"
            >
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <h2 className="font-reading text-xl font-medium text-foreground">
                  {treeQuery.data.tree_type === 'constituency'
                    ? 'Phrase structure'
                    : 'Dependency relations'}
                </h2>
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <Link
                    to="/guide"
                    className="font-medium text-primary no-underline hover:underline"
                  >
                    {language === 'id'
                      ? 'Arti label (NP, VP, RelCl…)'
                      : 'Label glossary'}
                  </Link>
                  <span className="hidden sm:inline" aria-hidden="true">
                    ·
                  </span>
                  <span className="hidden sm:inline">
                    Use arrow keys &amp; Enter to navigate
                  </span>
                </div>
              </div>

              <GrammarTreeView
                rootNode={indexed.rootNode}
                nodeMap={indexed.nodeMap}
                expandedIds={expandedIds}
                selectedId={selectedNode?.id ?? indexed.rootNode.id}
                focusedId={focusedId}
                onToggleExpand={handleToggleExpand}
                onExpand={(id) =>
                  setExpandedIds((prev) => new Set(prev).add(id))
                }
                onCollapse={(id) =>
                  setExpandedIds((prev) => {
                    const next = new Set(prev)
                    next.delete(id)
                    return next
                  })
                }
                onSelect={handleSelectNode}
                onFocusChange={setFocusedId}
              />
            </section>

            {/* Desktop Inspector Side Panel */}
            <aside
              aria-label="Selected node explanation"
              className="hidden lg:sticky lg:top-20 lg:block"
            >
              <AnimatePresence mode="wait">
                {selectedNode ? (
                  <motion.div
                    key={selectedNode.id}
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -6 }}
                    transition={{ duration: 0.22, ease: DESK_EASE }}
                    className="rounded-lg border border-border bg-surface p-6"
                  >
                    <NodeInspectorContent
                      node={selectedNode}
                      nodeMap={indexed.nodeMap}
                      onJump={(id) => handleSelectNode(id, false)}
                    />
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </aside>
          </div>

          {/* Mobile Selected Node Summary Bar (tap to open drawer) */}
          {selectedNode ? (
            <div className="lg:hidden">
              <button
                type="button"
                onClick={() => setMobileDrawerOpen(true)}
                className="flex w-full items-center justify-between rounded-lg border border-border bg-surface px-4 py-3.5 text-left transition-colors hover:bg-accent/50"
              >
                <div className="min-w-0 space-y-1">
                  <RoleLabel
                    label={`${selectedNode.node.label} · ${selectedNode.node.function}`}
                    role={inferRoleKind(
                      `${selectedNode.node.function} ${selectedNode.node.label}`,
                    )}
                  />
                  <p className="font-reading truncate text-lg text-foreground">
                    {selectedNode.node.text}
                  </p>
                </div>
                <span className="ml-3 shrink-0 text-sm font-medium text-primary">
                  Inspect
                </span>
              </button>
            </div>
          ) : null}

          {/* Parse Notes */}
          {treeQuery.data.notes.length > 0 ? (
            <section
              aria-label="Study notes"
              className="border-t border-border pt-6"
            >
              <div className="mb-3 flex items-center gap-2 text-sm font-medium text-foreground">
                <Info className="size-4 text-primary" aria-hidden="true" />
                <span>Notes on this parse</span>
              </div>
              <ul className="space-y-2 text-base text-muted-foreground">
                {treeQuery.data.notes.map((note, idx) => (
                  <li key={idx} className="leading-relaxed">
                    • {note}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {regenerateMutation.isError ? (
            <ErrorState
              code={extractApiError(regenerateMutation.error).code}
              message={extractApiError(regenerateMutation.error).message}
              onRetry={() => regenerateMutation.mutate()}
            />
          ) : null}

          {saveMutation.isError ? (
            <ErrorState
              code={extractApiError(saveMutation.error).code}
              message={extractApiError(saveMutation.error).message}
              onRetry={() => saveMutation.mutate()}
            />
          ) : null}
        </div>
      )}
        </>
      )}

      {/* Mobile Node Inspector Drawer */}
      <AnimatePresence>
        {mobileDrawerOpen && selectedNode && indexed ? (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: DESK_EASE }}
              onClick={() => setMobileDrawerOpen(false)}
              className="fixed inset-0 z-40 bg-black/40 lg:hidden"
              aria-hidden="true"
            />
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Grammar node details"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.25, ease: DESK_EASE }}
              className="fixed inset-x-0 bottom-0 z-50 max-h-[82dvh] overflow-y-auto rounded-t-xl border-t border-border bg-surface px-5 pt-4 pb-8 lg:hidden"
            >
              <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
                <span className="font-reading text-lg font-medium text-foreground">
                  Node explanation
                </span>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  aria-label="Close node details"
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>
              <NodeInspectorContent
                node={selectedNode}
                nodeMap={indexed.nodeMap}
                onJump={(id) => handleSelectNode(id, false)}
              />
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>
    </PageFrame>
  )
}

function HeroSentenceHighlight({
  sentence,
  selectedNode,
}: {
  sentence: string
  selectedNode: IndexedGrammarNode | null
}) {
  const span = selectedNode?.span ?? null
  const roleKind = selectedNode
    ? inferRoleKind(`${selectedNode.node.function} ${selectedNode.node.label}`)
    : 'neutral'
  const palette = getRoleColors(roleKind)

  if (!span || span.start < 0 || span.end > sentence.length || span.start >= span.end) {
    return <p className="focus-sentence text-foreground">{sentence}</p>
  }

  const before = sentence.slice(0, span.start)
  const target = sentence.slice(span.start, span.end)
  const after = sentence.slice(span.end)

  return (
    <div className="space-y-3">
      <p className="focus-sentence text-foreground">
        <span>{before}</span>
        <span className="relative inline-block px-1">
          <motion.span
            layoutId="grammar-span-highlight"
            transition={{ duration: 0.24, ease: DESK_EASE }}
            className="pointer-events-none absolute inset-0 rounded"
            style={{
              backgroundColor: palette.background,
              borderBottom: `2px solid ${palette.color}`,
            }}
            aria-hidden="true"
          />
          <span className="relative">{target}</span>
        </span>
        <span>{after}</span>
      </p>

      {selectedNode ? (
        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <span>Selected span:</span>
          <RoleLabel
            label={`${selectedNode.node.label} · ${selectedNode.node.function}`}
            role={roleKind}
          />
        </div>
      ) : null}
    </div>
  )
}

function NodeInspectorContent({
  node,
  nodeMap,
  onJump,
}: {
  node: IndexedGrammarNode
  nodeMap: Map<string, IndexedGrammarNode>
  onJump: (id: string) => void
}) {
  const roleKind = inferRoleKind(`${node.node.function} ${node.node.label}`)
  const parent = node.parentId ? nodeMap.get(node.parentId) ?? null : null

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <RoleLabel
          label={`${node.node.label} · ${node.node.function}`}
          role={roleKind}
        />
        <p className="font-reading text-2xl leading-snug text-foreground">
          “{node.node.text}”
        </p>
      </div>

      <div className="border-t border-border pt-4">
        <h3 className="font-sans text-sm font-medium text-muted-foreground">
          Why it works here
        </h3>
        <p className="mt-1.5 text-base leading-relaxed text-foreground">
          {node.node.explanation}
        </p>
      </div>

      {node.node.grammar_concept_id ? (
        <div className="border-t border-border pt-4 text-sm">
          <span className="text-muted-foreground">Concept: </span>
          <span className="font-medium text-foreground">
            {node.node.grammar_concept_id.replace(/-/g, ' ')}
          </span>
        </div>
      ) : null}

      {parent || node.children.length > 0 ? (
        <div className="space-y-3 border-t border-border pt-4">
          {parent ? (
            <button
              type="button"
              onClick={() => onJump(parent.id)}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
            >
              <CornerLeftUp className="size-3.5" />
              Up to {parent.node.label} ({parent.node.function})
            </button>
          ) : null}

          {node.children.length > 0 ? (
            <div className="space-y-1.5">
              <p className="text-xs text-muted-foreground">Inside this unit:</p>
              <div className="flex flex-wrap gap-1.5">
                {node.children.map((child) => (
                  <button
                    key={child.id}
                    type="button"
                    onClick={() => onJump(child.id)}
                    className="rounded border border-border bg-background px-2.5 py-1 text-sm text-foreground transition-colors hover:bg-accent"
                  >
                    {child.node.label}: {child.node.text}
                  </button>
                ))}
              </div>
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
