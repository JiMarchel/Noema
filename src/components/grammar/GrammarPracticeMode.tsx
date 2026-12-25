import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import {
  CheckCircle2,
  Eye,
  GitFork,
  Highlighter,
  Lightbulb,
  Network,
  RotateCcw,
} from 'lucide-react'
import {
  checkGrammarPracticeSpans,
  checkGrammarPracticeTree,
  extractApiError,
  fetchGrammarPracticeExercises,
  queryKeys,
} from '#/lib/api'
import type {
  CheckPracticeResponse,
  GrammarNode,
  GrammarPracticeExercise,
  PracticeTreeBlank,
} from '#/lib/api'
import { usePreferences } from '#/lib/preferences'
import { Button } from '#/components/ui/button'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select'
import {
  DESK_EASE,
  EmptyState,
  ErrorState,
  LoadingState,
  RoleLabel,
  getRoleColors,
  inferRoleKind,
} from '#/components/shared/StateViews'
import { cn } from '#/lib/utils'

type PracticeStyle = 'spans' | 'tree'

interface WordToken {
  index: number
  word: string
  trailingPunct: string
}

function tokenizeSentence(sentence: string): WordToken[] {
  const parts = sentence.trim().split(/\s+/).filter(Boolean)
  return parts.map((raw, index) => {
    const match = raw.match(/^(.*?)([.,!?;:]*)$/)
    return {
      index,
      word: match?.[1] ?? raw,
      trailingPunct: match?.[2] ?? '',
    }
  })
}

function selectionToText(tokens: WordToken[], indices: number[]): string {
  const sorted = [...indices].sort((a, b) => a - b)
  return sorted
    .map((idx) => tokens[idx]?.word ?? '')
    .filter(Boolean)
    .join(' ')
}

