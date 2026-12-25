import type {
  ExplanationLanguage,
  GrammarNode,
  GrammarPracticeExercise,
  GrammarTreeResponse,
} from './schemas'
import {
  DEFAULT_GRAMMAR_SENTENCE,
  buildHeroConstituencyTree,
  normalizeSentence,
} from './mock-data'

function t(lang: ExplanationLanguage, id: string, en: string): string {
  return lang === 'id' ? id : en
}

function buildTrainTree(lang: ExplanationLanguage): GrammarNode {
  return {
    label: 'S',
    function: 'Main sentence',
    text: 'Although the train was delayed, we arrived in time.',
    grammar_concept_id: 'adverbial-clause-contrast',
    explanation: t(
      lang,
      'Kalimat kompleks yang menggabungkan klausa keterangan pertentangan ("Although the train was delayed") dengan klausa utama ("we arrived in time").',
      'A complex sentence pairing a concessive adverbial clause ("Although the train was delayed") with the main clause ("we arrived in time").',
    ),
    children: [
      {
        label: 'AdvCl',
        function: 'Modifier (Adverbial clause)',
        text: 'Although the train was delayed',
        grammar_concept_id: 'although-no-but',
        explanation: t(
          lang,
          'Klausa anak yang memberi latar pertentangan. Karena sudah dimulai dengan "Although", klausa utama tidak boleh memakai "but".',
          'A subordinate clause giving a contrasting condition. Because "Although" already marks contrast, the main clause does not add "but".',
        ),
        children: [
          {
            label: 'SubConj',
            function: 'Subordinator',
            text: 'Although',
            explanation: t(
              lang,
              'Kata penghubung subordinatif yang menyatakan pertentangan ("meskipun").',
              'Subordinating conjunction introducing a contrast.',
            ),
            children: [],
          },
          {
            label: 'NP',
            function: 'Subject (of subordinate clause)',
            text: 'the train',
            explanation: t(
              lang,
              'Subjek di dalam klausa anak yang mengalami tindakan pasif "was delayed".',
              'Subject inside the subordinate clause receiving the passive verb "was delayed".',
            ),
            children: [],
          },
          {
            label: 'VP',
            function: 'Predicate (Passive)',
            text: 'was delayed',
            explanation: t(
              lang,
              'Predikat pasif past simple (be + V3) karena kereta mengalami keterlambatan.',
              'Past simple passive verb phrase (was + past participle).',
            ),
            children: [],
          },
        ],
      },
      {
        label: 'NP',
        function: 'Subject',
        text: 'we',
        explanation: t(
          lang,
          'Subjek utama kalimat yang melakukan tindakan "arrived".',
          'The main clause subject performing the action "arrived".',
        ),
        children: [],
      },
      {
        label: 'VP',
        function: 'Predicate',
        text: 'arrived in time',
        explanation: t(
          lang,
          'Predikat utama yang terdiri dari kata kerja intransitif "arrived" dan frasa preposisi "in time".',
          'The main predicate combining the intransitive verb "arrived" with the prepositional modifier "in time".',
        ),
        children: [
          {
            label: 'V',
            function: 'Main verb (Past simple)',
            text: 'arrived',
            explanation: t(
              lang,
              'Kata kerja utama bentuk lampau; "arrive" intransitif sehingga tidak butuh objek langsung.',
              'Past simple main verb; "arrive" is intransitive and takes no direct object.',
            ),
            children: [],
          },
          {
            label: 'PP',
            function: 'Modifier (Time phrase)',
            text: 'in time',
            explanation: t(
              lang,
              'Frasa preposisi keterangan waktu yang berarti "sempat / cukup awal sebelum terlambat".',
              'Prepositional phrase meaning "early enough not to miss it".',
            ),
            children: [],
          },
        ],
      },
    ],
  }
}

