import { useMemo, useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowRight, Search } from 'lucide-react'
import { usePreferences } from '#/lib/preferences'
import { Input } from '#/components/ui/input'
import {
  PageFrame,
  PageHeader,
  RoleLabel,
} from '#/components/shared/StateViews'
import type { GrammarRoleKind } from '#/components/shared/StateViews'
import { cn } from '#/lib/utils'
import { buildPageHead } from '#/lib/seo'

export const Route = createFileRoute('/guide')({
  head: () =>
    buildPageHead({
      title: 'Study Guide & Grammar Tree Glossary (NP, VP, Det, RelCl)',
      description:
        'Understand the Noema English learning loop and look up Grammar Tree constituent and dependency labels like NP, VP, Det, RelCl, RelPron, and nsubj.',
      path: '/guide',
    }),
  component: GuidePage,
})

type GlossaryCategory = 'all' | 'clause' | 'phrase' | 'word' | 'dependency'

interface GlossaryEntry {
  code: string
  fullName: string
  category: Exclude<GlossaryCategory, 'all'>
  role: GrammarRoleKind
  summary_id: string
  summary_en: string
  example: string
  highlight: string
  note_id?: string
  note_en?: string
}

const LEARNING_LOOP_STEPS = [
  {
    step: '01',
    to: '/mining' as const,
    title_id: 'Kumpulkan kalimat asli (Sentence Mining)',
    title_en: 'Collect authentic sentences (Sentence Mining)',
    body_id:
      'Mulai dari bacaan nyata: artikel, buku, atau catatan kerja. Klik satu kalimat yang menarik, pilih kosakata, frasa, atau pola tata bahasa yang ingin dikuasai, lalu sunting maknanya dengan bahasamu sendiri sebelum disimpan.',
    body_en:
      'Start from real reading: an article, book, or work note. Click a useful sentence, pull out words, phrases, or grammar patterns, and edit the meaning in your own words before saving.',
    cta_id: 'Buka Sentence Mining',
    cta_en: 'Open Sentence Mining',
  },
  {
    step: '02',
    to: '/grammar-tree' as const,
    title_id: 'Bedah struktur kalimat (Grammar Tree)',
    title_en: 'Unpack sentence structure (Grammar Tree)',
    body_id:
      'Pahami bagaimana kata membentuk frasa dan klausa di mode Explore, lalu uji pemahamanmu di mode Latihan bedah (tandai peran langsung di kalimat atau lengkapi cabang pohon kosong) dengan bantuan petunjuk tutor.',
    body_en:
      'See how words group into phrases and clauses in Explore mode, then test yourself in Practice mode (mark spans or complete missing branches) using tutor hints before checking the answer.',
    cta_id: 'Buka Grammar Tree',
    cta_en: 'Open Grammar Tree',
  },
  {
    step: '03',
    to: '/journal' as const,
    title_id: 'Latih menulis aktif (Journal)',
    title_en: 'Practice active writing (Journal)',
    body_id:
      'Tulis satu kalimat atau paragraf pendek menggunakan pola yang baru kamu pelajari. Gunakan tombol "Give me a hint" dulu sebelum membuka koreksi agar kamu terbiasa membedakan kesalahan tata bahasa, frasa kurang alami, dan pilihan kata yang kurang pas konteks.',
    body_en:
      'Write a short sentence or paragraph using patterns you are learning. Ask for a hint before revealing edits so you learn to distinguish grammar errors, unnatural phrasing, and contextual wording.',
    cta_id: 'Buka Journal',
    cta_en: 'Open Journal',
  },
  {
    step: '04',
    to: '/review' as const,
    title_id: 'Ulas sebelum lupa (Review + FSRS)',
    title_en: 'Recall before forgetting (Review + FSRS)',
    body_id:
      'Item yang kamu simpan otomatis masuk antrean ulasan singkat (cloze, tebak makna, lengkapi frasa, dan buat kalimat). Nilai seberapa mudah kamu mengingatnya — penjadwal FSRS mengatur kapan item perlu muncul lagi.',
    body_en:
      'Saved items enter focused active-recall reviews (cloze, meaning recall, phrase completion, and pattern production). Grade your recall honestly and let FSRS schedule the next due date.',
    cta_id: 'Mulai Review',
    cta_en: 'Start Review',
  },
  {
    step: '05',
    to: '/progress' as const,
    title_id: 'Kenali pola kesalahan berulang (Progress)',
    title_en: 'Spot recurring error patterns (Progress)',
    body_id:
      'Setiap koreksi di Journal dicatat ke halaman Progress — bukan sebagai skor buatan, melainkan daftar pola nyata (seperti artikel a/the atau past tense) beserta contoh tulisanmu sendiri untuk fokus latihan berikutnya.',
    body_en:
      'Journal notes accumulate in Progress — not as invented scores, but as real recurring categories (such as articles or past tense consistency) with examples from your own writing to guide what you practice next.',
    cta_id: 'Lihat Progress',
    cta_en: 'View Progress',
  },
]