export function GrammarPracticeMode({
  onOpenInExplore,
}: {
  onOpenInExplore: (sentence: string) => void
}) {
  const { language } = usePreferences()
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('')
  const [practiceStyle, setPracticeStyle] = useState<PracticeStyle>('spans')

  const exercisesQuery = useQuery({
    queryKey: queryKeys.grammarPractice(language),
    queryFn: () => fetchGrammarPracticeExercises(language),
  })

  const exercises = exercisesQuery.data?.exercises ?? []

  const activeExercise: GrammarPracticeExercise | null = useMemo(() => {
    if (exercises.length === 0) return null
    return (
      exercises.find((e) => e.id === selectedExerciseId) ??
      exercises.at(0) ??
      null
    )
  }, [exercises, selectedExerciseId])

  if (exercisesQuery.isLoading) {
    return <LoadingState label="Loading practice sentences…" lines={4} />
  }

  if (exercisesQuery.isError) {
    const err = extractApiError(exercisesQuery.error)
    return (
      <ErrorState
        code={err.code}
        message={err.message}
        onRetry={() => void exercisesQuery.refetch()}
      />
    )
  }

  if (!activeExercise) {
    return (
      <EmptyState
        title="No practice exercises available"
        description="Check back once exercises are configured."
      />
    )
  }

  return (
    <div className="space-y-8">
      {/* Exercise Picker + Style Switch */}
      <section
        aria-label="Practice controls"
        className="space-y-4 rounded-lg border border-border bg-surface p-5"
      >
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-1">
            <p className="text-xs text-muted-foreground">
              {language === 'id'
                ? 'Pilih kalimat tantangan'
                : 'Choose a practice sentence'}
            </p>
            <div className="flex flex-wrap gap-2">
              {exercises.map((ex, idx) => {
                const isActive = ex.id === activeExercise.id
                return (
                  <button
                    key={ex.id}
                    type="button"
                    onClick={() => setSelectedExerciseId(ex.id)}
                    className={cn(
                      'rounded-md border px-3 py-1.5 text-sm font-medium transition-colors duration-200',
                      isActive
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground',
                    )}
                  >
                    {idx + 1}. {ex.cefr_estimate}
                  </button>
                )
              })}
            </div>
          </div>

          <div
            role="tablist"
            aria-label="Practice style"
            className="inline-flex self-start rounded-md border border-border bg-background p-0.5"
          >
            <button
              type="button"
              role="tab"
              aria-selected={practiceStyle === 'spans'}
              onClick={() => setPracticeStyle('spans')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-sm font-medium transition-colors duration-200',
                practiceStyle === 'spans'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Highlighter className="size-3.5" aria-hidden="true" />
              {language === 'id' ? 'Tandai peran' : 'Mark spans'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={practiceStyle === 'tree'}
              onClick={() => setPracticeStyle('tree')}
              className={cn(
                'inline-flex items-center gap-1.5 rounded px-3 py-1.5 text-sm font-medium transition-colors duration-200',
                practiceStyle === 'tree'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Network className="size-3.5" aria-hidden="true" />
              {language === 'id' ? 'Lengkapi pohon' : 'Complete tree'}
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-sm text-muted-foreground">
          <span>
            {language === 'id' ? 'Fokus latihan: ' : 'Focus: '}
            <strong className="font-medium text-foreground">
              {language === 'id'
                ? activeExercise.focus_topic_id
                : activeExercise.focus_topic_en}
            </strong>{' '}
            (Est. {activeExercise.cefr_estimate})
          </span>
          <button
            type="button"
            onClick={() => onOpenInExplore(activeExercise.sentence)}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary hover:underline"
          >
            <GitFork className="size-3.5" />
            {language === 'id'
              ? 'Buka pohon penuh di Explore'
              : 'Open full tree in Explore'}
          </button>
        </div>
      </section>

      <AnimatePresence mode="wait">
        {practiceStyle === 'spans' ? (
          <motion.div
            key={`spans-${activeExercise.id}`}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.22, ease: DESK_EASE }}
          >
            <SpanMarkingExercise
              exercise={activeExercise}
              onOpenInExplore={onOpenInExplore}
            />
          </motion.div>
        ) : (
          <motion.div
            key={`tree-${activeExercise.id}`}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.22, ease: DESK_EASE }}
          >
            <TreeCompletionExercise
              exercise={activeExercise}
              onOpenInExplore={onOpenInExplore}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Mode A: Mark Spans (Click words to assign Subject/Predicate/Object/Mod)    */
/* -------------------------------------------------------------------------- */

function SpanMarkingExercise({
  exercise,
  onOpenInExplore,
}: {
  exercise: GrammarPracticeExercise
  onOpenInExplore: (sentence: string) => void
}) {
  const { language } = usePreferences()
  const tokens = useMemo(
    () => tokenizeSentence(exercise.sentence),
    [exercise.sentence],
  )

  const [activeTaskId, setActiveTaskId] = useState<string>(
    exercise.span_tasks.at(0)?.id ?? '',
  )
  const [selectedByTask, setSelectedByTask] = useState<
    Record<string, number[]>
  >({})
  const [hintTaskIds, setHintTaskIds] = useState<Set<string>>(() => new Set())
  const [revealed, setRevealed] = useState(false)
  const [feedback, setFeedback] = useState<CheckPracticeResponse | null>(null)

  useEffect(() => {
    setActiveTaskId(exercise.span_tasks.at(0)?.id ?? '')
    setSelectedByTask({})
    setHintTaskIds(new Set())
    setRevealed(false)
    setFeedback(null)
  }, [exercise.id, exercise.span_tasks])

  const activeTask =
    exercise.span_tasks.find((t) => t.id === activeTaskId) ??
    exercise.span_tasks.at(0)

  const activeIndices = activeTask ? (selectedByTask[activeTask.id] ?? []) : []
  const activePalette = activeTask
    ? getRoleColors(activeTask.role_kind)
    : getRoleColors('neutral')

  const checkMutation = useMutation({
    mutationFn: () => {
      const answers: Record<string, string> = {}
      for (const task of exercise.span_tasks) {
        answers[task.id] = selectionToText(
          tokens,
          selectedByTask[task.id] ?? [],
        )
      }
      return checkGrammarPracticeSpans({
        exercise_id: exercise.id,
        language,
        answers,
      })
    },
    onSuccess: (res) => {
      setFeedback(res)
    },
  })

  function handleTokenClick(tokenIndex: number) {
    if (!activeTask) return
    setFeedback(null)

    setSelectedByTask((prev) => {
      const current = prev[activeTask.id] ?? []
      if (current.length === 0) {
        return { ...prev, [activeTask.id]: [tokenIndex] }
      }

      // Clicking the only selected token clears it
      if (current.length === 1 && current[0] === tokenIndex) {
        return { ...prev, [activeTask.id]: [] }
      }

      const min = Math.min(...current)
      const max = Math.max(...current)

      // If clicking inside an existing range: shrink from edges or reset to single token
      if (tokenIndex === min) {
        return {
          ...prev,
          [activeTask.id]: current.filter((i) => i !== tokenIndex),
        }
      }
      if (tokenIndex === max) {
        return {
          ...prev,
          [activeTask.id]: current.filter((i) => i !== tokenIndex),
        }
      }

      // Otherwise form a clean contiguous span from min/max to the clicked word
      const nextStart = Math.min(min, tokenIndex)
      const nextEnd = Math.max(max, tokenIndex)
      const range: number[] = []
      for (let i = nextStart; i <= nextEnd; i++) {
        range.push(i)
      }
      return { ...prev, [activeTask.id]: range }
    })
  }

  function handleReset() {
    setSelectedByTask({})
    setHintTaskIds(new Set())
    setRevealed(false)
    setFeedback(null)
  }

  const feedbackById = useMemo(() => {
    const map = new Map<string, CheckPracticeResponse['results'][number]>()
    for (const r of feedback?.results ?? []) {
      map.set(r.id, r)
    }
    return map
  }, [feedback])

  return (
    <div className="space-y-6">
      {/* Role Selector Strip */}
      <div className="space-y-3">
        <p className="text-sm text-muted-foreground">
          {language === 'id'
            ? '1. Pilih peran di bawah, lalu 2. klik kata awal & kata akhir di kalimat untuk menyorot rentangnya.'
            : '1. Pick a role below, then 2. click words in the sentence to mark its span.'}
        </p>

        <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {exercise.span_tasks.map((task) => {
            const isActive = activeTask?.id === task.id
            const markedText = selectionToText(
              tokens,
              selectedByTask[task.id] ?? [],
            )
            const itemResult = feedbackById.get(task.id)
            const palette = getRoleColors(task.role_kind)

            return (
              <button
                key={task.id}
                type="button"
                onClick={() => setActiveTaskId(task.id)}
                className={cn(
                  'flex flex-col items-start gap-2 rounded-lg border p-3.5 text-left transition-colors duration-200',
                  isActive
                    ? 'border-primary bg-accent/65'
                    : 'border-border bg-surface hover:bg-accent/40',
                )}
              >
                <div className="flex w-full items-center justify-between gap-2">
                  <RoleLabel label={task.role_label} role={task.role_kind} />
                  {itemResult?.status === 'correct' ? (
                    <CheckCircle2
                      className="size-4 shrink-0 text-primary"
                      aria-label="Correct"
                    />
                  ) : null}
                </div>
                <p
                  className="font-reading line-clamp-2 text-base"
                  style={{
                    color: markedText
                      ? palette.color
                      : 'var(--muted-foreground)',
                  }}
                >
                  {markedText
                    ? `“${markedText}”`
                    : language === 'id'
                      ? 'Belum ditandai'
                      : 'Not marked yet'}
                </p>
              </button>
            )
          })}
        </div>
      </div>

      {/* Interactive Hero Sentence */}
      {activeTask ? (
        <section
          aria-label="Interactive sentence word picker"
          className="rounded-lg border border-border bg-surface px-6 py-8 sm:px-9 sm:py-10"
        >
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <RoleLabel
                label={activeTask.role_label}
                role={activeTask.role_kind}
              />
              <span className="text-sm text-muted-foreground">
                {language === 'id'
                  ? activeTask.prompt_id
                  : activeTask.prompt_en}
              </span>
            </div>
            {activeIndices.length > 0 ? (
              <button
                type="button"
                onClick={() =>
                  setSelectedByTask((prev) => ({
                    ...prev,
                    [activeTask.id]: [],
                  }))
                }
                className="text-xs text-muted-foreground hover:text-foreground"
              >
                Clear span
              </button>
            ) : null}
          </div>

          <div
            className="focus-sentence flex flex-wrap items-baseline gap-y-2"
            role="group"
            aria-label={`Select words for ${activeTask.role_label}`}
          >
            {tokens.map((tok) => {
              const isSelected = activeIndices.includes(tok.index)
              return (
                <span key={tok.index} className="inline-flex items-baseline">
                  <button
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => handleTokenClick(tok.index)}
                    className={cn(
                      'rounded px-1.5 py-0.5 transition-colors duration-150',
                      !isSelected && 'hover:bg-accent',
                    )}
                    style={
                      isSelected
                        ? {
                            backgroundColor: activePalette.background,
                            color: 'var(--foreground)',
                            boxShadow: `inset 0 -2px 0 ${activePalette.color}`,
                          }
                        : undefined
                    }
                  >
                    {tok.word}
                  </button>
                  {tok.trailingPunct ? (
                    <span className="text-foreground">{tok.trailingPunct}</span>
                  ) : null}
                  <span className="w-2" aria-hidden="true" />
                </span>
              )
            })}
          </div>

          {/* Per-role hint before checking */}
          <AnimatePresence>
            {hintTaskIds.has(activeTask.id) ? (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2, ease: DESK_EASE }}
                className="mt-6 rounded-md border border-border bg-background p-4 text-base text-foreground"
              >
                <span className="mr-2 font-medium text-primary">Hint:</span>
                <span>
                  {language === 'id' ? activeTask.hint_id : activeTask.hint_en}
                </span>
              </motion.div>
            ) : null}
          </AnimatePresence>

          {/* Action Buttons */}
          <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-border pt-5">
            <Button
              type="button"
              disabled={checkMutation.isPending}
              onClick={() => checkMutation.mutate()}
            >
              {checkMutation.isPending
                ? language === 'id'
                  ? 'Memeriksa…'
                  : 'Checking…'
                : language === 'id'
                  ? 'Cek bedahanku'
                  : 'Check my analysis'}
            </Button>

            <Button
              type="button"
              variant="outline"
              onClick={() =>
                setHintTaskIds((prev) => new Set(prev).add(activeTask.id))
              }
            >
              <Lightbulb className="size-4" />
              {language === 'id' ? 'Minta petunjuk' : 'Give me a hint'}
            </Button>

            <Button
              type="button"
              variant="ghost"
              onClick={() => setRevealed((v) => !v)}
            >
              <Eye className="size-4" />
              {revealed
                ? language === 'id'
                  ? 'Sembunyikan kunci'
                  : 'Hide solution'
                : language === 'id'
                  ? 'Lihat jawaban lengkap'
                  : 'Reveal solution'}
            </Button>

            <Button type="button" variant="ghost" onClick={handleReset}>
              <RotateCcw className="size-3.5" />
              Reset
            </Button>
          </div>
        </section>
      ) : null}

      {/* Check Error */}
      {checkMutation.isError ? (
        <ErrorState
          code={extractApiError(checkMutation.error).code}
          message={extractApiError(checkMutation.error).message}
          onRetry={() => checkMutation.mutate()}
        />
      ) : null}

      {/* Tutor Feedback (Hints first, no answer leak unless revealed or correct) */}
      <AnimatePresence mode="wait">
        {feedback ? (
          <motion.section
            key={`span-fb-${feedback.correct_count}-${revealed}`}
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: DESK_EASE }}
            aria-label="Practice feedback"
            className="space-y-4 rounded-lg border border-border bg-surface p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <h3 className="font-reading text-2xl font-medium text-foreground">
                {feedback.summary}
              </h3>
              {feedback.all_correct ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => onOpenInExplore(exercise.sentence)}
                >
                  <GitFork className="size-3.5" />
                  Open in Explore tree
                </Button>
              ) : null}
            </div>

            <ul className="divide-y divide-border">
              {exercise.span_tasks.map((task) => {
                const res = feedbackById.get(task.id)
                if (!res) return null
                const marked = selectionToText(
                  tokens,
                  selectedByTask[task.id] ?? [],
                )
                return (
                  <li key={task.id} className="space-y-1.5 py-3.5 first:pt-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <RoleLabel
                        label={task.role_label}
                        role={task.role_kind}
                      />
                      <span
                        className="text-xs font-medium"
                        style={{
                          color:
                            res.status === 'correct'
                              ? 'var(--primary)'
                              : res.status === 'partial'
                                ? 'var(--tone-unnatural)'
                                : 'var(--tone-error)',
                        }}
                      >
                        {res.status === 'correct'
                          ? language === 'id'
                            ? 'Tepat'
                            : 'Correct'
                          : res.status === 'partial'
                            ? language === 'id'
                              ? 'Hampir tepat — cek batas frasa'
                              : 'Close — check span boundaries'
                            : res.status === 'empty'
                              ? language === 'id'
                                ? 'Belum diisi'
                                : 'Not marked'
                              : language === 'id'
                                ? 'Coba tinjau lagi'
                                : 'Needs another look'}
                      </span>
                    </div>

                    {marked ? (
                      <p className="font-reading text-lg text-foreground">
                        {language === 'id' ? 'Pilihanmu: ' : 'Your span: '}“
                        {marked}”
                      </p>
                    ) : null}

                    <p className="text-sm leading-relaxed text-muted-foreground">
                      {res.status === 'correct' ? res.explanation : res.hint}
                    </p>
                  </li>
                )
              })}
            </ul>
          </motion.section>
        ) : null}
      </AnimatePresence>

      {/* Revealed Reference Solution */}
      <AnimatePresence>
        {revealed ? (
          <motion.section
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.24, ease: DESK_EASE }}
            aria-label="Reference answer"
            className="space-y-4 rounded-lg border border-border bg-surface p-6"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
              <h3 className="font-reading text-2xl font-medium text-foreground">
                {language === 'id' ? 'Jawaban referensi' : 'Reference breakdown'}
              </h3>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() => onOpenInExplore(exercise.sentence)}
              >
                <GitFork className="size-3.5" />
                {language === 'id' ? 'Lihat pohon penuh' : 'View full tree'}
              </Button>
            </div>
            <ul className="divide-y divide-border">
              {exercise.span_tasks.map((task) => (
                <li key={task.id} className="space-y-1.5 py-3.5 first:pt-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <RoleLabel label={task.role_label} role={task.role_kind} />
                    <span className="font-reading text-xl text-foreground">
                      “{task.expected_text}”
                    </span>
                  </div>
                  <p className="text-sm text-muted-foreground">
                    {language === 'id'
                      ? task.explanation_id
                      : task.explanation_en}
                  </p>
                </li>
              ))}
            </ul>
          </motion.section>
        ) : null}
      </AnimatePresence>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Mode B: Complete the Tree (Fill missing branch labels or text spans)       */
