import { useState } from 'react'
import { createFileRoute, Link } from '@tanstack/react-router'
import { useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import {
  ArrowRight,
  GitFork,
  KeyRound,
  Languages,
  Layers,
  LogIn,
  Moon,
  PenLine,
  Pickaxe,
  ShieldCheck,
  Sun,
} from 'lucide-react'
import { fetchAuthUser, queryKeys } from '#/lib/api'
import { usePreferences } from '#/lib/preferences'
import { buildPageHead } from '#/lib/seo'
import { Button } from '#/components/ui/button'
import { NoemaLogo } from '#/components/shared/NoemaLogo'
import {
  DESK_EASE,
  RoleLabel,
  getRoleColors,
} from '#/components/shared/StateViews'
import type { GrammarRoleKind } from '#/components/shared/StateViews'
import { cn } from '#/lib/utils'

export const Route = createFileRoute('/')({
  head: () =>
    buildPageHead({
      title: 'Noema — Quiet AI English Tutor & Grammar Tree Study Desk',
      description:
        'An open-source AI English tutor for intermediate learners. Unpack sentence structure with interactive Grammar Trees, practice writing with hints, mine sentences, and review with FSRS.',
      path: '/',
    }),
  component: LandingPage,
})

const HERO_SENTENCE = 'The student who studied hard passed the exam.'

const DEMO_SPANS: Array<{
  id: string
  role: GrammarRoleKind
  label: string
  spanText: string
  explanation_id: string
  explanation_en: string
}> = [
  {
    id: 'subject',
    role: 'subject',
    label: 'NP · Subject',
    spanText: 'The student who studied hard',
    explanation_id:
      'Seluruh frasa nomina — termasuk klausa relatifnya — bekerja bersama sebagai satu subjek utama.',
    explanation_en:
      'The entire noun phrase—including its relative clause—works together as one main subject.',
  },
  {
    id: 'relcl',
    role: 'modifier',
    label: 'RelCl · Modifier',
    spanText: 'who studied hard',
    explanation_id:
      'Klausa relatif penjelas ("yang belajar keras") yang mempersempit siswa mana yang dimaksud, tanpa koma.',
    explanation_en:
      'A defining relative clause narrowing down which student we mean—written directly after "student" with no commas.',
  },
  {
    id: 'predicate',
    role: 'predicate',
    label: 'VP · Predicate',
    spanText: 'passed the exam',
    explanation_id:
      'Predikat utama kalimat yang menggabungkan kata kerja past simple "passed" dengan objek langsungnya.',
    explanation_en:
      'The main predicate pairing the past-simple transitive verb "passed" with its direct object.',
  },
  {
    id: 'object',
    role: 'object',
    label: 'NP · Object',
    spanText: 'the exam',
    explanation_id:
      'Objek langsung dari "passed" (tanpa preposisi "in") dengan artikel definit "the" untuk nomina tunggal.',
    explanation_en:
      'Direct object of "passed" (no preposition needed), with the definite article "the" before singular countable "exam".',
  },
]

const PILLARS = [
  {
    icon: GitFork,
    to: '/grammar-tree' as const,
    title_id: 'Grammar Tree — Explore & Latihan bedah',
    title_en: 'Grammar Tree — Explore & Dissection Practice',
    body_id:
      'Lihat bagaimana kata menyusun frasa dan klausa, lalu uji dirimu sendiri dengan menandai peran langsung di kalimat atau melengkapi cabang pohon kosong.',
    body_en:
      'Inspect phrase and dependency trees interactively, then practice dissecting sentences yourself by marking spans or completing missing branches.',
  },
  {
    icon: PenLine,
    to: '/journal' as const,
    title_id: 'Journal — Petunjuk dulu, koreksi kemudian',
    title_en: 'Journal — Hints before corrections',
    body_id:
      'Minta petunjuk tutor sebelum membuka perbaikan agar kamu belajar mengenali kesalahan tata bahasa, frasa kurang alami, dan konteks sendiri.',
    body_en:
      'Ask for a guiding hint before revealing side-by-side edits so you learn to distinguish grammar errors, unnatural phrasing, and contextual wording.',
  },
  {
    icon: Pickaxe,
    to: '/mining' as const,
    title_id: 'Sentence Mining — Belajar dari bacaan nyata',
    title_en: 'Sentence Mining — Learn from authentic reading',
    body_id:
      'Tempel paragraf dari artikel atau buku, klik satu kalimat, sunting saran kosakata/pola dengan bahasamu sendiri, dan simpan ke koleksimu.',
    body_en:
      'Paste excerpts from articles or books, click any sentence, edit suggested vocabulary or patterns in your own words, and save them for review.',
  },
  {
    icon: Layers,
    to: '/review' as const,
    title_id: 'Review FSRS — Ulas tepat sebelum lupa',
    title_en: 'FSRS Review — Recall right before forgetting',
    body_id:
      'Mode fokus satu kartu sekaligus (cloze, tebak makna, lengkapi frasa, buat kalimat) dengan penjadwalan FSRS deterministik tanpa gamifikasi berisik.',
    body_en:
      'Quiet focus-mode sessions (cloze, meaning recall, phrase completion, pattern production) scheduled deterministically with FSRS—no streaks or points.',
  },
]

function LandingPage() {
  const { language, setLanguage, theme, toggleTheme } = usePreferences()
  const [selectedDemoId, setSelectedDemoId] = useState<string>('relcl')

  const authQuery = useQuery({
    queryKey: queryKeys.authUser,
    queryFn: fetchAuthUser,
    staleTime: 5 * 60 * 1000,
  })
  const authUser = authQuery.data?.user ?? null

  const activeDemo =
    DEMO_SPANS.find((s) => s.id === selectedDemoId) ?? DEMO_SPANS[0]
  const palette = getRoleColors(activeDemo.role)

  const spanStart = HERO_SENTENCE.indexOf(activeDemo.spanText)
  const before = spanStart >= 0 ? HERO_SENTENCE.slice(0, spanStart) : HERO_SENTENCE
  const target =
    spanStart >= 0
      ? HERO_SENTENCE.slice(spanStart, spanStart + activeDemo.spanText.length)
      : ''
  const after =
    spanStart >= 0
      ? HERO_SENTENCE.slice(spanStart + activeDemo.spanText.length)
      : ''

  return (
    <div className="min-h-dvh bg-background text-foreground">
      {/* Quiet Top Bar */}
      <header className="sticky top-0 z-20 border-b border-border bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-3 px-4 sm:px-8">
          <Link
            to="/"
            className="flex items-center gap-2.5 text-foreground no-underline"
          >
            <NoemaLogo className="size-8" />
            <span className="font-reading text-xl font-medium">Noema</span>
          </Link>

          <div className="flex items-center gap-2">
            <Link
              to="/guide"
              className="hidden px-2.5 py-1.5 text-sm text-muted-foreground no-underline transition-colors hover:text-foreground sm:inline"
            >
              {language === 'id' ? 'Panduan' : 'Guide'}
            </Link>

            {/* ID / EN toggle */}
            <div
              role="group"
              aria-label="Explanation language"
              className="inline-flex items-center rounded-md border border-border bg-surface p-0.5 text-xs"
            >
              <span
                className="hidden items-center px-1.5 text-muted-foreground sm:inline-flex"
                aria-hidden="true"
              >
                <Languages className="size-3.5" />
              </span>
              <button
                type="button"
                onClick={() => setLanguage('id')}
                aria-pressed={language === 'id'}
                className={cn(
                  'rounded px-2 py-1 font-medium transition-colors',
                  language === 'id'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => setLanguage('en')}
                aria-pressed={language === 'en'}
                className={cn(
                  'rounded px-2 py-1 font-medium transition-colors',
                  language === 'en'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                EN
              </button>
            </div>

            {/* Theme icon button */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === 'dark'
                  ? 'Switch to light theme'
                  : 'Switch to dark theme'
              }
              className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-surface text-foreground transition-colors hover:bg-accent"
            >
              {theme === 'dark' ? (
                <Sun className="size-4 text-primary" aria-hidden="true" />
              ) : (
                <Moon className="size-4 text-primary" aria-hidden="true" />
              )}
            </button>

            <Button asChild size="sm" variant="outline" className="hidden sm:inline-flex">
              <Link to={authUser ? '/dashboard' : '/login'}>
                {authUser ? (
                  language === 'id' ? (
                    'Buka Desk'
                  ) : (
                    'Open Desk'
                  )
                ) : (
                  <>
                    <LogIn className="size-3.5" />
                    {language === 'id' ? 'Masuk' : 'Sign in'}
                  </>
                )}
              </Link>
            </Button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-4 sm:px-8">
        {/* Hero */}
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: DESK_EASE }}
          className="border-b border-border py-14 sm:py-20"
        >
          <p className="text-sm font-medium text-primary">
            {language === 'id'
              ? 'Meja belajar Bahasa Inggris yang tenang · Open-source'
              : 'A quiet English study desk · Open-source'}
          </p>
          <h1
            className="font-reading mt-3 max-w-3xl font-medium tracking-tight text-foreground"
            style={{
              fontSize: 'clamp(2.4rem, 5vw, 3.85rem)',
              lineHeight: 1.12,
            }}
          >
            {language === 'id'
              ? 'Pahami Bahasa Inggris dari strukturnya, bukan sekadar hafalan.'
              : 'Understand English from the inside out, not by rote translation.'}
          </h1>
          <p className="mt-5 max-w-2xl text-lg leading-relaxed text-muted-foreground">
            {language === 'id'
              ? 'Noema adalah tutor AI untuk pembelajar menengah — memberi petunjuk agar kamu berpikir dulu, membedah kalimat menjadi pohon tata bahasa, dan mengulas kosakata nyata dengan FSRS.'
              : 'Noema is an AI tutor for intermediate learners—offering hints before answers, visualizing syntax trees, and scheduling real sentences with FSRS spaced repetition.'}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Button asChild size="lg" className="h-11 px-6">
              <Link to="/dashboard">
                {language === 'id' ? 'Mulai belajar' : 'Open Study Desk'}
                <ArrowRight className="size-4" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="outline" className="h-11 px-5">
              <Link to="/grammar-tree">
                <GitFork className="size-4" />
                {language === 'id' ? 'Coba Grammar Tree' : 'Try Grammar Tree'}
              </Link>
            </Button>
            {!authUser ? (
              <Link
                to="/login"
                className="px-2 text-sm font-medium text-muted-foreground no-underline hover:text-foreground"
              >
                {language === 'id'
                  ? 'Masuk untuk sinkronisasi akun'
                  : 'Sign in to sync across devices'}
              </Link>
            ) : null}
          </div>
        </motion.section>

        {/* Interactive Sentence Preview */}
        <section
          aria-label="Interactive Grammar Tree preview"
          className="border-b border-border py-12 sm:py-16"
        >
          <div className="mb-5 flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-sm text-muted-foreground">
              {language === 'id'
                ? 'Coba klik salah satu peran di bawah:'
                : 'Click a grammatical role below to see how Noema unpacks a sentence:'}
            </p>
            <Link
              to="/grammar-tree"
              className="inline-flex items-center gap-1 text-sm font-medium text-primary no-underline hover:underline"
            >
              {language === 'id'
                ? 'Buka pohon lengkap'
                : 'Open full interactive tree'}
              <ArrowRight className="size-3.5" />
            </Link>
          </div>

          <div className="rounded-lg border border-border bg-surface p-6 sm:p-9">
            <p className="focus-sentence text-foreground">
              <span>{before}</span>
              {target ? (
                <span className="relative inline-block px-1">
                  <motion.span
                    layoutId="landing-span-highlight"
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
              ) : null}
              <span>{after}</span>
            </p>

            <div className="mt-6 flex flex-wrap gap-2">
              {DEMO_SPANS.map((item) => {
                const active = item.id === activeDemo.id
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedDemoId(item.id)}
                    className={cn(
                      'rounded-md border px-2.5 py-1.5 transition-colors',
                      active
                        ? 'border-primary bg-accent/70'
                        : 'border-border bg-background hover:bg-accent/40',
                    )}
                  >
                    <RoleLabel label={item.label} role={item.role} />
                  </button>
                )
              })}
            </div>

            <div className="mt-5 border-t border-border pt-4">
              <AnimatePresence mode="wait">
                <motion.p
                  key={`${activeDemo.id}-${language}`}
                  initial={{ opacity: 0, y: 3 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -3 }}
                  transition={{ duration: 0.2, ease: DESK_EASE }}
                  className="text-base leading-relaxed text-muted-foreground"
                >
                  {language === 'id'
                    ? activeDemo.explanation_id
                    : activeDemo.explanation_en}
                </motion.p>
              </AnimatePresence>
            </div>
          </div>
        </section>

        {/* Core Learning Loop */}
        <section
          aria-label="How Noema works"
          className="border-b border-border py-12 sm:py-16"
        >
          <div className="mb-8 space-y-1.5">
            <h2 className="font-reading text-3xl font-medium text-foreground">
              {language === 'id'
                ? 'Empat alat yang saling terhubung'
                : 'Four tools built to reinforce each other'}
            </h2>
            <p className="max-w-2xl text-base text-muted-foreground">
              {language === 'id'
                ? 'Tanpa streak, poin, atau badge — hanya ruang baca yang tenang untuk benar-benar mengerti kenapa sebuah kalimat bekerja.'
                : 'No streaks, points, or noisy gamification—just a calm workspace designed for deep comprehension and lasting recall.'}
            </p>
          </div>

          <div className="divide-y divide-border border-t border-border">
            {PILLARS.map((pillar) => {
              const Icon = pillar.icon
              return (
                <div
                  key={pillar.to}
                  className="flex flex-col gap-3 py-6 sm:flex-row sm:items-start sm:justify-between sm:gap-8"
                >
                  <div className="flex items-start gap-3.5 sm:max-w-2xl">
                    <Icon
                      className="mt-1 size-5 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <div className="space-y-1.5">
                      <h3 className="font-reading text-2xl font-medium text-foreground">
                        {language === 'id' ? pillar.title_id : pillar.title_en}
                      </h3>
                      <p className="text-base leading-relaxed text-muted-foreground">
                        {language === 'id' ? pillar.body_id : pillar.body_en}
                      </p>
                    </div>
                  </div>
                  <Link
                    to={pillar.to}
                    className="inline-flex shrink-0 items-center gap-1 self-start text-sm font-medium text-primary no-underline hover:underline sm:mt-1"
                  >
                    {language === 'id' ? 'Buka' : 'Open'}
                    <ArrowRight className="size-3.5" />
                  </Link>
                </div>
              )
            })}
          </div>
        </section>

        {/* Open-Source & BYOK Security */}
        <section
          aria-label="Bring your own AI key"
          className="py-12 sm:py-16"
        >
          <div className="grid gap-8 rounded-lg border border-border bg-surface p-6 sm:grid-cols-2 sm:p-9">
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-2 text-sm font-medium text-primary">
                <KeyRound className="size-4" aria-hidden="true" />
                <span>
                  {language === 'id'
                    ? 'Bebas pilih AI Provider (BYOK)'
                    : 'Provider-agnostic (Bring Your Own Key)'}
                </span>
              </div>
              <h2 className="font-reading text-2xl font-medium text-foreground sm:text-3xl">
                {language === 'id'
                  ? 'Pakai OpenRouter 1-klik, Gemini, DeepSeek, Claude, atau Ollama lokal.'
                  : 'Connect OpenRouter in 1 click, or use Gemini, DeepSeek, OpenAI, Claude, or local Ollama.'}
              </h2>
              <p className="text-base leading-relaxed text-muted-foreground">
                {language === 'id'
                  ? 'Kamu yang memegang kendali penuh atas model dan biaya — lengkap dengan cache lokal & database agar kalimat yang sama tidak membakar token dua kali.'
                  : 'You stay in full control of your model and spend, backed by local and database caching so repeated visits never waste tokens.'}
              </p>
            </div>

            <div className="flex flex-col justify-between gap-4 border-t border-border pt-6 sm:border-t-0 sm:border-l sm:pt-0 sm:pl-8">
              <div className="space-y-2">
                <div className="inline-flex items-center gap-2 text-sm font-medium text-primary">
                  <ShieldCheck className="size-4" aria-hidden="true" />
                  <span>
                    {language === 'id'
                      ? 'Pilihan penyimpanan API key'
                      : 'You choose where keys live'}
                  </span>
                </div>
                <p className="text-base leading-relaxed text-muted-foreground">
                  {language === 'id'
                    ? 'Simpan API key hanya di browser-mu (localStorage), atau simpan terenkripsi AES-256-GCM di akun Supabase agar otomatis ikut saat kamu ganti perangkat.'
                    : 'Keep your API key strictly in this browser’s localStorage, or store it encrypted (AES-256-GCM) in your Supabase account for seamless multi-device sync.'}
                </p>
              </div>

              <div className="flex flex-wrap gap-3">
                <Button asChild>
                  <Link to="/dashboard">
                    {language === 'id' ? 'Masuk ke meja belajar' : 'Enter Study Desk'}
                    <ArrowRight className="size-4" />
                  </Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to="/settings">
                    {language === 'id' ? 'Atur AI & Tema' : 'Configure AI & Theme'}
                  </Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Calm Footer */}
      <footer className="border-t border-border py-8">
        <div className="mx-auto flex max-w-5xl flex-col items-start justify-between gap-4 px-4 text-sm text-muted-foreground sm:flex-row sm:items-center sm:px-8">
          <div className="flex items-center gap-2">
            <NoemaLogo className="size-5" />
            <span className="font-reading text-base text-foreground">Noema</span>
            <span>·</span>
            <span>
              {language === 'id'
                ? 'Tutor Bahasa Inggris open-source'
                : 'Open-source English study desk'}
            </span>
          </div>
          <nav
            aria-label="Footer links"
            className="flex flex-wrap items-center gap-4"
          >
            <Link to="/dashboard" className="no-underline hover:text-foreground">
              Dashboard
            </Link>
            <Link
              to="/grammar-tree"
              className="no-underline hover:text-foreground"
            >
              Grammar Tree
            </Link>
            <Link to="/guide" className="no-underline hover:text-foreground">
              Guide
            </Link>
            <Link to="/settings" className="no-underline hover:text-foreground">
              Settings
            </Link>
            <a
              href="https://github.com/JiMarchel/Noema"
              target="_blank"
              rel="noopener noreferrer"
              className="no-underline hover:text-foreground"
            >
              GitHub
            </a>
          </nav>
        </div>
      </footer>
    </div>
  )
}