const GLOSSARY: GlossaryEntry[] = [
  // Clauses & Sentence
  {
    code: 'S',
    fullName: 'Sentence / Main clause',
    category: 'clause',
    role: 'neutral',
    summary_id:
      'Kalimat utuh atau klausa utama yang berdiri sendiri, minimal memiliki satu Subject dan satu Predicate.',
    summary_en:
      'A complete sentence or independent clause containing at least one Subject and one Predicate.',
    example: 'The student who studied hard passed the exam.',
    highlight: 'The student who studied hard passed the exam.',
  },
  {
    code: 'RelCl',
    fullName: 'Relative Clause',
    category: 'clause',
    role: 'modifier',
    summary_id:
      'Klausa anak yang menerangkan sebuah nomina — mirip klausa "yang …" dalam Bahasa Indonesia. Biasanya diawali who, which, atau that.',
    summary_en:
      'A subordinate clause that modifies a noun, usually introduced by who, which, or that.',
    example: 'The student who studied hard passed the exam.',
    highlight: 'who studied hard',
    note_id:
      'Klausa ini duduk DI DALAM frasa nomina (NP) subjek, bukan terpisah dari subjek.',
    note_en:
      'Defining relative clauses sit inside the noun phrase without commas.',
  },
  {
    code: 'AdvCl',
    fullName: 'Adverbial Clause',
    category: 'clause',
    role: 'modifier',
    summary_id:
      'Klausa anak yang memberi keterangan waktu, sebab, syarat, atau pertentangan (although, because, when, if) bagi klausa utama.',
    summary_en:
      'A subordinate clause expressing time, reason, condition, or contrast for the main clause.',
    example: 'Although the train was delayed, we arrived in time.',
    highlight: 'Although the train was delayed',
    note_id:
      'Jika sudah memakai "Although" di awal, jangan tambahkan "but" di klausa kedua.',
    note_en:
      'Once you start with "Although", do not add "but" in the second clause.',
  },
  {
    code: 'NounCl',
    fullName: 'Noun Clause',
    category: 'clause',
    role: 'object',
    summary_id:
      'Satu klausa utuh yang berperan layaknya satu kata benda — sering menjadi objek kata kerja seperti explain, know, atau think.',
    summary_en:
      'A subordinate clause that functions as a noun, often acting as the object of verbs like explain, know, or think.',
    example: 'The article explains why habits stick.',
    highlight: 'why habits stick',
    note_id:
      'Urutannya mengikuti kalimat berita (why habits stick), bukan kalimat tanya (why do habits stick).',
    note_en:
      'Uses statement word order ("why habits stick"), not question inversion.',
  },
  {
    code: 'InfCl',
    fullName: 'Infinitive Clause',
    category: 'clause',
    role: 'object',
    summary_id:
      'Klausa yang diawali "to + kata kerja dasar (V1)" untuk melengkapi tindakan atau tujuan setelah kata kerja tertentu.',
    summary_en:
      'A clause headed by "to + base verb" acting as a complement or purpose phrase.',
    example: 'My manager asked me to revise the quarterly report.',
    highlight: 'to revise the quarterly report',
  },

  // Phrases
  {
    code: 'NP',
    fullName: 'Noun Phrase',
    category: 'phrase',
    role: 'subject',
    summary_id:
      'Frasa yang intinya kata benda (Noun), bisa ditemani artikel (the/a/my), kata sifat, atau klausa relatif. Biasanya mengisi peran Subject atau Object.',
    summary_en:
      'A phrase centered on a head noun, optionally expanded with determiners, adjectives, or relative clauses. Commonly fills Subject or Object slots.',
    example: 'The student who studied hard passed the exam.',
    highlight: 'The student who studied hard',
  },
  {
    code: 'VP',
    fullName: 'Verb Phrase',
    category: 'phrase',
    role: 'predicate',
    summary_id:
      'Frasa yang berpusat pada kata kerja (Verb) beserta objek, pelengkap, atau keterangan yang menyertainya. VP utama menjadi Predicate kalimat.',
    summary_en:
      'A phrase built around a verb together with its objects, complements, or modifiers. The main VP forms the Predicate.',
    example: 'The student who studied hard passed the exam.',
    highlight: 'passed the exam',
  },
  {
    code: 'PP',
    fullName: 'Prepositional Phrase',
    category: 'phrase',
    role: 'modifier',
    summary_id:
      'Frasa yang diawali kata depan (preposition seperti in, on, at, for, with) diikuti frasa nomina. Umumnya menjadi keterangan waktu, tempat, atau cara.',
    summary_en:
      'A phrase beginning with a preposition (in, on, at, for, with) followed by a noun phrase, usually acting as a modifier.',
    example: 'Although the train was delayed, we arrived in time.',
    highlight: 'in time',
  },

  // Word classes
  {
    code: 'Det',
    fullName: 'Determiner',
    category: 'word',
    role: 'modifier',
    summary_id:
      'Kata penentu di depan nomina: artikel (a, an, the), kepemilikan (my, her), atau penunjuk (this, those). Menjelaskan seberapa spesifik benda tersebut.',
    summary_en:
      'A word placed before a noun to mark specificity, quantity, or possession (the, a, an, my, this).',
    example: 'The student passed the exam.',
    highlight: 'The',
    note_id:
      'Bahasa Indonesia tidak mewajibkan artikel, sedangkan nomina tunggal dapat dihitung di Bahasa Inggris hampir selalu butuh Det.',
    note_en:
      'Singular countable nouns in English normally require a determiner.',
  },
  {
    code: 'N',
    fullName: 'Noun',
    category: 'word',
    role: 'subject',
    summary_id:
      'Kata benda (orang, tempat, hal, gagasan) yang menjadi inti dari sebuah Noun Phrase (NP).',
    summary_en:
      'A naming word (person, thing, concept) that serves as the head of a Noun Phrase.',
    example: 'The student passed the exam.',
    highlight: 'student',
  },
  {
    code: 'V',
    fullName: 'Verb',
    category: 'word',
    role: 'predicate',
    summary_id:
      'Kata kerja yang menyatakan tindakan atau keadaan. Di Bahasa Inggris, bentuknya berubah sesuai waktu (tense) dan subjek tunggal/jamak.',
    summary_en:
      'A word expressing an action or state. Finite verbs carry tense and agree with the subject.',
    example: 'The student who studied hard passed the exam.',
    highlight: 'passed',
  },
  {
    code: 'InfV',
    fullName: 'Infinitive Verb',
    category: 'word',
    role: 'predicate',
    summary_id:
      'Gabungan "to + kata kerja dasar (V1)" yang tidak berubah mengikuti tense maupun subjek.',
    summary_en:
      '"to + base verb" form that does not inflect for tense or subject agreement.',
    example: 'My manager asked me to revise the quarterly report.',
    highlight: 'to revise',
  },
  {
    code: 'Adv',
    fullName: 'Adverb',
    category: 'word',
    role: 'modifier',
    summary_id:
      'Kata keterangan yang menjelaskan bagaimana, kapan, atau seberapa kuat suatu kata kerja atau kata sifat terjadi.',
    summary_en:
      'A word modifying a verb, adjective, or clause to show manner, degree, or time.',
    example: 'The student who studied hard passed the exam.',
    highlight: 'hard',
    note_id:
      'Perhatikan: "hard" = dengan sungguh-sungguh, sedangkan "hardly" = hampir tidak.',
    note_en:
      'Watch flat adverbs: "hard" means with effort, whereas "hardly" means barely.',
  },
  {
    code: 'RelPron',
    fullName: 'Relative Pronoun',
    category: 'word',
    role: 'subject',
    summary_id:
      'Kata ganti penghubung (who, whom, whose, which, that) yang membuka klausa relatif sekaligus merujuk kembali ke nomina sebelumnya.',
    summary_en:
      'A pronoun (who, which, that) that introduces a relative clause and links back to the preceding noun.',
    example: 'The student who studied hard passed the exam.',
    highlight: 'who',
  },
  {
    code: 'SubConj',
    fullName: 'Subordinating Conjunction',
    category: 'word',
    role: 'modifier',
    summary_id:
      'Kata penghubung (although, because, while, if, since) yang mengikat klausa anak ke klausa utama.',
    summary_en:
      'A conjunction (although, because, while, if) linking a dependent clause to the main clause.',
    example: 'Although the train was delayed, we arrived in time.',
    highlight: 'Although',
  },

  // Dependency labels
  {
    code: 'root',
    fullName: 'Dependency Root',
    category: 'dependency',
    role: 'predicate',
    summary_id:
      'Pada tampilan Dependency, root adalah kata kerja utama yang menjadi pusat kalimat dan mengikat subjek serta objek.',
    summary_en:
      'In Dependency view, the main finite verb at the top of the tree that governs subject and object links.',
    example: 'The student who studied hard passed the exam.',
    highlight: 'passed',
  },
  {
    code: 'nsubj',
    fullName: 'Nominal Subject (Dependency)',
    category: 'dependency',
    role: 'subject',
    summary_id:
      'Hubungan dependensi antara nomina inti subjek dan kata kerja yang ia lakukan.',
    summary_en:
      'Dependency link connecting the head noun of the subject directly to its verb.',
    example: 'The student who studied hard passed the exam.',
    highlight: 'student',
  },
  {
    code: 'obj',
    fullName: 'Direct Object (Dependency)',
    category: 'dependency',
    role: 'object',
    summary_id:
      'Hubungan dependensi dari kata kerja menuju nomina inti yang menjadi objek langsungnya.',
    summary_en:
      'Dependency link from a transitive verb to the head noun of its direct object.',
    example: 'The student who studied hard passed the exam.',
    highlight: 'exam',
  },
  {
    code: 'det',
    fullName: 'Determiner Link (Dependency)',
    category: 'dependency',
    role: 'modifier',
    summary_id:
      'Menghubungkan determiner (the, a, my) ke nomina inti yang ia tentukan.',
    summary_en:
      'Connects a determiner (the, a, my) directly to the noun it specifies.',
    example: 'The student passed the exam.',
    highlight: 'the',
  },
  {
    code: 'acl:relcl',
    fullName: 'Relative Clause Modifier (Dependency)',
    category: 'dependency',
    role: 'modifier',
    summary_id:
      'Menghubungkan kata kerja inti klausa relatif ("studied") langsung ke nomina yang ia terangkan ("student").',
    summary_en:
      'Links the head verb of a relative clause ("studied") directly to the noun it modifies ("student").',
    example: 'The student who studied hard passed the exam.',
    highlight: 'studied',
  },
  {
    code: 'advmod',
    fullName: 'Adverbial Modifier (Dependency)',
    category: 'dependency',
    role: 'modifier',
    summary_id:
      'Menghubungkan kata keterangan ("hard") ke kata kerja yang ia jelaskan ("studied").',
    summary_en:
      'Connects an adverb ("hard") directly to the verb it modifies ("studied").',
    example: 'The student who studied hard passed the exam.',
    highlight: 'hard',
  },
]