function buildManagerTree(lang: ExplanationLanguage): GrammarNode {
  return {
    label: 'S',
    function: 'Main sentence',
    text: 'My manager asked me to revise the quarterly report.',
    grammar_concept_id: 'verb-object-infinitive',
    explanation: t(
      lang,
      'Kalimat dengan pola "ask + object + to-infinitive" untuk menyampaikan permintaan kepada seseorang.',
      'A sentence using the "ask + object + to-infinitive" pattern to express a request.',
    ),
    children: [
      {
        label: 'NP',
        function: 'Subject',
        text: 'My manager',
        explanation: t(
          lang,
          'Frasa nomina subjek yang mengajukan permintaan.',
          'The subject noun phrase making the request.',
        ),
        children: [
          {
            label: 'Det',
            function: 'Modifier (Possessive)',
            text: 'My',
            explanation: t(
              lang,
              'Possessive determiner yang menerangkan kepemilikan pada "manager".',
              'Possessive determiner specifying "manager".',
            ),
            children: [],
          },
          {
            label: 'N',
            function: 'Head noun (Subject core)',
            text: 'manager',
            explanation: t(
              lang,
              'Nomina inti dari subjek.',
              'Head noun of the subject phrase.',
            ),
            children: [],
          },
        ],
      },
      {
        label: 'VP',
        function: 'Predicate',
        text: 'asked me to revise the quarterly report',
        explanation: t(
          lang,
          'Predikat utama yang terdiri dari kata kerja "asked", objek orang "me", dan pelengkap to-infinitive.',
          'Main predicate containing the verb "asked", the person object "me", and the to-infinitive complement.',
        ),
        children: [
          {
            label: 'V',
            function: 'Main verb (Past simple)',
            text: 'asked',
            explanation: t(
              lang,
              'Kata kerja utama bentuk lampau yang meminta objek + "to + V1".',
              'Main past-simple verb that takes an object followed by "to + base verb".',
            ),
            children: [],
          },
          {
            label: 'NP',
            function: 'Object',
            text: 'me',
            explanation: t(
              lang,
              'Objek langsung berupa kata ganti bentuk objek ("me", bukan "I") yang menerima permintaan.',
              'Direct object pronoun ("me") representing the person being asked.',
            ),
            children: [],
          },
          {
            label: 'InfCl',
            function: 'Complement (Infinitive clause)',
            text: 'to revise the quarterly report',
            explanation: t(
              lang,
              'Klausa infinitive yang menyatakan tindakan apa yang diminta untuk dilakukan.',
              'Infinitive clause stating the action requested of the object.',
            ),
            children: [
              {
                label: 'InfV',
                function: 'Infinitive verb',
                text: 'to revise',
                explanation: t(
                  lang,
                  'Bentuk "to + kata kerja dasar" (bukan "to revising" atau "revising").',
                  'Infinitive marker "to" plus base verb "revise".',
                ),
                children: [],
              },
              {
                label: 'NP',
                function: 'Object (of revise)',
                text: 'the quarterly report',
                explanation: t(
                  lang,
                  'Objek dari kata kerja "revise", dengan kata sifat "quarterly" menerangkan "report".',
                  'Direct object of "revise", with "quarterly" modifying "report".',
                ),
                children: [],
              },
            ],
          },
        ],
      },
    ],
  }
}

