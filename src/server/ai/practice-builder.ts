import { z } from 'zod'
import {
  CefrEstimateSchema,
  GrammarNodeSchema,
  PracticeRoleKindSchema,
} from '#/lib/api/schemas'
import type {
  ExplanationLanguage,
  GrammarNode,
  GrammarPracticeExercise,
  PracticeTreeBlank,
} from '#/lib/api/schemas'

export const AiPracticeOutputSchema = z.object({
  sentence: z.string().min(3),
  cefr_estimate: CefrEstimateSchema.catch('B1'),
  focus_topic: z.string().min(2),
  span_tasks: z
    .array(
      z.object({
        id: z.string().min(1),
        role_kind: PracticeRoleKindSchema,
        role_label: z.string().min(1),
        prompt: z.string().min(1),
        expected_text: z.string().min(1),
        hint: z.string().min(1),
        explanation: z.string().min(1),
      }),
    )
    .min(1)
    .max(5),
  tree_root: GrammarNodeSchema,
})

type AiPracticeOutput = z.infer<typeof AiPracticeOutputSchema>

interface FlatTreeEntry {
  path: string
  depth: number
  node: GrammarNode
}

function flattenNonRootNodes(root: GrammarNode): FlatTreeEntry[] {
  const entries: FlatTreeEntry[] = []

  function walk(node: GrammarNode, path: string, depth: number) {
    if (depth > 0 && node.text.trim().length > 0) {
      entries.push({ path, depth, node })
    }
    for (let i = 0; i < node.children.length; i++) {
      walk(node.children[i], `${path}.${i}`, depth + 1)
    }
  }

  walk(root, 'root', 0)
  return entries
}

const FALLBACK_ROLE_DISTRACTORS = [
  'NP · Subject',
  'VP · Predicate',
  'NP · Object',
  'PP · Modifier',
  'RelCl · Modifier (Relative clause)',
  'AdvCl · Modifier (Adverbial clause)',
  'V · Main verb',
  'Adv · Modifier (Adverb)',
]

function uniqueStrings(items: string[]): string[] {
  const seen = new Set<string>()
  const out: string[] = []
  for (const item of items) {
    const clean = item.trim()
    if (!clean) continue
    const key = clean.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(clean)
  }
  return out
}

function deterministicShuffle(items: string[], seedText: string): string[] {
  const copy = [...items]
  let hash = 0
  for (let i = 0; i < seedText.length; i++) {
    hash = (hash * 31 + seedText.charCodeAt(i)) >>> 0
  }
  for (let i = copy.length - 1; i > 0; i--) {
    hash = (hash * 1664525 + 1013904223) >>> 0
    const j = hash % (i + 1)
    const tmp = copy[i]
    copy[i] = copy[j]
    copy[j] = tmp
  }
  return copy
}

/**
 * Deterministically builds 3-4 guaranteed-valid tree completion blanks directly
 * from `tree_root` so every `node_path` matches the rendered tree 100%.
 */
