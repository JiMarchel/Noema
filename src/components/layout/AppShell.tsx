import { useEffect, useState } from 'react'
import type { ComponentType, ReactNode } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'motion/react'
import {
  BarChart3,
  Compass,
  GitFork,
  Home,
  Languages,
  Layers,
  LogIn,
  LogOut,
  Moon,
  MoreHorizontal,
  PenLine,
  Pickaxe,
  Settings,
  Sun,
  User,
  X,
} from 'lucide-react'
import { NoemaLogo } from '#/components/shared/NoemaLogo'
import {
  fetchAuthUser,
  fetchDueReviews,
  queryKeys,
  signOut,
} from '#/lib/api'
import { usePreferences } from '#/lib/preferences'
import { DESK_EASE } from '#/components/shared/StateViews'
import { cn } from '#/lib/utils'

interface NavItem {
  to:
    | '/dashboard'
    | '/journal'
    | '/mining'
    | '/grammar-tree'
    | '/review'
    | '/progress'
    | '/guide'
    | '/settings'
  label: string
  shortLabel: string
  icon: ComponentType<{ className?: string }>
}

const ALL_NAV_ITEMS: NavItem[] = [
  { to: '/dashboard', label: 'Dashboard', shortLabel: 'Home', icon: Home },
  { to: '/journal', label: 'Journal', shortLabel: 'Journal', icon: PenLine },
  {
    to: '/mining',
    label: 'Sentence Mining',
    shortLabel: 'Mining',
    icon: Pickaxe,
  },
  {
    to: '/grammar-tree',
    label: 'Grammar Tree',
    shortLabel: 'Tree',
    icon: GitFork,
  },
  { to: '/review', label: 'Review', shortLabel: 'Review', icon: Layers },
  {
    to: '/progress',
    label: 'Progress',
    shortLabel: 'Progress',
    icon: BarChart3,
  },
  {
    to: '/guide',
    label: 'Guide',
    shortLabel: 'Guide',
    icon: Compass,
  },
  {
    to: '/settings',
    label: 'Settings',
    shortLabel: 'Settings',
    icon: Settings,
  },
]

const MOBILE_PRIMARY_ROUTES = new Set<NavItem['to']>([
  '/dashboard',
  '/grammar-tree',
  '/journal',
  '/review',
])

const MOBILE_MORE_ITEMS = ALL_NAV_ITEMS.filter(
  (item) => !MOBILE_PRIMARY_ROUTES.has(item.to),
)

