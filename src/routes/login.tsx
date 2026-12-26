import { useState } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  LogOut,
  Mail,
} from 'lucide-react'
import {
  extractApiError,
  fetchAuthUser,
  queryKeys,
  signInWithPassword,
  signOut,
  signUpWithPassword,
} from '#/lib/api'
import { usePreferences } from '#/lib/preferences'
import { buildPageHead } from '#/lib/seo'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import { NoemaLogo } from '#/components/shared/NoemaLogo'
import { PageFrame } from '#/components/shared/StateViews'
import { cn } from '#/lib/utils'

export const Route = createFileRoute('/login')({
  head: () =>
    buildPageHead({
      title: 'Sign in',
      description:
        'Sign in or create an account to sync your Noema study desk with Supabase.',
      path: '/login',
      noIndex: true,
    }),
  component: LoginPage,
})

function LoginPage() {
  const { language } = usePreferences()
  const navigate = useNavigate()
  const queryClient = useQueryClient()

  const [mode, setMode] = useState<'signin' | 'signup'>('signin')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [confirmationEmail, setConfirmationEmail] = useState<string | null>(
    null,
  )

  const authQuery = useQuery({
    queryKey: queryKeys.authUser,
    queryFn: fetchAuthUser,
  })

  function invalidateUserData() {
    void queryClient.invalidateQueries({ queryKey: queryKeys.authUser })
    void queryClient.invalidateQueries({ queryKey: queryKeys.backendStatus })
    void queryClient.invalidateQueries({ queryKey: queryKeys.dueReviews })
    void queryClient.invalidateQueries({ queryKey: queryKeys.learningItems })
    void queryClient.invalidateQueries({ queryKey: queryKeys.journalEntries })
    void queryClient.invalidateQueries({ queryKey: queryKeys.progressErrors })
  }

  const signInMutation = useMutation({
    mutationFn: () => signInWithPassword({ email, password }),
    onSuccess: () => {
      invalidateUserData()
      void navigate({ to: '/dashboard' })
    },
  })

  const signUpMutation = useMutation({
    mutationFn: () => signUpWithPassword({ email, password }),
    onSuccess: (res) => {
      if (res.needsEmailConfirmation) {
        setConfirmationEmail(email.trim())
        return
      }
      invalidateUserData()
      void navigate({ to: '/dashboard' })
    },
  })

  const signOutMutation = useMutation({
    mutationFn: () => signOut(),
    onSuccess: () => {
      invalidateUserData()
    },
  })

  const activeError =
    mode === 'signin'
      ? signInMutation.isError
        ? extractApiError(signInMutation.error)
        : null
      : signUpMutation.isError
        ? extractApiError(signUpMutation.error)
        : null

  const isSubmitting = signInMutation.isPending || signUpMutation.isPending

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!email.trim() || !password) return
    setConfirmationEmail(null)
    if (mode === 'signin') {
      signInMutation.mutate()
    } else {
      signUpMutation.mutate()
    }
  }

  const currentUser = authQuery.data?.user ?? null
  const authConfigured = authQuery.data?.configured ?? true

  return (
    <PageFrame className="flex min-h-[72dvh] max-w-md flex-col justify-center">
      <div className="space-y-6 rounded-lg border border-border bg-surface p-6 sm:p-8">
        <div className="space-y-3 text-center">
          <div className="flex justify-center">
            <NoemaLogo className="size-12" />
          </div>
          <h1 className="font-reading text-3xl font-medium text-foreground">
            {currentUser
              ? language === 'id'
                ? 'Akun Noema'
                : 'Your Noema account'
              : mode === 'signin'
                ? language === 'id'
                  ? 'Masuk ke Noema'
                  : 'Sign in to Noema'
                : language === 'id'
                  ? 'Buat akun Noema'
                  : 'Create a Noema account'}
          </h1>
          <p className="text-sm leading-relaxed text-muted-foreground">
            {currentUser
              ? language === 'id'
                ? 'Data belajarmu tersinkron ke Supabase untuk akun ini.'
                : 'Your study items, journal, and FSRS schedule sync to Supabase under this account.'
              : language === 'id'
                ? 'Simpan koleksi kalimat, jurnal, jadwal review FSRS, dan pola kesalahan ke Supabase agar tersinkron antar perangkat.'
                : 'Sync your mined sentences, journal history, FSRS review schedule, and error patterns to Supabase across devices.'}
          </p>
        </div>

        {!authConfigured ? (
          <div className="rounded-md border border-border bg-background p-4 text-sm text-muted-foreground">
            {language === 'id'
              ? 'Supabase Auth belum dikonfigurasi pada server ini. Tambahkan VITE_SUPABASE_URL dan VITE_SUPABASE_PUBLISHABLE_KEY di .env.local, atau lanjutkan belajar dalam mode tamu.'
              : 'Supabase Auth is not configured on this server yet. Add VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY in .env.local, or continue studying as a guest.'}
          </div>
        ) : currentUser ? (
          <div className="space-y-5 border-t border-border pt-5">
            <div className="flex items-center gap-3 rounded-md border border-border bg-background px-4 py-3">
              <CheckCircle2
                className="size-5 shrink-0 text-primary"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <p className="text-xs text-muted-foreground">
                  {language === 'id' ? 'Masuk sebagai' : 'Signed in as'}
                </p>
                <p className="truncate text-sm font-medium text-foreground">
                  {currentUser.email ?? currentUser.id}
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <Button asChild className="w-full">
                <Link to="/dashboard">
                  {language === 'id' ? 'Lanjut belajar' : 'Continue studying'}
                </Link>
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={signOutMutation.isPending}
                onClick={() => signOutMutation.mutate()}
                className="w-full"
              >
                <LogOut className="size-4" />
                {signOutMutation.isPending
                  ? language === 'id'
                    ? 'Keluar…'
                    : 'Signing out…'
                  : language === 'id'
                    ? 'Keluar (kembali ke mode tamu)'
                    : 'Sign out (switch to guest mode)'}
              </Button>
            </div>
          </div>
        ) : confirmationEmail ? (
          <div className="space-y-4 border-t border-border pt-5 text-center">
            <div className="mx-auto flex size-10 items-center justify-center rounded-full border border-border bg-background text-primary">
              <Mail className="size-5" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-reading text-2xl font-medium text-foreground">
                {language === 'id'
                  ? 'Cek email untuk konfirmasi'
                  : 'Check your email to confirm'}
              </h2>
              <p className="text-sm text-muted-foreground">
                {language === 'id'
                  ? `Kami mengirim tautan konfirmasi ke ${confirmationEmail}. Setelah dikonfirmasi, silakan masuk di sini.`
                  : `We sent a confirmation link to ${confirmationEmail}. Once confirmed, sign in here.`}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setConfirmationEmail(null)
                setMode('signin')
              }}
              className="w-full"
            >
              {language === 'id' ? 'Kembali ke halaman masuk' : 'Back to sign in'}
            </Button>
          </div>
        ) : (
          <div className="space-y-5">
            {/* Mode Switch */}
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="grid grid-cols-2 rounded-md border border-border bg-background p-0.5 text-sm"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signin'}
                onClick={() => {
                  setMode('signin')
                  signInMutation.reset()
                  signUpMutation.reset()
                }}
                className={cn(
                  'rounded py-1.5 font-medium transition-colors',
                  mode === 'signin'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {language === 'id' ? 'Masuk' : 'Sign in'}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signup'}
                onClick={() => {
                  setMode('signup')
                  signInMutation.reset()
                  signUpMutation.reset()
                }}
                className={cn(
                  'rounded py-1.5 font-medium transition-colors',
                  mode === 'signup'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                {language === 'id' ? 'Daftar' : 'Create account'}
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-1.5">
                <label
                  htmlFor="auth-email"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Email
                </label>
                <Input
                  id="auth-email"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="bg-background"
                />
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="auth-password"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Password
                </label>
                <div className="relative">
                  <Input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={
                      mode === 'signin' ? 'current-password' : 'new-password'
                    }
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === 'signup'
                        ? language === 'id'
                          ? 'Minimal 6 karakter'
                          : 'At least 6 characters'
                        : '••••••••'
                    }
                    className="bg-background pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    aria-label={
                      showPassword ? 'Hide password' : 'Show password'
                    }
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                  >
                    {showPassword ? (
                      <EyeOff className="size-4" aria-hidden="true" />
                    ) : (
                      <Eye className="size-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              {activeError ? (
                <p
                  role="alert"
                  className="text-sm"
                  style={{ color: 'var(--tone-error)' }}
                >
                  {activeError.message}
                </p>
              ) : null}

              <Button
                type="submit"
                disabled={isSubmitting}
                className="w-full"
              >
                {isSubmitting
                  ? language === 'id'
                    ? 'Memproses…'
                    : 'Please wait…'
                  : mode === 'signin'
                    ? language === 'id'
                      ? 'Masuk'
                      : 'Sign in'
                    : language === 'id'
                      ? 'Buat akun'
                      : 'Create account'}
              </Button>
            </form>
          </div>
        )}

        <div className="border-t border-border pt-4 text-center">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground no-underline hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            {language === 'id'
              ? 'Lanjutkan sebagai tamu (tersimpan di browser)'
              : 'Continue as guest (saved in this browser)'}
          </Link>
        </div>
      </div>
    </PageFrame>
  )
}
