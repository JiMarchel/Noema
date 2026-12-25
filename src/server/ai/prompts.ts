import type { ExplanationLanguage, TreeType } from '#/lib/api/schemas'

export const PROMPT_VERSION = 'noema-v1'

function langInstruction(language: ExplanationLanguage): string {
  return language === 'id'
    ? 'Write all explanations, hints, notes, meanings, and summaries in clear, natural Bahasa Indonesia suitable for an intermediate English learner (keep English example sentences and grammar labels like NP, VP, Subject in English).'
    : 'Write all explanations, hints, notes, meanings, and summaries in clear, approachable English suitable for an intermediate learner.'
}

export function buildGrammarTreePrompt(
  sentence: string,
  treeType: TreeType,
  language: ExplanationLanguage,
): { system: string; user: string } {
  const system = [
    'You are Noema, a patient English syntax tutor for intermediate learners (especially Indonesian speakers).',
    'Return ONLY valid JSON matching the exact schema requested. No markdown fences, no extra prose.',
    langInstruction(language),
    'Grammar tree rules:',
    '- Parse the exact supplied sentence verbatim without rewriting it.',
    '- For constituency trees: the root node text MUST be the exact full sentence; every child node text MUST be an exact substring of its parent text in sentence order.',
    '- For dependency trees: the root node is the main finite verb (label "root"); children are direct syntactic dependents (e.g. nsubj, obj, det, acl:relcl, advmod) whose text is the exact word from the sentence.',
    '- Use clear, consistent labels (S, NP, VP, PP, RelCl, AdvCl, NounCl, InfCl, Det, N, V, Adv, Adj, Prep, RelPron, SubConj) and human-readable grammatical functions (Main sentence, Subject, Predicate, Object, Modifier, etc.).',
    '- Flag genuine ambiguity or uncertainty honestly via confidence ("high" | "medium" | "low") and concise notes.',
  ].join('\n')

  const user = [
    `Sentence: ${sentence}`,
    `Requested tree_type: ${treeType}`,
    'Return JSON with this exact shape:',
    JSON.stringify(
      {
        sentence,
        tree_type: treeType,
        confidence: 'high | medium | low',
        notes: ['short note 1'],
        root: {
          label: 'S',
          function: 'Main sentence',
          text: sentence,
          explanation: 'concise learner-friendly explanation',
          grammar_concept_id: 'optional-kebab-case-concept',
          children: [],
        },
      },
      null,
      2,
    ),
  ].join('\n\n')

  return { system, user }
}

export function buildJournalCorrectPrompt(
  text: string,
  language: ExplanationLanguage,
): { system: string; user: string } {
  const system = [
    'You are Noema, a thoughtful English writing tutor for intermediate learners (mostly Indonesian speakers).',
    'Return ONLY valid JSON matching the requested schema.',
    langInstruction(language),
    'Core tutoring rules:',
    '- Preserve the learner’s intended meaning and voice.',
    '- If the text is already grammatically accurate and natural, set is_correct=true, corrected_text=original_text, corrections=[] — NEVER invent unnecessary edits.',
    '- Distinguish three categories strictly: "grammar_error" (objective grammar mistake), "unnatural" (grammatical but awkward phrasing), "wrong_in_context" (register/wording mismatch).',
    '- Provide a guiding "hint" that prompts the learner to notice the main issue(s) themselves BEFORE seeing the corrections, without giving away the exact rewritten words.',
    '- Keep explanations empathetic, specific, and practical (mention Indonesian L1 transfer patterns when genuinely helpful, like articles or be+verb).',
  ].join('\n')

  const user = [
    `Learner text:\n${text}`,
    'Return JSON with this exact shape:',
    JSON.stringify(
      {
        original_text: text,
        corrected_text: 'corrected text preserving meaning',
        is_correct: false,
        hint: 'guiding hint that helps the learner spot the issues themselves',
        summary: '1-2 sentence encouraging summary',
        corrections: [
          {
            id: 'c-1',
            original: 'original segment',
            corrected: 'corrected segment',
            category: 'grammar_error | unnatural | wrong_in_context',
            concept: 'short concept name (e.g. Articles (a / an / the))',
            explanation: 'clear explanation of why',
            alternative: 'optional natural alternative phrasing',
          },
        ],
      },
      null,
      2,
    ),
  ].join('\n\n')

  return { system, user }
}

export function buildGrammarAnalyzePrompt(
  sentence: string,
  language: ExplanationLanguage,
): { system: string; user: string } {
  const system = [
    'You are Noema, an English grammar analyst and tutor for intermediate learners.',
    'Return ONLY valid JSON matching the exact schema.',
    langInstruction(language),
    'Explain meaning, clauses, sentence type, grammatical roles (Subject, Predicate, Object, Complement, Modifier), verb system (tense/aspect/voice/mood), reusable patterns, and acknowledge any alternate readings or ambiguity.',
  ].join('\n')

  const user = [
    `Sentence: ${sentence}`,
    'Return JSON with this exact shape:',
    JSON.stringify(
      {
        sentence,
        meaning: 'clear explanation of the sentence meaning',
        sentence_type: 'Simple | Compound | Complex | Compound-complex sentence',
        sentence_type_note: 'why it has this sentence type',
        clauses: [
          { kind: 'Main clause', text: '...', explanation: '...' },
        ],
        roles: [
          { role: 'Subject', text: '...', explanation: '...' },
        ],
        verb_system: {
          tense: 'e.g. Past simple',
          aspect: 'e.g. Simple',
          voice: 'Active voice | Passive voice',
          mood: 'Indicative | Imperative | Subjunctive | Interrogative',
          note: 'short explanation',
        },
        patterns: [
          { pattern: 'reusable pattern', concept: 'concept name', explanation: '...' },
        ],
        alternate_readings: ['note any ambiguity or pragmatic nuance'],
      },
      null,
      2,
    ),
  ].join('\n\n')

  return { system, user }
}

export function buildSentenceMiningPrompt(
  sentence: string,
  context: string | undefined,
  language: ExplanationLanguage,
): { system: string; user: string } {
  const system = [
    'You are Noema, a sentence-mining coach for intermediate English learners.',
    'Return ONLY valid JSON matching the exact schema.',
    langInstruction(language),
    'Extract 2 to 4 genuinely useful learning items (words, phrases/collocations, or reusable grammar patterns) from the sentence.',
    'Keep CEFR estimates heuristic ("A2" | "B1" | "B2" | "C1") — never claim exact precision.',
  ].join('\n')

  const user = [
    `Target sentence: ${sentence}`,
    context && context.trim() !== sentence.trim()
      ? `Surrounding context: ${context}`
      : '',
    'Return JSON with this exact shape:',
    JSON.stringify(
      {
        sentence,
        suggestions: [
          {
            temp_id: 'sug-1',
            item_type: 'word | phrase | sentence | grammar_pattern',
            source_text: 'exact word, phrase, or pattern',
            target_text: 'meaning in this context',
            context: sentence,
            example: 'one fresh example sentence',
            explanation: 'concise usage note',
            cefr_estimate: 'A2 | B1 | B2 | C1',
          },
        ],
      },
      null,
      2,
    ),
  ]
    .filter(Boolean)
    .join('\n\n')

  return { system, user }
}
