import type {
  DueReviewItem,
  ErrorPattern,
  ExplanationLanguage,
  FsrsState,
  GrammarAnalysisResponse,
  GrammarNode,
  GrammarTreeResponse,
  JournalEntry,
  LearningItem,
  MiningSuggestion,
} from './schemas'

export const DEFAULT_GRAMMAR_SENTENCE =
  'The student who studied hard passed the exam.'

function t(lang: ExplanationLanguage, id: string, en: string): string {
  return lang === 'id' ? id : en
}

export function normalizeSentence(s: string): string {
  return s.trim().replace(/\s+/g, ' ')
}

export function isHeroSentence(sentence: string): boolean {
  const norm = normalizeSentence(sentence).toLowerCase().replace(/[.!?]+$/, '')
  return norm === 'the student who studied hard passed the exam'
}

export function buildHeroConstituencyTree(
  lang: ExplanationLanguage,
): GrammarTreeResponse {
  const root: GrammarNode = {
    label: 'S',
    function: 'Main sentence',
    text: DEFAULT_GRAMMAR_SENTENCE,
    grammar_concept_id: 'complex-sentence-relative-clause',
    explanation: t(
      lang,
      'Kalimat kompleks utuh yang terdiri dari subjek utama ("The student who studied hard") dan predikat utama ("passed the exam").',
      'A complete complex sentence made up of a main subject ("The student who studied hard") and a main predicate ("passed the exam").',
    ),
    children: [
      {
        label: 'NP',
        function: 'Subject',
        text: 'The student who studied hard',
        grammar_concept_id: 'noun-phrase-postmodification',
        explanation: t(
          lang,
          'Frasa nomina yang berperan sebagai subjek kalimat. Inti nomina "student" diperjelas oleh klausa relatif di belakangnya.',
          'The noun phrase functioning as the subject. Its head noun "student" is narrowed down by the relative clause that follows it.',
        ),
        children: [
          {
            label: 'Det',
            function: 'Modifier (Determiner)',
            text: 'The',
            grammar_concept_id: 'definite-article-the',
            explanation: t(
              lang,
              'Artikel definit "The" merujuk pada siswa tertentu yang sudah diidentifikasi oleh klausa "who studied hard". Bahasa Indonesia tidak memakai artikel wajib seperti ini.',
              'The definite article "The" points to a specific student—defined by the relative clause "who studied hard".',
            ),
            children: [],
          },
          {
            label: 'N',
            function: 'Head noun (Subject core)',
            text: 'student',
            grammar_concept_id: 'head-noun',
            explanation: t(
              lang,
              'Nomina inti (head noun) dari subjek. Kata kerja utama "passed" merujuk kembali ke "student" ini.',
              'The head noun of the subject phrase. The main verb "passed" connects back to this noun.',
            ),
            children: [],
          },
          {
            label: 'RelCl',
            function: 'Modifier (Relative clause)',
            text: 'who studied hard',
            grammar_concept_id: 'defining-relative-clause',
            explanation: t(
              lang,
              'Klausa relatif penjelas (mirip klausa "yang belajar keras" dalam bahasa Indonesia) yang menerangkan "student" tanpa koma.',
              'A defining relative clause that specifies which student we mean—no commas are used because the information is essential.',
            ),
            children: [
              {
                label: 'RelPron',
                function: 'Subject (of relative clause)',
                text: 'who',
                grammar_concept_id: 'relative-pronoun-who',
                explanation: t(
                  lang,
                  'Kata ganti penghubung "who" dipakai untuk orang (menggantikan "the student") dan menjadi subjek bagi kata kerja "studied".',
                  'The relative pronoun "who" refers to a person ("student") and acts as the subject of "studied".',
                ),
                children: [],
              },
              {
                label: 'VP',
                function: 'Predicate (of relative clause)',
                text: 'studied hard',
                grammar_concept_id: 'past-simple-verb-phrase',
                explanation: t(
                  lang,
                  'Predikat di dalam klausa relatif yang menjelaskan tindakan siswa tersebut di masa lampau.',
                  'The verb phrase inside the relative clause describing what the student did in the past.',
                ),
                children: [
                  {
                    label: 'V',
                    function: 'Verb (Past simple)',
                    text: 'studied',
                    grammar_concept_id: 'past-simple-regular',
                    explanation: t(
                      lang,
                      'Bentuk past simple dari "study" (berubah -y menjadi -ied). Menunjukkan kegiatan belajar yang sudah selesai sebelum atau saat ujian.',
                      'Past simple form of "study" (-y changes to -ied), marking a completed past action.',
                    ),
                    children: [],
                  },
                  {
                    label: 'Adv',
                    function: 'Modifier (Adverb of manner)',
                    text: 'hard',
                    grammar_concept_id: 'adverb-hard-vs-hardly',
                    explanation: t(
                      lang,
                      'Adverbia "hard" berarti "dengan sungguh-sungguh". Hati-hati: "hardly" berarti "hampir tidak", bukan "dengan keras".',
                      'The adverb "hard" means "with great effort". Note that "hardly" has a different meaning ("almost not").',
                    ),
                    children: [],
                  },
                ],
              },
            ],
          },
        ],
      },
      {
        label: 'VP',
        function: 'Predicate',
        text: 'passed the exam',
        grammar_concept_id: 'transitive-verb-phrase',
        explanation: t(
          lang,
          'Predikat utama kalimat. Berisi kata kerja transitif "passed" beserta objek langsungnya "the exam".',
          'The main predicate of the sentence, pairing the transitive verb "passed" with its direct object "the exam".',
        ),
        children: [
          {
            label: 'V',
            function: 'Main verb (Past simple)',
            text: 'passed',
            grammar_concept_id: 'transitive-verb-pass',
            explanation: t(
              lang,
              'Kata kerja utama berbentuk past simple. "Pass" langsung diikuti objek tanpa preposisi ("passed the exam", bukan "passed in the exam").',
              'The main past-simple verb. "Pass" takes a direct object without a preposition ("passed the exam", not "passed in the exam").',
            ),
            children: [],
          },
          {
            label: 'NP',
            function: 'Object',
            text: 'the exam',
            grammar_concept_id: 'direct-object-np',
            explanation: t(
              lang,
              'Objek langsung yang menerima tindakan "passed". Terdiri dari artikel "the" dan nomina "exam".',
              'The direct object receiving the action of "passed", built from the determiner "the" and the noun "exam".',
            ),
            children: [
              {
                label: 'Det',
                function: 'Modifier (Determiner)',
                text: 'the',
                grammar_concept_id: 'definite-article-the',
                explanation: t(
                  lang,
                  'Menunjukkan ujian tertentu yang diketahui pembicara dan pendengar.',
                  'Signals a specific exam already known in the context.',
                ),
                children: [],
              },
              {
                label: 'N',
                function: 'Head noun (Object core)',
                text: 'exam',
                grammar_concept_id: 'countable-noun-singular',
                explanation: t(
                  lang,
                  'Nomina dapat dihitung (countable) bentuk tunggal, sehingga memerlukan determiner seperti "the" atau "an".',
                  'A singular countable noun, which in English requires a determiner such as "the" or "an".',
                ),
                children: [],
              },
            ],
          },
        ],
      },
    ],
  }

  return {
    sentence: DEFAULT_GRAMMAR_SENTENCE,
    tree_type: 'constituency',
    confidence: 'high',
    notes: [
      t(
        lang,
        'Klausa relatif "who studied hard" adalah bagian dari frasa subjek — bukan klausa terpisah — karena menerangkan "student".',
        'The relative clause "who studied hard" sits inside the subject noun phrase because it defines which student is meant.',
      ),
      t(
        lang,
        'Bandingkan kedua kata kerja: "studied" adalah kata kerja di dalam klausa relatif, sedangkan "passed" adalah kata kerja utama kalimat.',
        'Notice the two verbs: "studied" belongs to the relative clause, while "passed" is the main clause verb.',
      ),
    ],
    root,
  }
}