const MOBILE_PRIMARY_ITEMS = ALL_NAV_ITEMS.filter((item) =>
  MOBILE_PRIMARY_ROUTES.has(item.to),
)

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const { language, setLanguage, theme, toggleTheme } = usePreferences()
  const queryClient = useQueryClient()
  const [moreOpen, setMoreOpen] = useState(false)

  const authQuery = useQuery({
    queryKey: queryKeys.authUser,
    queryFn: fetchAuthUser,
    staleTime: 5 * 60 * 1000,
  })

  const signOutMutation = useMutation({
    mutationFn: () => signOut(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: queryKeys.authUser })
      void queryClient.invalidateQueries({ queryKey: queryKeys.backendStatus })
      void queryClient.invalidateQueries({ queryKey: queryKeys.dueReviews })
      void queryClient.invalidateQueries({ queryKey: queryKeys.learningItems })
      void queryClient.invalidateQueries({ queryKey: queryKeys.journalEntries })
      void queryClient.invalidateQueries({ queryKey: queryKeys.progressErrors })
    },
  })

  const dueQuery = useQuery({
    queryKey: queryKeys.dueReviews,
    queryFn: fetchDueReviews,
    enabled: pathname !== '/',
    staleTime: 30_000,
  })

  const authUser = authQuery.data?.user ?? null
  const authConfigured = authQuery.data?.configured ?? false
  const dueCount = dueQuery.data?.due_count ?? 0
  const isMoreActive = MOBILE_MORE_ITEMS.some((item) => item.to === pathname)

  useEffect(() => {
    setMoreOpen(false)
  }, [pathname])

  useEffect(() => {
    if (!moreOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMoreOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [moreOpen])

  // Render the public Landing Page without the study-desk sidebar/bottom bar
  if (pathname === '/') {
    return <>{children}</>
  }

  const activeItem = ALL_NAV_ITEMS.find((item) =>
    pathname.startsWith(item.to),
  )

  return (
    <div className="flex min-h-dvh bg-background text-foreground">
      {/* Desktop Sidebar */}
      <aside
        aria-label="Primary navigation"
        className="hidden md:flex md:w-60 md:shrink-0 md:flex-col md:border-r md:border-border md:bg-surface"
      >
        <div className="sticky top-0 flex h-dvh flex-col">
          <div className="border-b border-border px-5 py-5">
            <Link
              to="/"
              className="group flex items-center gap-3 text-foreground no-underline"
            >
              <NoemaLogo className="size-8 transition-transform duration-200 group-hover:scale-105" />
              <div>
                <p className="font-reading text-xl leading-tight font-medium">
                  Noema
                </p>
                <p className="text-xs text-muted-foreground">
                  English study desk
                </p>
              </div>
            </Link>
          </div>

          <nav className="flex-1 space-y-1 px-3 py-4">
            {ALL_NAV_ITEMS.filter((item) => item.to !== '/settings').map(
              (item) => {
                const Icon = item.icon
                const isActive = pathname.startsWith(item.to)

                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    aria-current={isActive ? 'page' : undefined}
                    className={cn(
                      'flex items-center justify-between rounded-md px-3 py-2.5 text-sm font-medium no-underline transition-colors duration-200',
                      isActive
                        ? 'bg-accent text-foreground'
                        : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
                    )}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon
                        className={cn(
                          'size-4',
                          isActive ? 'text-primary' : 'text-muted-foreground',
                        )}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </span>
                    {item.to === '/review' && dueCount > 0 ? (
                      <span className="text-xs font-medium text-primary">
                        {dueCount} due
                      </span>
                    ) : null}
                  </Link>
                )
              },
            )}
          </nav>

          <div className="space-y-1 border-t border-border px-3 py-3">
            {authConfigured ? (
              authUser ? (
                <div className="flex items-center justify-between gap-2 rounded-md px-3 py-2 text-xs">
                  <Link
                    to="/login"
                    className="flex min-w-0 items-center gap-2 text-foreground no-underline hover:text-primary"
                    title={authUser.email ?? undefined}
                  >
                    <User
                      className="size-3.5 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                    <span className="truncate font-medium">
                      {authUser.email ?? 'Signed in'}
                    </span>
                  </Link>
                  <button
                    type="button"
                    onClick={() => signOutMutation.mutate()}
                    disabled={signOutMutation.isPending}
                    aria-label="Sign out"
                    title="Sign out"
                    className="shrink-0 rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                  >
                    <LogOut className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <Link
                  to="/login"
                  aria-current={
                    pathname.startsWith('/login') ? 'page' : undefined
                  }
                  className={cn(
                    'flex items-center justify-between rounded-md px-3 py-2 text-sm font-medium no-underline transition-colors duration-200',
                    pathname.startsWith('/login')
                      ? 'bg-accent text-foreground'
                      : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
                  )}
                >
                  <span className="flex items-center gap-2.5">
                    <LogIn className="size-4 text-primary" aria-hidden="true" />
                    <span>{language === 'id' ? 'Masuk' : 'Sign in'}</span>
                  </span>
                  <span className="text-xs text-muted-foreground">Guest</span>
                </Link>
              )
            ) : null}

            <Link
              to="/settings"
              aria-current={
                pathname.startsWith('/settings') ? 'page' : undefined
              }
              className={cn(
                'flex items-center gap-2.5 rounded-md px-3 py-2.5 text-sm font-medium no-underline transition-colors duration-200',
                pathname.startsWith('/settings')
                  ? 'bg-accent text-foreground'
                  : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
              )}
            >
              <Settings
                className={cn(
                  'size-4',
                  pathname.startsWith('/settings')
                    ? 'text-primary'
                    : 'text-muted-foreground',
                )}
                aria-hidden="true"
              />
              <span>Settings</span>
            </Link>
            <p className="mt-2 px-3 text-xs leading-relaxed text-muted-foreground">
              {language === 'id'
                ? 'Penjelasan AI ditampilkan dalam Bahasa Indonesia.'
                : 'AI tutor explanations are shown in English.'}
            </p>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Header */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-border bg-background/95 px-4 backdrop-blur-sm sm:px-8">
          <div className="flex min-w-0 items-center gap-2">
            <Link
              to="/"
              className="flex items-center gap-2 text-foreground no-underline md:hidden"
            >
              <NoemaLogo className="size-6" />
              <span className="font-reading text-lg font-medium">Noema</span>
            </Link>
            <span className="hidden text-sm text-muted-foreground md:inline">
              {activeItem?.label ?? 'Noema'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            {/* Explanation Language Toggle */}
            <div
              role="group"
              aria-label="Explanation language"
              className="inline-flex items-center rounded-md border border-border bg-surface p-0.5 text-xs"
            >
              <span
                className="hidden items-center px-2 text-muted-foreground sm:inline-flex"
                aria-hidden="true"
              >
                <Languages className="size-3.5" />
              </span>
              <button
                type="button"
                onClick={() => setLanguage('id')}
                aria-pressed={language === 'id'}
                aria-label="Bahasa Indonesia explanations"
                title="Bahasa Indonesia"
                className={cn(
                  'rounded px-2.5 py-1 font-medium transition-colors duration-200',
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
                aria-label="English explanations"
                title="English"
                className={cn(
                  'rounded px-2.5 py-1 font-medium transition-colors duration-200',
                  language === 'en'
                    ? 'bg-primary text-primary-foreground'
                    : 'text-muted-foreground hover:text-foreground',
                )}
              >
                EN
              </button>
            </div>

            {/* Account / Sign-in shortcut */}
            {authConfigured ? (
              <Link
                to="/login"
                className="inline-flex h-8 items-center gap-1.5 rounded-md border border-border bg-surface px-2.5 text-xs font-medium text-foreground no-underline transition-colors duration-200 hover:bg-accent"
                title={
                  authUser
                    ? `Signed in as ${authUser.email ?? 'user'}`
                    : 'Sign in to sync with Supabase'
                }
              >
                {authUser ? (
                  <>
                    <User
                      className="size-3.5 text-primary"
                      aria-hidden="true"
                    />
                    <span className="hidden max-w-28 truncate sm:inline">
                      {authUser.email?.split('@')[0] ?? 'Account'}
                    </span>
                  </>
                ) : (
                  <>
                    <LogIn
                      className="size-3.5 text-primary"
                      aria-hidden="true"
                    />
                    <span>{language === 'id' ? 'Masuk' : 'Sign in'}</span>
                  </>
                )}
              </Link>
            ) : null}

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={
                theme === 'dark'
                  ? 'Switch to light theme'
                  : 'Switch to dark theme'
              }
              title={
                theme === 'dark'
                  ? 'Switch to light theme'
                  : 'Switch to dark theme'
              }
              className="inline-flex size-8 items-center justify-center rounded-md border border-border bg-surface text-foreground transition-colors duration-200 hover:bg-accent"
            >
              {theme === 'dark' ? (
                <Sun className="size-4 text-primary" aria-hidden="true" />
              ) : (
                <Moon className="size-4 text-primary" aria-hidden="true" />
              )}
            </button>
          </div>
        </header>

        {/* Page Content */}
        <main className="flex-1 pb-20 md:pb-8">{children}</main>
      </div>

      {/* Mobile Bottom Bar (4 items + More) */}
      <nav
        aria-label="Mobile navigation"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface md:hidden"
      >
        <div className="grid grid-cols-5">
          {MOBILE_PRIMARY_ITEMS.map((item) => {
            const Icon = item.icon
            const isActive = pathname.startsWith(item.to)
            return (
              <Link
                key={item.to}
                to={item.to}
                aria-current={isActive ? 'page' : undefined}
                className={cn(
                  'flex flex-col items-center justify-center gap-1 py-2.5 text-xs font-medium no-underline transition-colors',
                  isActive ? 'text-primary' : 'text-muted-foreground',
                )}
              >
                <Icon className="size-4" aria-hidden="true" />
                <span>{item.shortLabel}</span>
              </Link>
            )
          })}

          <button
            type="button"
            onClick={() => setMoreOpen((v) => !v)}
            aria-expanded={moreOpen}
            aria-controls="mobile-more-drawer"
            className={cn(
              'flex flex-col items-center justify-center gap-1 py-2.5 text-xs font-medium transition-colors',
              moreOpen || isMoreActive
                ? 'text-primary'
                : 'text-muted-foreground',
            )}
          >
            <MoreHorizontal className="size-4" aria-hidden="true" />
            <span>More</span>
          </button>
        </div>
      </nav>

      {/* Mobile "More" Drawer */}
      <AnimatePresence>
        {moreOpen ? (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: DESK_EASE }}
              onClick={() => setMoreOpen(false)}
              className="fixed inset-0 z-40 bg-black/35 md:hidden"
              aria-hidden="true"
            />
            <motion.div
              id="mobile-more-drawer"
              role="dialog"
              aria-modal="true"
              aria-label="More navigation pages"
              initial={{ y: '100%' }}
              animate={{ y: 0 }}
              exit={{ y: '100%' }}
              transition={{ duration: 0.24, ease: DESK_EASE }}
              className="fixed inset-x-0 bottom-0 z-50 rounded-t-xl border-t border-border bg-surface px-5 pt-4 pb-8 md:hidden"
            >
              <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
                <span className="font-reading text-lg font-medium text-foreground">
                  More study tools
                </span>
                <button
                  type="button"
                  onClick={() => setMoreOpen(false)}
                  aria-label="Close menu"
                  className="rounded-md p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>
              <div className="space-y-1">
                {MOBILE_MORE_ITEMS.map((item) => {
                  const Icon = item.icon
                  const isActive = pathname.startsWith(item.to)
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={() => setMoreOpen(false)}
                      className={cn(
                        'flex items-center gap-3 rounded-md px-3 py-3 text-base font-medium no-underline transition-colors',
                        isActive
                          ? 'bg-accent text-foreground'
                          : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
                      )}
                    >
                      <Icon className="size-5 text-primary" aria-hidden="true" />
                      <span>{item.label}</span>
                    </Link>
                  )
                })}
                {authConfigured ? (
                  <Link
                    to="/login"
                    onClick={() => setMoreOpen(false)}
                    className="flex items-center gap-3 rounded-md border-t border-border px-3 pt-3.5 pb-2 text-base font-medium text-muted-foreground no-underline hover:bg-accent/60 hover:text-foreground"
                  >
                    {authUser ? (
                      <>
                        <User
                          className="size-5 text-primary"
                          aria-hidden="true"
                        />
                        <span className="truncate">
                          {authUser.email ?? 'Account'}
                        </span>
                      </>
                    ) : (
                      <>
                        <LogIn
                          className="size-5 text-primary"
                          aria-hidden="true"
                        />
                        <span>
                          {language === 'id' ? 'Masuk / Daftar' : 'Sign in'}
                        </span>
                      </>
                    )}
                  </Link>
                ) : null}
              </div>
            </motion.div>
          </>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