function buildArticleTree(lang: ExplanationLanguage): GrammarNode {
  return {
    label: 'S',
    function: 'Main sentence',
    text: 'The article that she recommended explains why habits stick.',
    grammar_concept_id: 'relative-and-noun-clause',
    explanation: t(
      lang,
      'Kalimat kompleks dengan dua klausa anak: klausa relatif di dalam subjek dan klausa nomina sebagai objek.',
      'A complex sentence containing two embedded clauses: a relative clause inside the subject and a noun clause as the object.',
    ),
    children: [
      {
        label: 'NP',
        function: 'Subject',
        text: 'The article that she recommended',
        explanation: t(
          lang,
          'Frasa subjek lengkap: inti "The article" diperjelas oleh klausa relatif "that she recommended".',
          'Full subject noun phrase: "The article" narrowed down by "that she recommended".',
        ),
        children: [
          {
            label: 'NP',
            function: 'Head noun phrase',
            text: 'The article',
            explanation: t(
              lang,
              'Inti subjek tunggal, sehingga kata kerja utama memakai akhiran -s ("explains").',
              'Singular head noun phrase, requiring the singular verb "explains".',
            ),
            children: [],
          },
          {
            label: 'RelCl',
            function: 'Modifier (Relative clause)',
            text: 'that she recommended',
            explanation: t(
              lang,
              'Klausa relatif yang menjelaskan artikel mana yang dimaksud.',
              'Defining relative clause identifying which article is meant.',
            ),
            children: [],
          },
        ],
      },
      {
        label: 'VP',
        function: 'Predicate',
        text: 'explains why habits stick',
        explanation: t(
          lang,
          'Predikat utama yang menggabungkan kata kerja "explains" dengan objek berupa klausa nomina.',
          'Main predicate pairing "explains" with a noun-clause object.',
        ),
        children: [
          {
            label: 'V',
            function: 'Main verb (Present simple)',
            text: 'explains',
            explanation: t(
              lang,
              'Kata kerja utama present simple dengan akhiran -s mengikuti subjek tunggal "The article".',
              'Third-person singular present verb agreeing with "The article".',
            ),
            children: [],
          },
          {
            label: 'NounCl',
            function: 'Object (Noun clause)',
            text: 'why habits stick',
            explanation: t(
              lang,
              'Klausa nomina yang berperan sebagai objek langsung dari "explains". Perhatikan urutannya: subjek + kata kerja ("why habits stick", bukan "why do habits stick").',
              'Noun clause acting as the direct object of "explains". Notice statement word order ("why habits stick", not "why do habits stick").',
            ),
            children: [],
          },
        ],
      },
    ],
  }
}

export function buildPracticeSentenceTreeIfKnown(
  rawSentence: string,
  lang: ExplanationLanguage,
): GrammarTreeResponse | null {
  const norm = normalizeSentence(rawSentence)
    .toLowerCase()
    .replace(/[.!?]+$/, '')

  if (norm === 'although the train was delayed, we arrived in time') {
    return {
      sentence: 'Although the train was delayed, we arrived in time.',
      tree_type: 'constituency',
      confidence: 'high',
      notes: [
        t(
          lang,
          'Klausa "Although the train was delayed" adalah modifier di awal kalimat; jangan tambahkan "but" sebelum "we arrived".',
          '"Although the train was delayed" frames the main clause with contrast; never add "but" before "we arrived".',
        ),
      ],
      root: buildTrainTree(lang),
    }
  }

  if (norm === 'my manager asked me to revise the quarterly report') {
    return {
      sentence: 'My manager asked me to revise the quarterly report.',
      tree_type: 'constituency',
      confidence: 'high',
      notes: [
        t(
          lang,
          'Kata kerja "ask" saat meminta seseorang melakukan sesuatu selalu memakai pola: ask + objek orang + to + V1.',
          'When requesting an action, "ask" follows the pattern: ask + person object + to + base verb.',
        ),
      ],
      root: buildManagerTree(lang),
    }
  }

  if (norm === 'the article that she recommended explains why habits stick') {
    return {
      sentence: 'The article that she recommended explains why habits stick.',
      tree_type: 'constituency',
      confidence: 'high',
      notes: [
        t(
          lang,
          'Perhatikan kesesuaian subjek-kata kerja jarak jauh: "The article ... explains", meskipun di tengahnya ada kata kerja lampau "recommended".',
          'Notice long-distance agreement: "The article ... explains" stays singular even with "that she recommended" sitting between them.',
        ),
      ],
      root: buildArticleTree(lang),
    }
  }

  return null
}