export function buildHeroDependencyTree(
  lang: ExplanationLanguage,
): GrammarTreeResponse {
  const root: GrammarNode = {
    label: 'root',
    function: 'Predicate (Main verb)',
    text: 'passed',
    grammar_concept_id: 'dependency-root-verb',
    explanation: t(
      lang,
      'Dalam pohon dependensi, kata kerja utama "passed" menjadi pusat (root) yang mengikat subjek "student" dan objek "exam".',
      'In a dependency tree, the main verb "passed" is the root that directly governs both the subject ("student") and the object ("exam").',
    ),
    children: [
      {
        label: 'nsubj',
        function: 'Subject',
        text: 'student',
        grammar_concept_id: 'nominal-subject',
        explanation: t(
          lang,
          'Nomina inti "student" bergantung langsung pada "passed" sebagai subjek pelaku (nominal subject).',
          'The head noun "student" depends directly on "passed" as its nominal subject.',
        ),
        children: [
          {
            label: 'det',
            function: 'Modifier (Determiner)',
            text: 'The',
            grammar_concept_id: 'definite-article-the',
            explanation: t(
              lang,
              'Determiner "The" melekat pada "student" untuk menjadikannya spesifik.',
              'The determiner "The" attaches to "student" to mark definiteness.',
            ),
            children: [],
          },
          {
            label: 'acl:relcl',
            function: 'Modifier (Relative clause head)',
            text: 'studied',
            grammar_concept_id: 'defining-relative-clause',
            explanation: t(
              lang,
              'Kata kerja "studied" menjadi kepala klausa relatif yang memodifikasi "student".',
              'The verb "studied" heads the relative clause modifying "student".',
            ),
            children: [
              {
                label: 'nsubj',
                function: 'Subject (of relative clause)',
                text: 'who',
                grammar_concept_id: 'relative-pronoun-who',
                explanation: t(
                  lang,
                  'Kata ganti relatif "who" menjadi subjek bagi "studied" sekaligus merujuk ke "student".',
                  'The relative pronoun "who" serves as the subject of "studied" while referring back to "student".',
                ),
                children: [],
              },
              {
                label: 'advmod',
                function: 'Modifier (Adverb)',
                text: 'hard',
                grammar_concept_id: 'adverb-hard-vs-hardly',
                explanation: t(
                  lang,
                  'Adverbia "hard" memodifikasi cara kerja "studied".',
                  'The adverb "hard" modifies how "studied" was carried out.',
                ),
                children: [],
              },
            ],
          },
        ],
      },
      {
        label: 'obj',
        function: 'Object',
        text: 'exam',
        grammar_concept_id: 'direct-object-np',
        explanation: t(
          lang,
          'Nomina "exam" adalah objek langsung dari kata kerja utama "passed".',
          'The noun "exam" is the direct object of the main verb "passed".',
        ),
        children: [
          {
            label: 'det',
            function: 'Modifier (Determiner)',
            text: 'the',
            grammar_concept_id: 'definite-article-the',
            explanation: t(
              lang,
              'Determiner "the" melekat pada "exam".',
              'The determiner "the" attaches directly to "exam".',
            ),
            children: [],
          },
        ],
      },
    ],
  }

  return {
    sentence: DEFAULT_GRAMMAR_SENTENCE,
    tree_type: 'dependency',
    confidence: 'medium',
    notes: [
      t(
        lang,
        'Tampilan dependensi menyoroti hubungan langsung antarkata (kepala → pengikut), bukan pengelompokan frasa.',
        'Dependency view highlights direct word-to-word links (head → dependent) rather than phrase brackets.',
      ),
      t(
        lang,
        'Pilih setiap kata untuk melihat kata mana yang ia ubah atau lengkapi di dalam kalimat.',
        'Select any word to see its span in the sentence and which head word it depends on.',
      ),
    ],
    root,
  }
}

export function buildFallbackStructureTree(
  rawSentence: string,
  lang: ExplanationLanguage,
): GrammarTreeResponse {
  const sentence = normalizeSentence(rawSentence)
  const withoutEndPunct = sentence.replace(/[.!?]+$/, '')
  const words = withoutEndPunct.split(/\s+/).filter(Boolean)

  const children: GrammarNode[] = []

  if (words.length >= 4) {
    const splitAt = Math.max(1, Math.min(2, Math.floor(words.length / 3)))
    const subjectPart = words.slice(0, splitAt).join(' ')
    const restWords = words.slice(splitAt)

    const verbWord = restWords[0]
    const tailPart = restWords.slice(1).join(' ')

    children.push({
      label: 'Opening phrase',
      function: 'Likely Subject / Topic',
      text: subjectPart,
      explanation: t(
        lang,
        'Bagian pembuka kalimat. Pada struktur bahasa Inggris standar, posisi ini biasanya ditempati oleh subjek atau keterangan pembuka.',
        'The opening span of the sentence. In standard English word order, this slot usually introduces the subject or a framing phrase.',
      ),
      children: [],
    })

    const predicateText = restWords.join(' ')
    const predicateChildren: GrammarNode[] = []
    if (verbWord && tailPart) {
      predicateChildren.push(
        {
          label: 'Core verb slot',
          function: 'Likely Predicate verb',
          text: verbWord,
          explanation: t(
            lang,
            'Kata kerja atau kata bantu yang kemungkinan menjadi inti predikat. Periksa apakah ada kata kerja utama lain setelahnya.',
            'A likely verb or auxiliary starting the predicate. Check whether another main verb follows it.',
          ),
          children: [],
        },
        {
          label: 'Complement / Tail',
          function: 'Object or Modifier',
          text: tailPart,
          explanation: t(
            lang,
            'Bagian pelengkap yang dapat berisi objek, pelengkap predikat, atau keterangan waktu/tempat/cara.',
            'The rest of the predicate, which may contain an object, complement, or adverbial modifier.',
          ),
          children: [],
        },
      )
    }

    children.push({
      label: 'Predicate span',
      function: 'Predicate',
      text: predicateText,
      explanation: t(
        lang,
        'Bagian yang menyatakan tindakan, keadaan, atau informasi tentang subjek. Ini adalah tampilan struktur sederhana karena analisis sintaksis penuh belum pasti.',
        'The part that expresses what happens or describes the subject. Shown in simplified structure mode while a full syntactic parse is uncertain.',
      ),
      children: predicateChildren,
    })
  } else {
    children.push({
      label: 'Fragment',
      function: 'Clause or phrase',
      text: withoutEndPunct || sentence,
      explanation: t(
        lang,
        'Kalimat ini sangat singkat sehingga ditampilkan sebagai satu unit struktur.',
        'This input is very short, so it is shown as a single structural unit.',
      ),
      children: [],
    })
  }

  return {
    sentence,
    tree_type: 'constituency',
    confidence: 'low',
    notes: [
      t(
        lang,
        'Mode tampilan "Sentence structure" sederhana: pohon sintaksis penuh hanya dimock untuk kalimat contoh utama sampai API AI terhubung.',
        'Simplified "Sentence structure" fallback: a full word-level parse is mocked for the featured sentence until the live API is connected.',
      ),
      t(
        lang,
        'Gunakan pengelompokan ini sebagai panduan awal untuk mencari subjek dan kata kerja utama.',
        'Use these broad spans as a starting point to locate the subject and main verb.',
      ),
    ],
    root: {
      label: 'Sentence structure',
      function: 'Main sentence',
      text: sentence,
      explanation: t(
        lang,
        'Tampilan struktur sederhana (kepercayaan rendah). Coba kalimat contoh "The student who studied hard passed the exam." untuk melihat pohon lengkap tingkat kata.',
        'Simplified sentence structure view (low confidence). Try "The student who studied hard passed the exam." to explore a full word-level parse.',
      ),
      children,
    },
  }
}