/* -------------------------------------------------------------------------- */

function TreeCompletionExercise({
  exercise,
  onOpenInExplore,
}: {
  exercise: GrammarPracticeExercise
  onOpenInExplore: (sentence: string) => void
}) {
  const { language } = usePreferences()
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [activeBlankId, setActiveBlankId] = useState<string>(
    exercise.tree_blanks.at(0)?.id ?? '',
  )
  const [shownHints, setShownHints] = useState<Set<string>>(() => new Set())
  const [revealed, setRevealed] = useState(false)
  const [feedback, setFeedback] = useState<CheckPracticeResponse | null>(null)

  useEffect(() => {
    setAnswers({})
    setActiveBlankId(exercise.tree_blanks.at(0)?.id ?? '')
    setShownHints(new Set())
    setRevealed(false)
    setFeedback(null)
  }, [exercise.id, exercise.tree_blanks])

  const blanksByPath = useMemo(() => {
    const map = new Map<string, PracticeTreeBlank>()
    for (const b of exercise.tree_blanks) {
      map.set(b.node_path, b)
    }
    return map
  }, [exercise.tree_blanks])

  const feedbackById = useMemo(() => {
    const map = new Map<string, CheckPracticeResponse['results'][number]>()
    for (const r of feedback?.results ?? []) {
      map.set(r.id, r)
    }
    return map
  }, [feedback])

  const checkMutation = useMutation({
    mutationFn: () =>
      checkGrammarPracticeTree({
        exercise_id: exercise.id,
        language,
        answers,
      }),
    onSuccess: (res) => {
      setFeedback(res)
    },
  })

  function handleSelectAnswer(blankId: string, value: string) {
    setAnswers((prev) => ({ ...prev, [blankId]: value }))
    setActiveBlankId(blankId)
    setFeedback(null)
  }

  function handleReset() {
    setAnswers({})
    setShownHints(new Set())
    setRevealed(false)
    setFeedback(null)
  }

  const activeBlank =
    exercise.tree_blanks.find((b) => b.id === activeBlankId) ??
    exercise.tree_blanks.at(0)

  return (
    <div className="space-y-6">
      {/* Reference Sentence Header */}
      <section
        aria-label="Practice sentence"
        className="rounded-lg border border-border bg-surface px-6 py-7 sm:px-9"
      >
        <p className="mb-2 text-xs text-muted-foreground">
          {language === 'id'
            ? `Lengkapi ${exercise.tree_blanks.length} simpul kosong pada pohon di bawah.`
            : `Complete the ${exercise.tree_blanks.length} missing branches in the tree below.`}
        </p>
        <p className="focus-sentence text-foreground">{exercise.sentence}</p>
      </section>

      {/* Interactive Tree with Blank Slots */}
      <section
        aria-label="Fill in missing grammar tree nodes"
        className="rounded-lg border border-border bg-surface p-5 sm:p-6"
      >
        <div className="overflow-x-auto pb-2">
          <div className="min-w-[460px] py-1">
            <PracticeTreeNode
              node={exercise.tree_root}
              path="root"
              blanksByPath={blanksByPath}
              answers={answers}
              feedbackById={feedbackById}
              shownHints={shownHints}
              revealed={revealed}
              language={language}
              onSelectAnswer={handleSelectAnswer}
              onFocusBlank={setActiveBlankId}
            />
          </div>
        </div>

        {/* Active Blank Hint Box */}
        <AnimatePresence>
          {activeBlank && shownHints.has(activeBlank.id) ? (
            <motion.div
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: DESK_EASE }}
              className="mt-5 rounded-md border border-border bg-background p-4 text-base text-foreground"
            >
              <span className="mr-2 font-medium text-primary">Hint:</span>
              <span>
                {language === 'id' ? activeBlank.hint_id : activeBlank.hint_en}
              </span>
            </motion.div>
          ) : null}
        </AnimatePresence>

        {/* Action Strip */}
        <div className="mt-6 flex flex-wrap items-center gap-2.5 border-t border-border pt-5">
          <Button
            type="button"
            disabled={checkMutation.isPending}
            onClick={() => checkMutation.mutate()}
          >
            {checkMutation.isPending
              ? language === 'id'
                ? 'Memeriksa pohon…'
                : 'Checking tree…'
              : language === 'id'
                ? 'Cek pohonku'
                : 'Check tree'}
          </Button>

          {activeBlank ? (
            <Button
              type="button"
              variant="outline"
              onClick={() =>
                setShownHints((prev) => new Set(prev).add(activeBlank.id))
              }
            >
              <Lightbulb className="size-4" />
              {language === 'id' ? 'Minta petunjuk' : 'Give me a hint'}
            </Button>
          ) : null}

          <Button
            type="button"
            variant="ghost"
            onClick={() => setRevealed((v) => !v)}
          >
            <Eye className="size-4" />
            {revealed
              ? language === 'id'
                ? 'Sembunyikan kunci'
                : 'Hide solution'
              : language === 'id'
                ? 'Lihat jawaban lengkap'
                : 'Reveal solution'}
          </Button>

          <Button type="button" variant="ghost" onClick={handleReset}>
            <RotateCcw className="size-3.5" />
            Reset
          </Button>
        </div>
      </section>

      {checkMutation.isError ? (
        <ErrorState
          code={extractApiError(checkMutation.error).code}
          message={extractApiError(checkMutation.error).message}
          onRetry={() => checkMutation.mutate()}
        />
      ) : null}

      {feedback ? (
        <motion.section
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.24, ease: DESK_EASE }}
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-surface p-5"
        >
          <p className="font-reading text-xl font-medium text-foreground">
            {feedback.summary}
          </p>
          {feedback.all_correct ? (
            <Button
              type="button"
              size="sm"
              variant="outline"
              onClick={() => onOpenInExplore(exercise.sentence)}
            >
              <GitFork className="size-3.5" />
              Open in Explore tree
            </Button>
          ) : null}
        </motion.section>
      ) : null}
    </div>
  )
}