export function getPracticeExercises(
  lang: ExplanationLanguage,
): GrammarPracticeExercise[] {
  const heroTree = buildHeroConstituencyTree(lang).root

  return [
    {
      id: 'ex-student',
      sentence: DEFAULT_GRAMMAR_SENTENCE,
      cefr_estimate: 'B1',
      focus_topic_id: 'Klausa relatif di dalam subjek',
      focus_topic_en: 'Relative clause inside the subject',
      tree_root: heroTree,
      span_tasks: [
        {
          id: 'sp-subject',
          role_kind: 'subject',
          role_label: 'Subject',
          prompt_id: 'Tandai seluruh frasa subjek utama (termasuk penjelasnya).',
          prompt_en: 'Mark the complete main subject phrase (including its modifier).',
          expected_text: 'The student who studied hard',
          hint_id:
            'Siapa yang lulus ujian? Jangan berhenti di "The student" saja — cek apakah "who studied hard" ikut menentukan siswa mana yang dimaksud.',
          hint_en:
            'Who passed the exam? Do not stop at "The student" — check whether "who studied hard" belongs inside the subject phrase.',
          explanation_id:
            'Seluruh frasa "The student who studied hard" adalah satu unit subjek karena klausa relatif penjelas melekat langsung pada "student".',
          explanation_en:
            'The whole phrase "The student who studied hard" forms one subject unit because the defining relative clause narrows down "student".',
        },
        {
          id: 'sp-modifier',
          role_kind: 'modifier',
          role_label: 'Modifier (Relative clause)',
          prompt_id: 'Tandai klausa relatif yang menerangkan kata "student".',
          prompt_en: 'Mark the relative clause modifying "student".',
          expected_text: 'who studied hard',
          hint_id:
            'Cari bagian yang dimulai dengan kata penghubung untuk orang ("who") hingga kata keterangan cara di belakangnya.',
          hint_en:
            'Look for the clause starting with the relative pronoun "who" and ending with its manner adverb.',
          explanation_id:
            '"who studied hard" berfungsi seperti frasa "yang belajar keras" untuk memperjelas "student".',
          explanation_en:
            '"who studied hard" modifies "student" directly with no commas.',
        },
        {
          id: 'sp-predicate',
          role_kind: 'predicate',
          role_label: 'Predicate',
          prompt_id: 'Tandai predikat utama kalimat (kata kerja utama + objeknya).',
          prompt_en: 'Mark the main predicate (main verb + its object).',
          expected_text: 'passed the exam',
          hint_id:
            'Hati-hati: ada dua kata kerja ("studied" dan "passed"). Yang mana tindakan utama bagi "The student who studied hard"?',
          hint_en:
            'Careful: there are two verbs ("studied" and "passed"). Which one states the main clause outcome?',
          explanation_id:
            '"passed the exam" adalah predikat utama yang menyatakan hasil akhir dari subjek.',
          explanation_en:
            '"passed the exam" is the main verb phrase stating what the subject accomplished.',
        },
        {
          id: 'sp-object',
          role_kind: 'object',
          role_label: 'Object',
          prompt_id: 'Tandai objek langsung dari kata kerja "passed".',
          prompt_en: 'Mark the direct object of "passed".',
          expected_text: 'the exam',
          hint_id:
            'Ajukan pertanyaan "passed what?" — sertakan juga artikelnya.',
          hint_en: 'Ask "passed what?" — remember to include the article.',
          explanation_id:
            '"the exam" menerima tindakan kata kerja transitif "passed".',
          explanation_en:
            '"the exam" is the direct object of the transitive verb "passed".',
        },
      ],
      tree_blanks: [
        {
          id: 'tb-1',
          node_path: 'root.0',
          blank_kind: 'label_and_function',
          prompt_id: 'Apa peran frasa "The student who studied hard"?',
          prompt_en: 'What role does "The student who studied hard" play?',
          options: [
            'NP · Subject',
            'VP · Predicate',
            'NP · Object',
            'AdvCl · Modifier',
          ],
          expected: 'NP · Subject',
          hint_id:
            'Frasa ini berada sebelum kata kerja utama "passed" dan berpusat pada nomina "student".',
          hint_en:
            'This phrase precedes the main verb "passed" and centers on the noun "student".',
          explanation_id:
            'Frasa nomina (NP) ini menjadi Subject utama kalimat.',
          explanation_en: 'This noun phrase (NP) serves as the main Subject.',
        },
        {
          id: 'tb-2',
          node_path: 'root.0.2',
          blank_kind: 'text',
          prompt_id: 'Bagian kalimat mana yang menjadi RelCl · Modifier (Relative clause)?',
          prompt_en: 'Which span fills RelCl · Modifier (Relative clause)?',
          options: [
            'who studied hard',
            'The student',
            'passed the exam',
            'studied hard',
          ],
          expected: 'who studied hard',
          hint_id:
            'Klausa relatif selalu menyertakan kata ganti penghubungnya ("who").',
          hint_en:
            'A relative clause includes its opening relative pronoun ("who").',
          explanation_id:
            '"who studied hard" lengkap terdiri dari penghubung "who" dan predikat "studied hard".',
          explanation_en:
            '"who studied hard" includes both the relative pronoun "who" and its verb phrase.',
        },
        {
          id: 'tb-3',
          node_path: 'root.1',
          blank_kind: 'label_and_function',
          prompt_id: 'Apa label & fungsi dari "passed the exam"?',
          prompt_en: 'What is the label and function of "passed the exam"?',
          options: [
            'VP · Predicate',
            'NP · Subject',
            'RelCl · Modifier',
            'NP · Object',
          ],
          expected: 'VP · Predicate',
          hint_id:
            'Bagian ini diawali kata kerja utama "passed" dan menyatakan apa yang dilakukan subjek.',
          hint_en:
            'This span begins with the main verb "passed" and tells what the subject did.',
          explanation_id:
            '"passed the exam" adalah Verb Phrase (VP) yang menjadi Predicate utama.',
          explanation_en:
            '"passed the exam" is the main Verb Phrase (VP) acting as Predicate.',
        },
        {
          id: 'tb-4',
          node_path: 'root.1.1',
          blank_kind: 'label_and_function',
          prompt_id: 'Apa peran "the exam" di dalam predikat "passed the exam"?',
          prompt_en: 'What role does "the exam" play inside "passed the exam"?',
          options: [
            'NP · Object',
            'Adv · Modifier',
            'NP · Subject',
            'V · Main verb',
          ],
          expected: 'NP · Object',
          hint_id:
            'Kata kerja "passed" langsung diikuti benda yang dilalui/dilulusi.',
          hint_en:
            'It directly follows the transitive verb "passed" to answer "passed what?".',
          explanation_id: '"the exam" adalah NP yang berperan sebagai Object.',
          explanation_en: '"the exam" is a noun phrase acting as the direct Object.',
        },
      ],
    },
    {
      id: 'ex-train',
      sentence: 'Although the train was delayed, we arrived in time.',
      cefr_estimate: 'B1',
      focus_topic_id: 'Klausa pertentangan (Although ...)',
      focus_topic_en: 'Contrastive adverbial clause (Although ...)',
      tree_root: buildTrainTree(lang),
      span_tasks: [
        {
          id: 'tr-mod',
          role_kind: 'modifier',
          role_label: 'Modifier (Adverbial clause)',
          prompt_id: 'Tandai klausa pertentangan di awal kalimat.',
          prompt_en: 'Mark the contrasting adverbial clause at the start.',
          expected_text: 'Although the train was delayed',
          hint_id:
            'Mulai dari kata penghubung "Although" sampai sebelum tanda koma.',
          hint_en: 'Start at "Although" and stop right before the comma.',
          explanation_id:
            '"Although the train was delayed" memberi latar kontras bagi klausa utama.',
          explanation_en:
            '"Although the train was delayed" frames the main clause with contrast.',
        },
        {
          id: 'tr-subj',
          role_kind: 'subject',
          role_label: 'Subject (Main clause)',
          prompt_id: 'Tandai subjek dari klausa utama.',
          prompt_en: 'Mark the subject of the main clause.',
          expected_text: 'we',
          hint_id:
            'Cari subjek setelah tanda koma — bukan subjek "the train" di dalam klausa "Although".',
          hint_en:
            'Look after the comma — not "the train" inside the subordinate clause.',
          explanation_id:
            '"we" adalah subjek klausa utama yang melakukan kata kerja "arrived".',
          explanation_en:
            '"we" is the main clause subject performing "arrived".',
        },
        {
          id: 'tr-pred',
          role_kind: 'predicate',
          role_label: 'Predicate (Main clause)',
          prompt_id: 'Tandai predikat utama setelah subjek "we".',
          prompt_en: 'Mark the main predicate after "we".',
          expected_text: 'arrived in time',
          hint_id:
            'Sertakan kata kerja utama "arrived" beserta keterangan waktunya.',
          hint_en:
            'Include the main verb "arrived" along with its time phrase.',
          explanation_id:
            '"arrived in time" adalah predikat utama yang menyatakan hasil perjalanan.',
          explanation_en:
            '"arrived in time" forms the complete main predicate.',
        },
      ],
      tree_blanks: [
        {
          id: 'tr-b1',
          node_path: 'root.0',
          blank_kind: 'label_and_function',
          prompt_id: 'Apa peran "Although the train was delayed"?',
          prompt_en: 'What role does "Although the train was delayed" play?',
          options: [
            'AdvCl · Modifier (Adverbial clause)',
            'NP · Subject',
            'VP · Predicate',
            'NP · Object',
          ],
          expected: 'AdvCl · Modifier (Adverbial clause)',
          hint_id:
            'Klausa ini diawali kata penghubung subordinatif "Although" dan tidak bisa berdiri sendiri.',
          hint_en:
            'It begins with the subordinator "Although" and modifies the main clause.',
          explanation_id:
            'Klausa ini adalah Adverbial Clause (AdvCl) yang memodifikasi klausa utama.',
          explanation_en:
            'It is an adverbial clause modifying the main clause.',
        },
        {
          id: 'tr-b2',
          node_path: 'root.1',
          blank_kind: 'text',
          prompt_id: 'Kata mana yang menjadi NP · Subject utama?',
          prompt_en: 'Which span fills the main NP · Subject?',
          options: ['we', 'the train', 'Although', 'in time'],
          expected: 'we',
          hint_id:
            '"the train" adalah subjek klausa anak; siapa pelaku di klausa utama?',
          hint_en:
            '"the train" belongs to the subordinate clause; who acts in the main clause?',
          explanation_id: '"we" adalah subjek klausa utama.',
          explanation_en: '"we" is the subject of the independent clause.',
        },
        {
          id: 'tr-b3',
          node_path: 'root.2.1',
          blank_kind: 'label_and_function',
          prompt_id: 'Apa peran "in time" di dalam "arrived in time"?',
          prompt_en: 'What role does "in time" play inside "arrived in time"?',
          options: [
            'PP · Modifier (Time phrase)',
            'NP · Object',
            'NP · Subject',
            'V · Main verb',
          ],
          expected: 'PP · Modifier (Time phrase)',
          hint_id:
            '"arrive" tidak punya objek langsung; frasa yang diawali preposisi "in" memberi keterangan waktu.',
          hint_en:
            '"arrive" is intransitive; the phrase starting with "in" tells when/how early.',
          explanation_id:
            '"in time" adalah Prepositional Phrase (PP) yang berfungsi sebagai Modifier waktu.',
          explanation_en:
            '"in time" is a prepositional phrase functioning as a time modifier.',
        },
      ],
    },
    {
      id: 'ex-manager',
      sentence: 'My manager asked me to revise the quarterly report.',
      cefr_estimate: 'B2',
      focus_topic_id: 'Pola verb + object + to-infinitive',
      focus_topic_en: 'Verb + object + to-infinitive complement',
      tree_root: buildManagerTree(lang),
      span_tasks: [
        {
          id: 'mg-subj',
          role_kind: 'subject',
          role_label: 'Subject',
          prompt_id: 'Tandai subjek yang mengajukan permintaan.',
          prompt_en: 'Mark the subject making the request.',
          expected_text: 'My manager',
          hint_id: 'Jangan lupa menyertakan kata milik "My" di depan "manager".',
          hint_en: 'Include the possessive determiner "My" before "manager".',
          explanation_id: '"My manager" adalah frasa nomina subjek.',
          explanation_en: '"My manager" is the full subject noun phrase.',
        },
        {
          id: 'mg-pred',
          role_kind: 'predicate',
          role_label: 'Predicate',
          prompt_id: 'Tandai seluruh predikat utama kalimat.',
          prompt_en: 'Mark the full main predicate.',
          expected_text: 'asked me to revise the quarterly report',
          hint_id:
            'Predikat dimulai dari kata kerja utama "asked" sampai akhir kalimat.',
          hint_en:
            'The predicate starts at the main verb "asked" and runs through its complements.',
          explanation_id:
            'Seluruh bagian dari "asked" hingga "report" menyusun predikat utama.',
          explanation_en:
            'Everything from "asked" to "report" forms the main predicate.',
        },
        {
          id: 'mg-obj',
          role_kind: 'object',
          role_label: 'Object (of asked)',
          prompt_id: 'Tandai siapa yang langsung diminta oleh "asked".',
          prompt_en: 'Mark the person directly addressed by "asked".',
          expected_text: 'me',
          hint_id:
            'Dalam pola "ask + someone + to do something", siapa "someone"-nya?',
          hint_en: 'In "ask + someone + to do something", who is "someone"?',
          explanation_id:
            '"me" adalah objek langsung kata kerja "asked", sedangkan "to revise..." adalah pelengkapnya.',
          explanation_en:
            '"me" is the direct object of "asked", followed by the infinitive complement.',
        },
      ],
      tree_blanks: [
        {
          id: 'mg-b1',
          node_path: 'root.0',
          blank_kind: 'text',
          prompt_id: 'Frasa mana yang mengisi NP · Subject?',
          prompt_en: 'Which span fills NP · Subject?',
          options: [
            'My manager',
            'me',
            'the quarterly report',
            'asked me',
          ],
          expected: 'My manager',
          hint_id: 'Cari frasa pelaku di awal kalimat sebelum "asked".',
          hint_en: 'Find the actor phrase before "asked".',
          explanation_id: '"My manager" adalah subjek pelaku tindakan "asked".',
          explanation_en: '"My manager" is the subject performing "asked".',
        },
        {
          id: 'mg-b2',
          node_path: 'root.1.1',
          blank_kind: 'label_and_function',
          prompt_id: 'Apa peran kata ganti "me" setelah "asked"?',
          prompt_en: 'What role does "me" play after "asked"?',
          options: [
            'NP · Object',
            'NP · Subject',
            'Adv · Modifier',
            'InfCl · Complement',
          ],
          expected: 'NP · Object',
          hint_id:
            'Kata "me" adalah bentuk objek dari "I" yang menerima permintaan.',
          hint_en: '"me" is the object pronoun receiving the verb "asked".',
          explanation_id: '"me" berfungsi sebagai Object langsung dari "asked".',
          explanation_en: '"me" is the direct Object of "asked".',
        },
        {
          id: 'mg-b3',
          node_path: 'root.1.2',
          blank_kind: 'label_and_function',
          prompt_id: 'Apa fungsi "to revise the quarterly report"?',
          prompt_en: 'What function does "to revise the quarterly report" serve?',
          options: [
            'InfCl · Complement (Infinitive clause)',
            'NP · Subject',
            'RelCl · Modifier',
            'V · Main verb',
          ],
          expected: 'InfCl · Complement (Infinitive clause)',
          hint_id:
            'Bagian ini diawali "to + kata kerja dasar" untuk melengkapi permintaan "asked me".',
          hint_en:
            'It begins with "to + base verb" to complete what the manager asked.',
          explanation_id:
            'Klausa infinitive (InfCl) melengkapi pola "ask + object + to-infinitive".',
          explanation_en:
            'This infinitive clause completes the "ask + object + to-infinitive" verb pattern.',
        },
      ],
    },
    {
      id: 'ex-article',
      sentence: 'The article that she recommended explains why habits stick.',
      cefr_estimate: 'B2',
      focus_topic_id: 'Klausa relatif + klausa nomina sebagai objek',
      focus_topic_en: 'Relative clause subject + noun clause object',
      tree_root: buildArticleTree(lang),
      span_tasks: [
        {
          id: 'ar-subj',
          role_kind: 'subject',
          role_label: 'Subject',
          prompt_id: 'Tandai frasa subjek lengkap yang menjadi pelaku "explains".',
          prompt_en: 'Mark the complete subject phrase for "explains".',
          expected_text: 'The article that she recommended',
          hint_id:
            'Kata kerja utama adalah "explains". Seluruh bagian sebelum "explains" membentuk satu subjek utuh.',
          hint_en:
            'The main verb is "explains". Everything before it works together as one subject.',
          explanation_id:
            '"The article that she recommended" adalah subjek lengkap dengan inti tunggal "article".',
          explanation_en:
            '"The article that she recommended" is the full subject centered on singular "article".',
        },
        {
          id: 'ar-mod',
          role_kind: 'modifier',
          role_label: 'Modifier (Relative clause)',
          prompt_id: 'Tandai klausa relatif yang memperjelas "The article".',
          prompt_en: 'Mark the relative clause identifying "The article".',
          expected_text: 'that she recommended',
          hint_id:
            'Dimulai dengan kata penghubung "that" yang merujuk ke artikel tersebut.',
          hint_en: 'Starts with "that" referring back to "The article".',
          explanation_id:
            '"that she recommended" mempersempit artikel mana yang sedang dibahas.',
          explanation_en:
            '"that she recommended" defines which specific article is meant.',
        },
        {
          id: 'ar-obj',
          role_kind: 'object',
          role_label: 'Object (Noun clause)',
          prompt_id: 'Tandai klausa yang menjawab "explains what?".',
          prompt_en: 'Mark the clause answering "explains what?".',
          expected_text: 'why habits stick',
          hint_id:
            'Cari klausa setelah kata kerja "explains" — satu klausa utuh bisa berperan sebagai objek!',
          hint_en:
            'Look right after "explains" — a whole clause can act as a direct object.',
          explanation_id:
            '"why habits stick" adalah klausa nomina (noun clause) yang menjadi objek langsung "explains".',
          explanation_en:
            '"why habits stick" is a noun clause functioning as the direct object of "explains".',
        },
      ],
      tree_blanks: [
        {
          id: 'ar-b1',
          node_path: 'root.0.1',
          blank_kind: 'text',
          prompt_id: 'Span mana yang mengisi RelCl · Modifier (Relative clause)?',
          prompt_en: 'Which span fills RelCl · Modifier (Relative clause)?',
          options: [
            'that she recommended',
            'The article',
            'why habits stick',
            'explains why habits stick',
          ],
          expected: 'that she recommended',
          hint_id: 'Cari klausa yang langsung mengikuti "The article".',
          hint_en: 'Look for the clause directly following "The article".',
          explanation_id:
            '"that she recommended" memodifikasi "The article" di dalam subjek.',
          explanation_en:
            '"that she recommended" modifies "The article" inside the subject.',
        },
        {
          id: 'ar-b2',
          node_path: 'root.1.0',
          blank_kind: 'text',
          prompt_id: 'Kata mana yang menjadi V · Main verb (Present simple)?',
          prompt_en: 'Which word is V · Main verb (Present simple)?',
          options: ['explains', 'recommended', 'stick', 'that'],
          expected: 'explains',
          hint_id:
            '"recommended" ada di dalam klausa relatif, "stick" ada di dalam objek; mana kata kerja utama kalimat?',
          hint_en:
            '"recommended" sits inside the relative clause and "stick" inside the object; which verb governs the whole sentence?',
          explanation_id:
            '"explains" adalah kata kerja utama yang berpasangan dengan subjek tunggal "The article".',
          explanation_en:
            '"explains" is the main clause verb agreeing with singular "The article".',
        },
        {
          id: 'ar-b3',
          node_path: 'root.1.1',
          blank_kind: 'label_and_function',
          prompt_id: 'Apa peran klausa "why habits stick"?',
          prompt_en: 'What role does "why habits stick" play?',
          options: [
            'NounCl · Object (Noun clause)',
            'RelCl · Modifier',
            'NP · Subject',
            'VP · Predicate',
          ],
          expected: 'NounCl · Object (Noun clause)',
          hint_id:
            'Klausa ini menjawab pertanyaan "explains what?", jadi ia mengisi posisi objek.',
          hint_en:
            'It answers "explains what?", filling the object slot of the verb.',
          explanation_id:
            'Klausa nomina (NounCl) ini berfungsi sebagai Object langsung dari "explains".',
          explanation_en:
            'This noun clause serves as the direct Object of "explains".',
        },
      ],
    },
  ]
}