/* -------------------------------------------------------------------------- */
/* Journal Correction Mock                                                    */
/* -------------------------------------------------------------------------- */

export const JOURNAL_STARTER_PROMPTS = [
  {
    label: 'Office routine (tense & articles)',
    text: 'Yesterday I go to the office very early because I must finish report before meeting start.',
  },
  {
    label: 'Expressing agreement (L1 transfer)',
    text: 'I am very agree with your opinion, although it still have some small problems.',
  },
  {
    label: 'Already natural sentence',
    text: 'Although the train was delayed, we arrived in time for the opening talk.',
  },
] as const

export function buildJournalCorrection(
  rawText: string,
  lang: ExplanationLanguage,
): Omit<JournalEntry, 'id' | 'created_at'> {
  const text = normalizeSentence(rawText)
  const lower = text.toLowerCase()

  // Pattern 1: Office routine
  if (lower.includes('yesterday i go') || lower.includes('finish report')) {
    return {
      original_text: text,
      corrected_text:
        'Yesterday I went to the office very early because I had to finish a report before the meeting started.',
      is_correct: false,
      language: lang,
      hint: t(
        lang,
        'Perhatikan penanda waktu "Yesterday": ada tiga kata kerja yang masih memakai bentuk dasar/present, dan dua nomina tunggal ("report", "meeting") yang memerlukan artikel.',
        'Look at the time anchor "Yesterday": three verbs are still in present/base form, and two singular countable nouns ("report", "meeting") need articles.',
      ),
      summary: t(
        lang,
        'Makna kalimatmu sudah sangat jelas. Perbaikan berfokus pada konsistensi past tense dan artikel untuk nomina tunggal.',
        'Your intended meaning is completely clear. The edits align past-time verbs and add missing articles before singular countable nouns.',
      ),
      corrections: [
        {
          id: 'c-1',
          original: 'I go',
          corrected: 'I went',
          category: 'grammar_error',
          concept: 'Past simple with past time marker',
          explanation: t(
            lang,
            'Karena ada keterangan waktu lampau "Yesterday", kata kerja harus berbentuk past simple ("went"). Dalam bahasa Indonesia kata kerja tidak berubah bentuk karena waktu, sehingga ini sangat wajar terjadi.',
            'Because "Yesterday" anchors the sentence in the past, the verb takes the past simple form ("went").',
          ),
        },
        {
          id: 'c-2',
          original: 'I must finish',
          corrected: 'I had to finish',
          category: 'unnatural',
          concept: 'Past obligation (must vs. had to)',
          explanation: t(
            lang,
            'Untuk kewajiban di masa lampau, bahasa Inggris menggunakan "had to", bukan "must".',
            'To express obligation in the past, English uses "had to" rather than "must".',
          ),
          alternative: 'I needed to finish',
        },
        {
          id: 'c-3',
          original: 'finish report before meeting start',
          corrected: 'finish a report before the meeting started',
          category: 'grammar_error',
          concept: 'Articles (a / the) & past tense agreement',
          explanation: t(
            lang,
            '"Report" dan "meeting" adalah nomina tunggal yang dapat dihitung sehingga butuh artikel ("a report", "the meeting"), dan "start" berubah menjadi "started" mengikuti alur waktu lampau.',
            'Singular countable nouns ("report", "meeting") require determiners ("a report", "the meeting"), and "started" keeps the clause in past time.',
          ),
          alternative: 'finish the report before the meeting began',
        },
      ],
    }
  }

  // Pattern 2: "I am very agree"
  if (lower.includes('am very agree') || lower.includes('am agree')) {
    return {
      original_text: text,
      corrected_text:
        'I strongly agree with your opinion, although it still has a few small issues.',
      is_correct: false,
      language: lang,
      hint: t(
        lang,
        'Cek apakah "agree" adalah kata sifat atau kata kerja. Lalu perhatikan subjek tunggal "it" pada klausa kedua.',
        'Check whether "agree" is an adjective or a verb—does it take "am"? Then check verb agreement after the singular subject "it".',
      ),
      summary: t(
        lang,
        'Struktur argumenmu bagus. Kita hanya perlu menyesuaikan pola kata kerja "agree" dan kesesuaian subjek-kata kerja di klausa kedua.',
        'Your contrast with "although" works well. The two fixes address verb usage with "agree" and third-person singular agreement.',
      ),
      corrections: [
        {
          id: 'c-agree-1',
          original: 'I am very agree',
          corrected: 'I strongly agree',
          category: 'grammar_error',
          concept: 'Verb vs. adjective (be + verb transfer)',
          explanation: t(
            lang,
            '"Agree" adalah kata kerja, bukan kata sifat, jadi tidak memakai "am" dan tidak dikuatkan dengan "very". Pasangan alami untuk "agree" adalah "strongly agree" atau "completely agree".',
            '"Agree" is a verb, not an adjective, so it does not take "am" or "very". Natural collocations are "strongly agree" or "completely agree".',
          ),
          alternative: 'I completely agree',
        },
        {
          id: 'c-agree-2',
          original: 'it still have',
          corrected: 'it still has',
          category: 'grammar_error',
          concept: 'Third-person singular subject-verb agreement',
          explanation: t(
            lang,
            'Subjek tunggal orang ketiga ("it") memerlukan bentuk kata kerja "has" pada present simple.',
            'The third-person singular subject "it" takes "has" in the present simple.',
          ),
        },
        {
          id: 'c-agree-3',
          original: 'some small problems',
          corrected: 'a few small issues',
          category: 'wrong_in_context',
          concept: 'Register & softer phrasing in discussion',
          explanation: t(
            lang,
            'Saat menanggapi pendapat seseorang secara sopan, "a few small issues" terdengar lebih konstruktif dan sesuai konteks diskusi daripada "some small problems".',
            'When responding diplomatically to someone’s opinion, "a few small issues" fits a constructive discussion better than "some small problems".',
          ),
          alternative: 'a couple of minor gaps',
        },
      ],
    }
  }

  // Pattern 3: Already correct sentences
  const looksClean =
    lower.includes('although the train was delayed') ||
    lower === 'the student who studied hard passed the exam.' ||
    (!/\bi am (very )?agree\b/.test(lower) &&
      !/\byesterday\b.*\b(go|eat|come|buy|see)\b/.test(lower) &&
      !/\b(he|she|it)\s+(have|go|do|don't|make)\b/.test(lower) &&
      !/\bdiscuss about\b/.test(lower) &&
      !/\binformation(s)\b/.test(lower) &&
      text.length >= 18 &&
      /^[A-Z]/.test(text) &&
      /[.!?]$/.test(text))

  if (looksClean) {
    return {
      original_text: text,
      corrected_text: text,
      is_correct: true,
      language: lang,
      hint: t(
        lang,
        'Baca ulang sekali lagi dengan suara pelan — kalimat ini sebenarnya sudah rapi dan alami.',
        'Read it aloud once more — this sentence is already grammatical and natural as written.',
      ),
      summary: t(
        lang,
        'Kalimatmu sudah benar secara tata bahasa dan terasa alami. Tidak ada perbaikan yang diperlukan.',
        'Your text is already accurate and natural. No changes are needed.',
      ),
      corrections: [],
    }
  }

  // Generic realistic tutor check for custom learner sentences
  const corrections: JournalEntry['corrections'] = []
  let corrected = text

  if (/\bdiscuss about\b/i.test(corrected)) {
    corrected = corrected.replace(/\bdiscuss about\b/gi, 'discuss')
    corrections.push({
      id: 'c-discuss',
      original: 'discuss about',
      corrected: 'discuss',
      category: 'grammar_error',
      concept: 'Transitive verbs without prepositions',
      explanation: t(
        lang,
        '"Discuss" sudah berarti "membahas tentang", sehingga langsung diikuti objek tanpa "about".',
        '"Discuss" is transitive and takes its object directly without "about".',
      ),
      alternative: 'talk about',
    })
  }

  if (/\binformations\b/i.test(corrected)) {
    corrected = corrected.replace(/\binformations\b/gi, 'information')
    corrections.push({
      id: 'c-info',
      original: 'informations',
      corrected: 'information',
      category: 'grammar_error',
      concept: 'Uncountable nouns',
      explanation: t(
        lang,
        '"Information" adalah nomina tak terhitung (uncountable) sehingga tidak memakai akhiran -s.',
        '"Information" is uncountable in English and does not take a plural -s.',
      ),
      alternative: 'pieces of information',
    })
  }

  if (/\b(he|she|it)\s+have\b/i.test(corrected)) {
    corrected = corrected.replace(/\b(he|she|it)\s+have\b/gi, '$1 has')
    corrections.push({
      id: 'c-has',
      original: 'have',
      corrected: 'has',
      category: 'grammar_error',
      concept: 'Third-person singular subject-verb agreement',
      explanation: t(
        lang,
        'Setelah subjek tunggal (he/she/it), gunakan "has" pada present simple.',
        'After a singular third-person subject (he/she/it), use "has" in the present simple.',
      ),
    })
  }

  if (!/^[A-Z]/.test(corrected)) {
    const fixed = corrected.charAt(0).toUpperCase() + corrected.slice(1)
    corrections.push({
      id: 'c-cap',
      original: corrected.slice(0, Math.min(18, corrected.length)),
      corrected: fixed.slice(0, Math.min(18, fixed.length)),
      category: 'grammar_error',
      concept: 'Sentence capitalization',
      explanation: t(
        lang,
        'Awali kalimat bahasa Inggris dengan huruf kapital.',
        'Start English sentences with a capital letter.',
      ),
    })
    corrected = fixed
  }

  if (!/[.!?]$/.test(corrected)) {
    corrected = `${corrected}.`
    corrections.push({
      id: 'c-punct',
      original: text.slice(-Math.min(16, text.length)),
      corrected: corrected.slice(-Math.min(17, corrected.length)),
      category: 'unnatural',
      concept: 'End-of-sentence punctuation',
      explanation: t(
        lang,
        'Tambahkan tanda titik di akhir kalimat agar batas gagasan jelas saat dibaca.',
        'Add closing punctuation so the sentence boundary is clear to the reader.',
      ),
    })
  }

  if (corrections.length === 0) {
    return {
      original_text: text,
      corrected_text: text,
      is_correct: true,
      language: lang,
      hint: t(
        lang,
        'Periksa subjek dan kata kerja utamamu — keduanya sudah serasi.',
        'Check your main subject and verb — both already line up cleanly.',
      ),
      summary: t(
        lang,
        'Kalimatmu sudah benar dan mudah dipahami. Tidak ada kesalahan yang perlu diubah.',
        'Your sentence is clear and grammatical. No corrections are needed.',
      ),
      corrections: [],
    }
  }

  return {
    original_text: text,
    corrected_text: corrected,
    is_correct: false,
    language: lang,
    hint: t(
      lang,
      'Coba periksa kembali bentuk kata kerja, preposisi setelah kata kerja, atau tanda baca di akhir kalimat.',
      'Take a second look at verb forms, prepositions after verbs, and sentence punctuation.',
    ),
    summary: t(
      lang,
      `Ditemukan ${corrections.length} catatan kecil untuk membuat tulisanmu lebih tepat tanpa mengubah maknanya.`,
      `Found ${corrections.length} focused refinement${corrections.length > 1 ? 's' : ''} while keeping your original meaning.`,
    ),
    corrections,
  }
}

/* -------------------------------------------------------------------------- */
/* Grammar Analysis Mock — POST /api/grammar/analyze                          */
/* -------------------------------------------------------------------------- */

export function buildGrammarAnalysis(
  rawSentence: string,
  lang: ExplanationLanguage,
): GrammarAnalysisResponse {
  const sentence = normalizeSentence(rawSentence)

  if (isHeroSentence(sentence)) {
    return {
      sentence,
      meaning: t(
        lang,
        'Siswa yang belajar dengan sungguh-sungguh itu berhasil lulus ujian.',
        'The specific student who put in serious study effort succeeded in passing the exam.',
      ),
      sentence_type: 'Complex sentence',
      sentence_type_note: t(
        lang,
        'Terdiri dari satu klausa utama ("The student ... passed the exam") dan satu klausa relatif penjelas ("who studied hard") yang tersisip di dalam subjek.',
        'Contains one independent clause ("The student ... passed the exam") with a defining relative clause ("who studied hard") embedded inside the subject.',
      ),
      clauses: [
        {
          kind: 'Main clause',
          text: 'The student [who studied hard] passed the exam.',
          explanation: t(
            lang,
            'Menyampaikan inti peristiwa: siswa tersebut lulus ujian.',
            'Carries the primary statement: the student passed the exam.',
          ),
        },
        {
          kind: 'Defining relative clause',
          text: 'who studied hard',
          explanation: t(
            lang,
            'Menentukan siswa mana yang dimaksud. Tanpa klausa ini, pembaca belum tahu siswa mana yang dibicarakan.',
            'Identifies which student is being referred to. Because it is essential to identity, no commas surround it.',
          ),
        },
      ],
      roles: [
        {
          role: 'Subject',
          text: 'The student who studied hard',
          explanation: t(
            lang,
            'Seluruh frasa nomina—termasuk klausa relatifnya—berfungsi sebagai satu subjek utuh.',
            'The entire noun phrase—including its relative clause—acts as a single subject unit.',
          ),
        },
        {
          role: 'Predicate',
          text: 'passed the exam',
          explanation: t(
            lang,
            'Kata kerja utama "passed" bersama objeknya menjelaskan hasil yang dicapai subjek.',
            'The main verb "passed" plus its object states what the subject accomplished.',
          ),
        },
        {
          role: 'Object',
          text: 'the exam',
          explanation: t(
            lang,
            'Objek langsung dari kata kerja transitif "passed".',
            'Direct object of the transitive verb "passed".',
          ),
        },
        {
          role: 'Modifier',
          text: 'hard',
          explanation: t(
            lang,
            'Adverbia cara yang menerangkan intensitas kata kerja "studied".',
            'Adverb of manner modifying the verb "studied".',
          ),
        },
      ],
      verb_system: {
        tense: 'Past simple (studied, passed)',
        aspect: 'Simple (completed events)',
        voice: 'Active voice',
        mood: 'Indicative (statement of fact)',
        note: t(
          lang,
          'Kedua kata kerja memakai past simple karena menggambarkan dua kejadian lampau yang selesai berurutan.',
          'Both verbs use past simple to describe completed past actions in sequence.',
        ),
      },
      patterns: [
        {
          pattern: 'the + noun + who + verb phrase',
          concept: 'Defining relative clause for people',
          explanation: t(
            lang,
            'Pola ini setara dengan "… yang …" untuk manusia. Gunakan "who" (atau "that" dalam ragam santai) untuk menghubungkan nomina dengan tindakannya.',
            'Identifies a person by their action using "who" (or "that" informally) directly after the noun.',
          ),
        },
        {
          pattern: 'study hard / work hard',
          concept: 'Flat adverbs (hard vs. hardly)',
          explanation: t(
            lang,
            '"Hard" tetap berbentuk "hard" ketika menjadi adverbia; jangan menambahkan -ly karena "hardly" bermakna "hampir tidak".',
            '"Hard" stays unchanged as an adverb of effort; adding -ly shifts the meaning to "barely / almost not".',
          ),
        },
      ],
      alternate_readings: [
        t(
          lang,
          'Secara struktural kalimat ini tidak ambigu. Namun secara makna, pembaca biasanya menyimpulkan hubungan sebab-akibat (karena belajar keras, ia lulus), meski kata "because" tidak tertulis secara eksplisit.',
          'Syntactically unambiguous. Pragmatically, readers often infer a cause-and-effect link (studying hard led to passing), even though "because" is not explicitly stated.',
        ),
      ],
    }
  }

  const words = sentence.replace(/[.!?]+$/, '').split(/\s+/)
  const hasSubordinator =
    /\b(although|though|because|while|when|if|since|who|which|that)\b/i.test(
      sentence,
    )
  const hasCoordinator = /,\s+(and|but|so|yet)\b/i.test(sentence)
  const sentenceType = hasSubordinator
    ? hasCoordinator
      ? 'Compound-complex sentence'
      : 'Complex sentence'
    : hasCoordinator
      ? 'Compound sentence'
      : 'Simple sentence'

  const splitIndex = Math.max(1, Math.min(3, Math.floor(words.length / 3)))
  const subjectGuess = words.slice(0, splitIndex).join(' ')
  const predicateGuess = words.slice(splitIndex).join(' ') || sentence

  return {
    sentence,
    meaning: t(
      lang,
      `Kalimat ini menyampaikan gagasan utuh tentang "${subjectGuess}" dan apa yang terjadi pada bagian "${predicateGuess}".`,
      `This sentence expresses a complete thought centered on "${subjectGuess}" and the action or state described in "${predicateGuess}".`,
    ),
    sentence_type: sentenceType,
    sentence_type_note: t(
      lang,
      hasSubordinator
        ? 'Terdeteksi kata penghubung subordinatif yang menghubungkan gagasan utama dengan klausa pendukung.'
        : 'Memiliki satu inti subjek-predikat yang langsung menyampaikan gagasan utama.',
      hasSubordinator
        ? 'Contains a subordinating connector linking a supporting clause to the main clause.'
        : 'Organized around a single primary subject-predicate core.',
    ),
    clauses: [
      {
        kind: 'Primary clause',
        text: sentence,
        explanation: t(
          lang,
          'Periksa kata kerja utama untuk memisahkan klausa inti dari keterangan tambahan.',
          'Locate the finite main verb to separate the core clause from supporting modifiers.',
        ),
      },
    ],
    roles: [
      {
        role: 'Subject',
        text: subjectGuess,
        explanation: t(
          lang,
          'Kandidat frasa subjek di awal kalimat.',
          'Likely subject phrase opening the clause.',
        ),
      },
      {
        role: 'Predicate',
        text: predicateGuess,
        explanation: t(
          lang,
          'Kandidat predikat yang berisi kata kerja dan pelengkapnya.',
          'Likely predicate containing the verb and its complements.',
        ),
      },
    ],
    verb_system: {
      tense: /\b(was|were|did|went|had|passed|studied|arrived|decided)\b/i.test(
        sentence,
      )
        ? 'Past'
        : 'Present / General',
      aspect: /\b(has|have|had)\s+\w+(ed|en)\b/i.test(sentence)
        ? 'Perfect'
        : /\b(is|are|was|were)\s+\w+ing\b/i.test(sentence)
          ? 'Progressive'
          : 'Simple',
      voice: /\b(was|were|is|are|been)\s+\w+(ed|en)\b/i.test(sentence)
        ? 'Possible passive voice'
        : 'Active voice',
      mood: sentence.trim().endsWith('?')
        ? 'Interrogative'
        : 'Indicative',
      note: t(
        lang,
        'Ringkasan otomatis berbasis pola permukaan (mode mock). Sambungkan API AI untuk analisis mendalam di tiap klausa.',
        'Heuristic summary in mock mode. Connect the live API for deep clause-by-clause verb analysis.',
      ),
    },
    patterns: [
      {
        pattern: 'Subject + Finite Verb + Complement',
        concept: 'Core English SVO word order',
        explanation: t(
          lang,
          'Bahasa Inggris sangat bergantung pada urutan subjek → kata kerja → objek/pelengkap untuk menjaga kejelasan makna.',
          'English relies strongly on Subject → Verb → Object/Complement word order to signal grammatical roles.',
        ),
      },
    ],
    alternate_readings: [
      t(
        lang,
        'Tanpa konteks paragraf penuh, frasa keterangan di akhir kalimat kadang bisa menerangkan kata kerja atau nomina tepat sebelumnya.',
        'Without surrounding paragraph context, trailing modifiers can sometimes attach either to the main verb or to the nearest noun.',
      ),
    ],
  }
}

/* -------------------------------------------------------------------------- */
/* Sentence Mining Suggestions Mock — POST /api/sentence-mining/analyze       */
/* -------------------------------------------------------------------------- */

export const SAMPLE_MINING_PASSAGE = {
  title: 'On slow reading and lasting memory',
  url: 'https://example.org/essays/slow-reading',
  passage:
    'Even when we are short on time, pausing to unpack one clear sentence pays off in the long run. Instead of skimming past an unfamiliar phrase, we can look up how it works in context and try it in our own words. The student who studied hard passed the exam.',
}

export function buildMiningSuggestions(
  rawSentence: string,
  lang: ExplanationLanguage,
): MiningSuggestion[] {
  const sentence = normalizeSentence(rawSentence)
  const lower = sentence.toLowerCase()

  if (lower.includes('pays off') || lower.includes('short on time')) {
    return [
      {
        temp_id: 'sug-1',
        item_type: 'phrase',
        source_text: 'pays off in the long run',
        target_text: t(
          lang,
          'membuahkan hasil dalam jangka panjang',
          'brings worthwhile results over time',
        ),
        context: sentence,
        example:
          'Practicing fifteen minutes a day really pays off in the long run.',
        explanation: t(
          lang,
          'Phrasal verb "pay off" berarti usaha yang awalnya terasa berat akhirnya terbayar. "In the long run" menekankan hasil jangka panjang.',
          'The phrasal verb "pay off" means an effort becomes worthwhile later; "in the long run" emphasizes results over a longer period.',
        ),
        cefr_estimate: 'B2',
      },
      {
        temp_id: 'sug-2',
        item_type: 'phrase',
        source_text: 'short on time',
        target_text: t(
          lang,
          'kekurangan waktu / waktunya sempit',
          'having very little time available',
        ),
        context: sentence,
        example: 'We are a bit short on time, so let us focus on two questions.',
        explanation: t(
          lang,
          'Ungkapan alami sehari-hari untuk "tidak punya banyak waktu". Bisa juga dipakai untuk hal lain, misalnya "short on ideas".',
          'A natural idiomatic expression for having limited time. Works with other nouns too, such as "short on budget" or "short on ideas".',
        ),
        cefr_estimate: 'B1',
      },
      {
        temp_id: 'sug-3',
        item_type: 'grammar_pattern',
        source_text: 'Even when [clause], [gerund phrase] + verb',
        target_text: t(
          lang,
          'Bahkan ketika …, melakukan … tetap …',
          'Contrastive opening + gerund subject',
        ),
        context: sentence,
        example:
          'Even when the text feels dense, reading one paragraph carefully helps.',
        explanation: t(
          lang,
          'Menggunakan gerund ("pausing to unpack...") sebagai subjek kalimat membuat tulisan terasa lebih padat dan mengalir alami.',
          'Using a gerund phrase ("pausing to unpack...") as the subject creates a concise, natural English sentence.',
        ),
        cefr_estimate: 'B2',
      },
    ]
  }

  if (lower.includes('instead of skimming') || lower.includes('in context')) {
    return [
      {
        temp_id: 'sug-skim-1',
        item_type: 'phrase',
        source_text: 'skim past',
        target_text: t(
          lang,
          'membaca sekilas lalu melewatkan',
          'read quickly and skip over without noticing details',
        ),
        context: sentence,
        example: 'Do not skim past the transition words—they signal the twist.',
        explanation: t(
          lang,
          '"Skim" berarti membaca cepat untuk inti umum; ditambah "past" menekankan kita melewati bagian penting tanpa berhenti.',
          '"Skim" means to read rapidly for gist; adding "past" stresses moving beyond something without stopping to notice it.',
        ),
        cefr_estimate: 'B2',
      },
      {
        temp_id: 'sug-skim-2',
        item_type: 'grammar_pattern',
        source_text: 'Instead of + V-ing, [subject] can [verb]',
        target_text: t(
          lang,
          'Daripada melakukan X, kita bisa melakukan Y',
          'Contrasting an avoided habit with a better choice',
        ),
        context: sentence,
        example:
          'Instead of translating word by word, try noticing full phrases.',
        explanation: t(
          lang,
          'Setelah "instead of", kata kerja selalu memakai bentuk -ing (gerund), bukan bentuk dasar.',
          'Because "of" is a preposition, any verb right after "instead of" takes the -ing form.',
        ),
        cefr_estimate: 'B1',
      },
    ]
  }

  if (isHeroSentence(sentence)) {
    return [
      {
        temp_id: 'sug-hero-1',
        item_type: 'grammar_pattern',
        source_text: 'The + [person] + who + [past verb phrase]',
        target_text: t(
          lang,
          'Klausa relatif penjelas untuk orang ("… yang …")',
          'Defining relative clause identifying a person',
        ),
        context: sentence,
        example: 'The colleague who led the workshop shared her slides.',
        explanation: t(
          lang,
          'Gunakan "who" tanpa koma ketika klausa tersebut penting untuk menjelaskan siapa orang yang dimaksud.',
          'Use "who" without commas when the clause is essential to identify the person.',
        ),
        cefr_estimate: 'B1',
      },
      {
        temp_id: 'sug-hero-2',
        item_type: 'phrase',
        source_text: 'pass the exam',
        target_text: t(lang, 'lulus ujian', 'succeed in an exam'),
        context: sentence,
        example: 'She felt relieved when she heard she had passed the exam.',
        explanation: t(
          lang,
          'Kolokasi alami: "pass an exam" (tanpa preposisi "in"). Lawannya adalah "fail an exam".',
          'Natural verb-noun collocation: "pass an exam" takes no preposition. Its opposite is "fail an exam".',
        ),
        cefr_estimate: 'A2',
      },
    ]
  }

  // Fallback smart extraction from arbitrary sentence
  const words = sentence
    .replace(/[^a-zA-Z'\s-]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 5)
  const focusWord =
    words.at(0) ?? sentence.split(/\s+/).at(0) ?? sentence

  return [
    {
      temp_id: `sug-custom-1`,
      item_type: 'word',
      source_text: focusWord,
      target_text: t(
        lang,
        `Makna kontekstual "${focusWord}" (ubah sesuai catatanmu)`,
        `Contextual meaning of "${focusWord}" (edit to match your notes)`,
      ),
      context: sentence,
      example: sentence,
      explanation: t(
        lang,
        'Saran awal dari mode mock. Ubah arti dan penjelasan sesuai konteks bacaanmu sebelum menyimpan.',
        'Starter suggestion in mock mode. Edit the meaning and explanation to fit your reading context before saving.',
      ),
      cefr_estimate: 'B1',
    },
    {
      temp_id: `sug-custom-2`,
      item_type: 'sentence',
      source_text: sentence,
      target_text: t(
        lang,
        'Ringkasan makna kalimat utuh (silakan sunting)',
        'Paraphrase or core meaning of this sentence (editable)',
      ),
      context: sentence,
      example: sentence,
      explanation: t(
        lang,
        'Menyimpan kalimat utuh membantu kamu mengingat urutan kata dan nuansa konteks sekaligus.',
        'Saving a full authentic sentence helps you remember word order, collocations, and register together.',
      ),
      cefr_estimate: 'B1',
    },
  ]
}

/* -------------------------------------------------------------------------- */
/* Seeded Initial State                                                       */
/* -------------------------------------------------------------------------- */

const daysAgo = (days: number) =>
  new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()

const hoursAgo = (hours: number) =>
  new Date(Date.now() - hours * 60 * 60 * 1000).toISOString()

export const INITIAL_LEARNING_ITEMS: LearningItem[] = [
  {
    id: 'li-1',
    item_type: 'phrase',
    source_text: 'pay off in the long run',
    target_text: 'bring worthwhile results over time / membuahkan hasil jangka panjang',
    context:
      'Even when we are short on time, pausing to unpack one clear sentence pays off in the long run.',
    example: 'Reviewing a few sentences each morning pays off in the long run.',
    explanation:
      'Combines the phrasal verb "pay off" (effort becomes worth it) with "in the long run" (over an extended period).',
    source_title: 'On slow reading and lasting memory',
    source_url: 'https://example.org/essays/slow-reading',
    cefr_estimate: 'B2',
    created_at: daysAgo(5),
    updated_at: daysAgo(5),
  },
  {
    id: 'li-2',
    item_type: 'word',
    source_text: 'reluctant',
    target_text: 'unwilling and hesitant / enggan, ragu-ragu',
    context:
      'At first I was reluctant to speak during the weekly stand-up because I worried about making tense mistakes.',
    example: 'She was reluctant to accept the offer without reading the details.',
    explanation:
      'Often followed by "to + verb" (reluctant to ask, reluctant to leave). Stronger than merely "shy" because it implies hesitation.',
    source_title: 'Work reflection journal',
    source_url: null,
    cefr_estimate: 'B2',
    created_at: daysAgo(4),
    updated_at: daysAgo(4),
  },
  {
    id: 'li-3',
    item_type: 'phrase',
    source_text: 'in time for',
    target_text: 'early enough to catch or attend something / sempat sebelum mulai',
    context:
      'Although the train was delayed, we arrived in time for the opening talk.',
    example: 'We submitted the draft just in time for the client review.',
    explanation:
      'Notice the contrast: "on time" means right at the scheduled time, while "in time for" means early enough not to miss something.',
    source_title: 'Commute notes',
    source_url: null,
    cefr_estimate: 'B1',
    created_at: daysAgo(3),
    updated_at: daysAgo(3),
  },
  {
    id: 'li-4',
    item_type: 'grammar_pattern',
    source_text: 'Although [clause A], [clause B]',
    target_text: 'Contrast two facts without adding "but" in the second clause',
    context:
      'Although the train was delayed, we arrived in time for the opening talk.',
    example:
      'Although the article was long, its examples made the concept easy to follow.',
    explanation:
      'In Indonesian we often pair "Meskipun ..., tetapi ...". In English, use either "Although ..., ..." OR "..., but ..." — never both together.',
    source_title: 'Grammar study desk',
    source_url: null,
    cefr_estimate: 'B1',
    created_at: daysAgo(2),
    updated_at: daysAgo(2),
  },
  {
    id: 'li-5',
    item_type: 'sentence',
    source_text: 'The student who studied hard passed the exam.',
    target_text: 'Defining relative clause embedded inside the subject noun phrase',
    context: 'The student who studied hard passed the exam.',
    example: 'The designer who sketched the layout presented the final draft.',
    explanation:
      'The clause "who studied hard" sits directly after "student" with no commas, defining which student we are talking about.',
    source_title: 'Grammar Tree study',
    source_url: null,
    cefr_estimate: 'B1',
    created_at: daysAgo(1),
    updated_at: daysAgo(1),
  },
]

export const INITIAL_JOURNAL_ENTRIES: JournalEntry[] = [
  {
    id: 'je-1',
    original_text:
      'Yesterday I go to the office very early because I must finish report before meeting start.',
    corrected_text:
      'Yesterday I went to the office very early because I had to finish a report before the meeting started.',
    is_correct: false,
    hint: 'Look at the time anchor "Yesterday": three verbs are still in present/base form, and two singular nouns need articles.',
    summary:
      'Your meaning is completely clear. The edits align past-time verbs and add missing articles before singular countable nouns.',
    corrections: [
      {
        id: 'je1-c1',
        original: 'I go',
        corrected: 'I went',
        category: 'grammar_error',
        concept: 'Past simple with past time marker',
        explanation:
          'Because "Yesterday" places the event in the past, use past simple "went".',
      },
      {
        id: 'je1-c2',
        original: 'I must finish',
        corrected: 'I had to finish',
        category: 'unnatural',
        concept: 'Past obligation (must vs. had to)',
        explanation:
          'English uses "had to" instead of "must" for obligation in the past.',
        alternative: 'I needed to finish',
      },
      {
        id: 'je1-c3',
        original: 'finish report before meeting start',
        corrected: 'finish a report before the meeting started',
        category: 'grammar_error',
        concept: 'Articles (a / an / the)',
        explanation:
          'Singular countable nouns ("report", "meeting") need determiners, and "started" keeps past tense consistent.',
      },
    ],
    language: 'en',
    created_at: hoursAgo(18),
  },
  {
    id: 'je-2',
    original_text:
      'Although the train was delayed, we arrived in time for the opening talk.',
    corrected_text:
      'Although the train was delayed, we arrived in time for the opening talk.',
    is_correct: true,
    hint: 'This sentence is already grammatical and natural.',
    summary: 'Your sentence is accurate and natural. No corrections needed.',
    corrections: [],
    language: 'en',
    created_at: daysAgo(2),
  },
]

export interface StoredReviewRecord {
  item: DueReviewItem
  scheduler_state: FsrsState
}

export const INITIAL_REVIEW_RECORDS: StoredReviewRecord[] = [
  {
    item: {
      id: 'rev-1',
      learning_item_id: 'li-1',
      format: 'cloze',
      item_type: 'phrase',
      prompt: 'Fill in the missing phrasal verb expression.',
      focus_excerpt:
        'Pausing to unpack one clear sentence _____ in the long run.',
      hint_id: 'Dua kata kerja frasal yang berarti "terbayar / membuahkan hasil" (p... o...).',
      hint_en: 'A two-word phrasal verb meaning "becomes worthwhile" (p... o...).',
      answer: 'pays off',
      explanation_id:
        '"Pays off" menggunakan akhiran -s karena subjeknya adalah frasa gerund tunggal ("Pausing to unpack one clear sentence").',
      explanation_en:
        '"Pays off" takes third-person -s because the subject is a singular gerund phrase ("Pausing to unpack one clear sentence").',
      source_title: 'On slow reading and lasting memory',
      due_at: hoursAgo(4),
      review_count: 2,
    },
    scheduler_state: {
      stability: 2.4,
      difficulty: 5.1,
      reps: 2,
      lapses: 0,
      state: 'review',
      last_review_at: daysAgo(2),
      due_at: hoursAgo(4),
    },
  },
  {
    item: {
      id: 'rev-2',
      learning_item_id: 'li-2',
      format: 'meaning_recall',
      item_type: 'word',
      prompt: 'Recall the meaning of the highlighted word in context.',
      focus_excerpt:
        'At first I was «reluctant» to speak during the weekly stand-up.',
      hint_id: 'Perasaan ragu-ragu atau kurang bersedia melakukan sesuatu.',
      hint_en: 'Hesitant or unwilling to do something.',
      answer: 'unwilling and hesitant (enggan / ragu-ragu)',
      explanation_id:
        '"Reluctant to + verb" menggambarkan rasa enggan karena ragu atau khawatir, bukan sekadar malas.',
      explanation_en:
        '"Reluctant to + verb" describes hesitation or unwillingness, often because of doubt or caution.',
      source_title: 'Work reflection journal',
      due_at: hoursAgo(3),
      review_count: 1,
    },
    scheduler_state: {
      stability: 1.5,
      difficulty: 5.6,
      reps: 1,
      lapses: 0,
      state: 'learning',
      last_review_at: daysAgo(1),
      due_at: hoursAgo(3),
    },
  },
  {
    item: {
      id: 'rev-3',
      learning_item_id: 'li-3',
      format: 'phrase_completion',
      item_type: 'phrase',
      prompt: 'Complete the phrase meaning "early enough not to miss it".',
      focus_excerpt:
        'Although the train was delayed, we arrived _____ the opening talk.',
      hint_id: 'Bukan "on time" (tepat waktu), melainkan frasa "in _____ for".',
      hint_en: 'Contrast with "on time" — starts with "in ..." and ends with "for".',
      answer: 'in time for',
      explanation_id:
        '"In time for + acara" berarti tiba cukup awal sebelum acara dimulai, meski perjalanan sempat tertunda.',
      explanation_en:
        '"In time for + event" means arriving early enough before the event starts.',
      source_title: 'Commute notes',
      due_at: hoursAgo(2),
      review_count: 3,
    },
    scheduler_state: {
      stability: 4.1,
      difficulty: 4.7,
      reps: 3,
      lapses: 0,
      state: 'review',
      last_review_at: daysAgo(4),
      due_at: hoursAgo(2),
    },
  },
  {
    item: {
      id: 'rev-4',
      learning_item_id: 'li-4',
      format: 'pattern_production',
      item_type: 'grammar_pattern',
      prompt: 'Write one short sentence using this contrast pattern.',
      focus_excerpt: 'Although [clause A], [clause B]',
      hint_id:
        'Ingat: jangan tambahkan "but" di klausa kedua setelah memakai "Although".',
      hint_en:
        'Remember: do not add "but" in the second clause when you begin with "Although".',
      answer:
        'Model: Although the documentation was dense, the examples made the flow clear.',
      explanation_id:
        'Dalam bahasa Inggris, "Although" sudah menyatakan pertentangan sehingga klausa kedua langsung dimulai dengan subjek.',
      explanation_en:
        '"Although" already marks the contrast, so the main clause starts directly with its subject (no "but").',
      source_title: 'Grammar study desk',
      due_at: hoursAgo(1),
      review_count: 1,
    },
    scheduler_state: {
      stability: 1.2,
      difficulty: 6.0,
      reps: 1,
      lapses: 1,
      state: 'relearning',
      last_review_at: daysAgo(1),
      due_at: hoursAgo(1),
    },
  },
]

export const INITIAL_ERROR_PATTERNS: ErrorPattern[] = [
  {
    id: 'err-articles',
    category: 'grammar_error',
    concept: 'Articles (a / an / the)',
    count: 9,
    first_seen_at: daysAgo(19),
    last_seen_at: hoursAgo(18),
    examples: [
      {
        original: 'I must finish report before meeting start.',
        corrected: 'I had to finish a report before the meeting started.',
        explanation_id:
          'Nomina tunggal dapat dihitung ("report", "meeting") memerlukan artikel seperti "a" atau "the".',
        explanation_en:
          'Singular countable nouns ("report", "meeting") require a determiner such as "a" or "the".',
        seen_at: hoursAgo(18),
      },
      {
        original: 'She gave me good advice about interview.',
        corrected: 'She gave me good advice about the interview.',
        explanation_id:
          '"Advice" tidak terhitung (tanpa "a"), sedangkan "interview" spesifik sehingga memakai "the".',
        explanation_en:
          '"Advice" is uncountable (no "a"), while a specific "interview" takes "the".',
        seen_at: daysAgo(5),
      },
    ],
  },
  {
    id: 'err-past-tense',
    category: 'grammar_error',
    concept: 'Past simple consistency',
    count: 7,
    first_seen_at: daysAgo(16),
    last_seen_at: hoursAgo(18),
    examples: [
      {
        original: 'Yesterday I go to the office very early.',
        corrected: 'Yesterday I went to the office very early.',
        explanation_id:
          'Kata kerja berubah ke bentuk lampau ("went") ketika ada penanda waktu lampau ("Yesterday").',
        explanation_en:
          'Shift the verb to past simple ("went") when anchored to a past time like "Yesterday".',
        seen_at: hoursAgo(18),
      },
      {
        original: 'Last week we discuss the release schedule.',
        corrected: 'Last week we discussed the release schedule.',
        explanation_id:
          'Gunakan "discussed" untuk kejadian yang selesai minggu lalu.',
        explanation_en: 'Use "discussed" for a finished action last week.',
        seen_at: daysAgo(6),
      },
    ],
  },
  {
    id: 'err-be-verb',
    category: 'grammar_error',
    concept: 'Verb vs. adjective (be + verb transfer)',
    count: 5,
    first_seen_at: daysAgo(14),
    last_seen_at: daysAgo(3),
    examples: [
      {
        original: 'I am very agree with your opinion.',
        corrected: 'I strongly agree with your opinion.',
        explanation_id:
          '"Agree" adalah kata kerja, sehingga tidak memakai "am" dan dipasangkan dengan "strongly", bukan "very".',
        explanation_en:
          '"Agree" is a verb, so omit "am" and pair it with "strongly" instead of "very".',
        seen_at: daysAgo(3),
      },
    ],
  },
  {
    id: 'err-collocation',
    category: 'unnatural',
    concept: 'Natural collocations & modal verbs',
    count: 4,
    first_seen_at: daysAgo(12),
    last_seen_at: hoursAgo(18),
    examples: [
      {
        original: 'I must finish the report yesterday.',
        corrected: 'I had to finish the report yesterday.',
        explanation_id:
          'Untuk kewajiban di masa lalu, gunakan "had to" alih-alih "must".',
        explanation_en: 'Use "had to" instead of "must" for past obligation.',
        seen_at: hoursAgo(18),
      },
    ],
  },
  {
    id: 'err-context',
    category: 'wrong_in_context',
    concept: 'Register & tone in discussion',
    count: 2,
    first_seen_at: daysAgo(9),
    last_seen_at: daysAgo(4),
    examples: [
      {
        original: 'Your draft has some small problems.',
        corrected: 'Your draft has a few small issues.',
        explanation_id:
          'Dalam diskusi kerja, "a few small issues" terdengar lebih konstruktif dan halus.',
        explanation_en:
          'In collaborative discussions, "a few small issues" sounds more constructive.',
        seen_at: daysAgo(4),
      },
    ],
  },
]