const CATEGORY_TABS: Array<{
  id: GlossaryCategory
  label_id: string
  label_en: string
}> = [
  { id: 'all', label_id: 'Semua', label_en: 'All' },
  { id: 'clause', label_id: 'Klausa & kalimat', label_en: 'Clauses' },
  { id: 'phrase', label_id: 'Frasa', label_en: 'Phrases' },
  { id: 'word', label_id: 'Jenis kata', label_en: 'Word classes' },
  { id: 'dependency', label_id: 'Dependensi', label_en: 'Dependency' },
]

function GuidePage() {
  const { language } = usePreferences()
  const [category, setCategory] = useState<GlossaryCategory>('all')
  const [search, setSearch] = useState('')

  const filteredGlossary = useMemo(() => {
    const q = search.trim().toLowerCase()
    return GLOSSARY.filter((entry) => {
      if (category !== 'all' && entry.category !== category) return false
      if (!q) return true
      return (
        entry.code.toLowerCase().includes(q) ||
        entry.fullName.toLowerCase().includes(q) ||
        entry.summary_id.toLowerCase().includes(q) ||
        entry.summary_en.toLowerCase().includes(q) ||
        entry.example.toLowerCase().includes(q)
      )
    })
  }, [category, search])

  return (
    <PageFrame>
      <PageHeader
        title={language === 'id' ? 'Panduan belajar' : 'Study guide'}
        description={
          language === 'id'
            ? 'Alur belajar yang saling terhubung di Noema dan kamus singkat label Grammar Tree (NP, VP, Det, RelCl, dll.).'
            : 'How the learning loop fits together in Noema, plus a plain-language glossary of Grammar Tree labels.'
        }
      />

      <div className="space-y-14">
        {/* Section 1: Learning Loop */}
        <section aria-label="Learning loop" className="space-y-6">
          <div className="space-y-1.5 border-b border-border pb-4">
            <h2 className="font-reading text-3xl font-medium text-foreground">
              {language === 'id'
                ? 'Siklus belajar (Learning loop)'
                : 'The learning loop'}
            </h2>
            <p className="max-w-2xl text-base text-muted-foreground">
              {language === 'id'
                ? 'Setiap halaman dirancang untuk satu tujuan: mengubah kalimat yang kamu baca menjadi pemahaman struktur yang benar-benar bisa kamu pakai saat menulis.'
                : 'Each page feeds the next: turning real sentences from your reading into structural understanding you can use actively in writing.'}
            </p>
          </div>

          <ol className="divide-y divide-border rounded-lg border border-border bg-surface">
            {LEARNING_LOOP_STEPS.map((item) => (
              <li
                key={item.step}
                className="flex flex-col gap-3 px-6 py-5 sm:flex-row sm:items-start sm:gap-6"
              >
                <span className="font-reading shrink-0 text-2xl font-medium text-primary">
                  {item.step}
                </span>
                <div className="min-w-0 flex-1 space-y-2">
                  <h3 className="font-reading text-2xl font-medium text-foreground">
                    {language === 'id' ? item.title_id : item.title_en}
                  </h3>
                  <p className="text-base leading-relaxed text-muted-foreground">
                    {language === 'id' ? item.body_id : item.body_en}
                  </p>
                  <div className="pt-1">
                    <Link
                      to={item.to}
                      className="inline-flex items-center gap-1.5 text-sm font-medium text-primary no-underline hover:underline"
                    >
                      {language === 'id' ? item.cta_id : item.cta_en}
                      <ArrowRight className="size-3.5" aria-hidden="true" />
                    </Link>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </section>

        {/* Section 2: 4 Core Grammar Roles */}
        <section aria-label="Core grammatical roles" className="space-y-6">
          <div className="space-y-1.5 border-b border-border pb-4">
            <h2 className="font-reading text-3xl font-medium text-foreground">
              {language === 'id'
                ? 'Empat peran utama dalam kalimat'
                : 'Four core grammatical roles'}
            </h2>
            <p className="max-w-2xl text-base text-muted-foreground">
              {language === 'id'
                ? 'Warna di seluruh aplikasi selalu dipasangkan dengan teks label untuk menandai empat peran ini:'
                : 'Colors across the app are always paired with text labels to distinguish these four roles:'}
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            {[
              {
                role: 'subject' as const,
                label: 'Subject',
                desc_id:
                  'Siapa atau apa yang dibicarakan / melakukan tindakan utama. Bisa berupa satu kata ("we") atau frasa panjang ("The student who studied hard").',
                desc_en:
                  'Who or what performs the main action or is described. Can be a single word ("we") or a full phrase ("The student who studied hard").',
              },
              {
                role: 'predicate' as const,
                label: 'Predicate',
                desc_id:
                  'Inti tindakan atau keadaan yang menjelaskan subjek — selalu dimulai dari kata kerja utama beserta objek/pelengkapnya ("passed the exam").',
                desc_en:
                  'What the subject does or experiences — headed by the main verb together with its objects or complements ("passed the exam").',
              },
              {
                role: 'object' as const,
                label: 'Object / Complement',
                desc_id:
                  'Pihak atau hal yang langsung menerima tindakan kata kerja ("the exam", "me") atau melengkapi maknanya ("why habits stick").',
                desc_en:
                  'The person, thing, or clause receiving or completing the verb’s action ("the exam", "me", "why habits stick").',
              },
              {
                role: 'modifier' as const,
                label: 'Modifier',
                desc_id:
                  'Bagian yang memperjelas atau mempersempit makna kata/klausa lain — misalnya artikel ("The"), adverbia ("hard"), frasa waktu ("in time"), atau klausa relatif ("who studied hard").',
                desc_en:
                  'Words, phrases, or clauses that narrow down or describe another unit — such as determiners ("The"), adverbs ("hard"), or relative clauses ("who studied hard").',
              },
            ].map((item) => (
              <div
                key={item.role}
                className="space-y-2.5 rounded-lg border border-border bg-surface p-5"
              >
                <RoleLabel label={item.label} role={item.role} />
                <p className="text-base leading-relaxed text-muted-foreground">
                  {language === 'id' ? item.desc_id : item.desc_en}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Section 3: Grammar Tree Glossary */}
        <section aria-label="Grammar Tree label glossary" className="space-y-6">
          <div className="space-y-1.5 border-b border-border pb-4">
            <h2 className="font-reading text-3xl font-medium text-foreground">
              {language === 'id'
                ? 'Kamus label Grammar Tree'
                : 'Grammar Tree label glossary'}
            </h2>
            <p className="max-w-2xl text-base text-muted-foreground">
              {language === 'id'
                ? 'Arti singkatan seperti NP, VP, Det, N, RelCl, RelPron, dan label dependensi (nsubj, obj, acl:relcl) yang muncul saat membedah kalimat.'
                : 'Plain-language guide to constituent tags (NP, VP, Det, N, RelCl, RelPron) and dependency relations (nsubj, obj, acl:relcl).'}
            </p>
          </div>

          {/* Search & Category Filter */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {CATEGORY_TABS.map((tab) => {
                const active = category === tab.id
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setCategory(tab.id)}
                    className={cn(
                      'rounded-md border px-3 py-1.5 text-sm font-medium transition-colors duration-200',
                      active
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border bg-surface text-muted-foreground hover:bg-accent hover:text-foreground',
                    )}
                  >
                    {language === 'id' ? tab.label_id : tab.label_en}
                  </button>
                )
              })}
            </div>

            <div className="relative w-full sm:w-64">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={
                  language === 'id'
                    ? 'Cari label (mis. RelCl, Det)…'
                    : 'Search label (e.g. RelCl, Det)…'
                }
                aria-label="Search grammar labels"
                className="bg-surface pl-9"
              />
            </div>
          </div>

          {/* Glossary List */}
          {filteredGlossary.length === 0 ? (
            <div className="rounded-lg border border-border bg-surface px-6 py-8 text-center text-muted-foreground">
              {language === 'id'
                ? 'Tidak ada label yang cocok dengan pencarianmu.'
                : 'No grammar labels match your search.'}
            </div>
          ) : (
            <ul className="divide-y divide-border rounded-lg border border-border bg-surface">
              {filteredGlossary.map((entry) => (
                <li key={entry.code} className="space-y-2.5 px-6 py-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <RoleLabel label={entry.code} role={entry.role} />
                      <h3 className="font-reading text-xl font-medium text-foreground">
                        {entry.fullName}
                      </h3>
                    </div>
                  </div>

                  <p className="text-base leading-relaxed text-muted-foreground">
                    {language === 'id' ? entry.summary_id : entry.summary_en}
                  </p>

                  <p className="font-reading text-lg text-foreground">
                    <HighlightedExample
                      sentence={entry.example}
                      highlight={entry.highlight}
                    />
                  </p>

                  {entry.note_id || entry.note_en ? (
                    <p className="border-l-2 border-primary/40 pl-3 text-sm text-muted-foreground">
                      {language === 'id' ? entry.note_id : entry.note_en}
                    </p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </PageFrame>
  )
}

function HighlightedExample({
  sentence,
  highlight,
}: {
  sentence: string
  highlight: string
}) {
  const idx = sentence.indexOf(highlight)
  if (idx === -1) return <span>“{sentence}”</span>
  return (
    <span>
      “{sentence.slice(0, idx)}
      <span className="rounded bg-accent px-1 font-medium text-primary">
        {sentence.slice(idx, idx + highlight.length)}
      </span>
      {sentence.slice(idx + highlight.length)}”
    </span>
  )
}