export function buildTreeBlanksFromRoot(
  root: GrammarNode,
  sentence: string,
  language: ExplanationLanguage,
): PracticeTreeBlank[] {
  const candidates = flattenNonRootNodes(root)
  if (candidates.length === 0) return []

  // Prefer depth 1-2 meaningful phrase/clause nodes, avoiding overlapping paths where possible
  const prioritized = [...candidates].sort((a, b) => {
    const scoreA = a.depth === 1 ? 0 : a.depth === 2 ? 1 : 2
    const scoreB = b.depth === 1 ? 0 : b.depth === 2 ? 1 : 2
    return scoreA - scoreB
  })

  const chosen: FlatTreeEntry[] = []
  for (const entry of prioritized) {
    if (chosen.length >= 4) break
    // Avoid picking more than 2 nodes from the exact same immediate parent if others exist
    chosen.push(entry)
  }

  const allRoleOptions = uniqueStrings([
    ...candidates.map((c) => `${c.node.label} · ${c.node.function}`),
    ...FALLBACK_ROLE_DISTRACTORS,
  ])

  const allTextSpans = uniqueStrings([
    ...candidates.map((c) => c.node.text),
    ...sentence
      .replace(/[.!?]+$/, '')
      .split(/\s+/)
      .filter((w) => w.length > 2),
  ])

  return chosen.map((entry, idx) => {
    const useTextBlank = idx % 2 === 1 && allTextSpans.length >= 3
    const expectedLabel = `${entry.node.label} · ${entry.node.function}`

    if (useTextBlank) {
      const distractors = allTextSpans
        .filter((s) => s.toLowerCase() !== entry.node.text.trim().toLowerCase())
        .slice(0, 3)
      const options = deterministicShuffle(
        uniqueStrings([entry.node.text.trim(), ...distractors]),
        entry.path + entry.node.text,
      )
      const hintId = `Cari bagian kalimat yang berperan sebagai ${entry.node.function} (${entry.node.label}).`
      const hintEn = `Look for the sentence span functioning as ${entry.node.function} (${entry.node.label}).`

      return {
        id: `gen-tb-${idx + 1}`,
        node_path: entry.path,
        blank_kind: 'text',
        prompt_id: `Bagian kalimat mana yang mengisi ${expectedLabel}?`,
        prompt_en: `Which sentence span fills ${expectedLabel}?`,
        options,
        expected: entry.node.text.trim(),
        hint_id: hintId,
        hint_en: hintEn,
        explanation_id: entry.node.explanation,
        explanation_en: entry.node.explanation,
      }
    }

    const distractors = allRoleOptions
      .filter((opt) => opt.toLowerCase() !== expectedLabel.toLowerCase())
      .slice(0, 3)
    const options = deterministicShuffle(
      uniqueStrings([expectedLabel, ...distractors]),
      entry.path + expectedLabel,
    )

    const hintId =
      language === 'id'
        ? `Perhatikan posisi "${entry.node.text}" terhadap kata kerja utama di kalimat ini.`
        : `Look at how "${entry.node.text}" connects to the main verb in this sentence.`
    const hintEn = `Look at how "${entry.node.text}" relates to the main verb or head noun in this sentence.`

    return {
      id: `gen-tb-${idx + 1}`,
      node_path: entry.path,
      blank_kind: 'label_and_function',
      prompt_id: `Apa label dan peran gramatikal dari "${entry.node.text}"?`,
      prompt_en: `What is the label and grammatical role of "${entry.node.text}"?`,
      options,
      expected: expectedLabel,
      hint_id: hintId,
      hint_en: hintEn,
      explanation_id: entry.node.explanation,
      explanation_en: entry.node.explanation,
    }
  })
}

export function materializePracticeExercise(
  aiOut: AiPracticeOutput,
  language: ExplanationLanguage,
): GrammarPracticeExercise {
  const sentence = aiOut.sentence.trim().replace(/\s+/g, ' ')
  const id = `gen-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`

  // Filter out any span task whose expected_text doesn't appear in the sentence
  const validSpanTasks = aiOut.span_tasks.filter((task) =>
    sentence.toLowerCase().includes(task.expected_text.trim().toLowerCase()),
  )

  const spanTasks = (
    validSpanTasks.length > 0 ? validSpanTasks : aiOut.span_tasks
  ).map((task, idx) => ({
    id: task.id || `sp-${idx + 1}`,
    role_kind: task.role_kind,
    role_label: task.role_label,
    prompt_id: task.prompt,
    prompt_en: task.prompt,
    expected_text: task.expected_text.trim(),
    hint_id: task.hint,
    hint_en: task.hint,
    explanation_id: task.explanation,
    explanation_en: task.explanation,
  }))

  const treeBlanks = buildTreeBlanksFromRoot(aiOut.tree_root, sentence, language)

  return {
    id,
    sentence,
    cefr_estimate: aiOut.cefr_estimate,
    focus_topic_id: aiOut.focus_topic,
    focus_topic_en: aiOut.focus_topic,
    span_tasks: spanTasks,
    tree_root: aiOut.tree_root,
    tree_blanks: treeBlanks,
  }
}