function PracticeTreeNode({
  node,
  path,
  blanksByPath,
  answers,
  feedbackById,
  shownHints,
  revealed,
  language,
  onSelectAnswer,
  onFocusBlank,
}: {
  node: GrammarNode
  path: string
  blanksByPath: Map<string, PracticeTreeBlank>
  answers: Record<string, string>
  feedbackById: Map<string, CheckPracticeResponse['results'][number]>
  shownHints: Set<string>
  revealed: boolean
  language: 'id' | 'en'
  onSelectAnswer: (blankId: string, value: string) => void
  onFocusBlank: (blankId: string) => void
}) {
  const blank = blanksByPath.get(path)
  const roleKind = inferRoleKind(`${node.function} ${node.label}`)
  const palette = getRoleColors(roleKind)
  const blankResult = blank ? feedbackById.get(blank.id) : undefined

  return (
    <div className="space-y-1">
      {blank ? (
        <div
          className={cn(
            'space-y-2 rounded-md border p-3 transition-colors',
            blankResult?.status === 'correct'
              ? 'border-primary/60 bg-accent/55'
              : blankResult
                ? 'border-destructive/50 bg-background'
                : 'border-dashed border-primary/50 bg-background',
          )}
        >
          <div className="flex flex-wrap items-center gap-2.5">
            {blank.blank_kind === 'label_and_function' ? (
              <>
                <Select
                  value={answers[blank.id] ?? ''}
                  onOpenChange={(open) => {
                    if (open) onFocusBlank(blank.id)
                  }}
                  onValueChange={(val) => onSelectAnswer(blank.id, val)}
                >
                  <SelectTrigger
                    aria-label={
                      language === 'id' ? blank.prompt_id : blank.prompt_en
                    }
                    className="min-w-[220px] font-medium"
                  >
                    <SelectValue
                      placeholder={
                        language === 'id'
                          ? 'Pilih label & fungsi…'
                          : 'Choose label & role…'
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {blank.options.map((opt) => (
                      <SelectItem key={opt} value={opt}>
                        {opt}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <span className="font-reading text-lg text-foreground">
                  {node.text}
                </span>
              </>
            ) : (
              <>
                <RoleLabel
                  label={`${node.label} · ${node.function}`}
                  role={roleKind}
                />
                <Select
                  value={answers[blank.id] ?? ''}
                  onOpenChange={(open) => {
                    if (open) onFocusBlank(blank.id)
                  }}
                  onValueChange={(val) => onSelectAnswer(blank.id, val)}
                >
                  <SelectTrigger
                    aria-label={
                      language === 'id' ? blank.prompt_id : blank.prompt_en
                    }
                    className="font-reading min-w-[220px] text-base"
                  >
                    <SelectValue
                      placeholder={
                        language === 'id'
                          ? 'Pilih bagian kalimat…'
                          : 'Choose sentence span…'
                      }
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {blank.options.map((opt) => (
                      <SelectItem
                        key={opt}
                        value={opt}
                        className="font-reading text-base"
                      >
                        {opt}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </>
            )}

            {blankResult?.status === 'correct' ? (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
                <CheckCircle2 className="size-3.5" aria-hidden="true" />
                {language === 'id' ? 'Tepat' : 'Correct'}
              </span>
            ) : null}
          </div>

          {/* Show tutor hint or explanation */}
          {blankResult && blankResult.status !== 'correct' ? (
            <p className="text-sm text-muted-foreground">{blankResult.hint}</p>
          ) : blankResult?.status === 'correct' ? (
            <p className="text-sm text-muted-foreground">
              {blankResult.explanation}
            </p>
          ) : shownHints.has(blank.id) ? (
            <p className="text-sm text-muted-foreground">
              <span className="mr-1.5 font-medium text-primary">Hint:</span>
              {language === 'id' ? blank.hint_id : blank.hint_en}
            </p>
          ) : null}

          {revealed ? (
            <p className="text-xs font-medium text-primary">
              {language === 'id' ? 'Kunci: ' : 'Answer: '}
              {blank.expected} —{' '}
              <span className="font-normal text-muted-foreground">
                {language === 'id'
                  ? blank.explanation_id
                  : blank.explanation_en}
              </span>
            </p>
          ) : null}
        </div>
      ) : (
        <div className="flex items-center gap-2 rounded px-2 py-1.5">
          <span
            className="inline-flex shrink-0 items-center gap-1.5 rounded px-2 py-0.5 text-sm font-medium"
            style={{
              color: palette.color,
              backgroundColor: palette.background,
            }}
          >
            <span>{node.label}</span>
            <span className="opacity-65">·</span>
            <span className="font-normal">{node.function}</span>
          </span>
          <span className="font-reading text-lg text-foreground">
            {node.text}
          </span>
        </div>
      )}

      {node.children.length > 0 ? (
        <div className="ml-5 space-y-1 border-l border-border pl-3">
          {node.children.map((child, idx) => (
            <PracticeTreeNode
              key={`${path}.${idx}`}
              node={child}
              path={`${path}.${idx}`}
              blanksByPath={blanksByPath}
              answers={answers}
              feedbackById={feedbackById}
              shownHints={shownHints}
              revealed={revealed}
              language={language}
              onSelectAnswer={onSelectAnswer}
              onFocusBlank={onFocusBlank}
            />
          ))}
        </div>
      ) : null}
    </div>
  )
}
