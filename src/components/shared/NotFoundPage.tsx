import { useEffect } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import { Compass, GitFork, Home } from 'lucide-react'
import { usePreferences } from '#/lib/preferences'
import { Button } from '#/components/ui/button'
import { NoemaLogo } from '#/components/shared/NoemaLogo'
import { PageFrame } from '#/components/shared/StateViews'

export function NotFoundPage() {
  const { language } = usePreferences()
  const pathname = useRouterState({ select: (s) => s.location.pathname })

  useEffect(() => {
    document.title =
      language === 'id'
        ? '404 — Halaman tidak ditemukan — Noema'
        : '404 — Page not found — Noema'
  }, [language])

  return (
    <PageFrame className="flex min-h-[70dvh] max-w-2xl flex-col items-center justify-center text-center">
      <div className="w-full rounded-lg border border-border bg-surface px-6 py-12 sm:px-10 sm:py-14">
        <div className="mx-auto mb-6 flex justify-center">
          <NoemaLogo className="size-16" />
        </div>

        <p className="text-sm font-medium text-primary">404</p>
        <h1 className="font-reading mt-2 text-3xl font-medium text-foreground sm:text-4xl">
          {language === 'id'
            ? 'Halaman ini tidak ditemukan'
            : 'This page could not be found'}
        </h1>

        <p className="mx-auto mt-3 max-w-md text-base leading-relaxed text-muted-foreground">
          {language === 'id'
            ? 'Alamat yang kamu buka tidak ada di meja belajar Noema. Mungkin tautannya keliru atau halamannya sudah dipindahkan.'
            : 'The address you opened is not on this study desk. The link may be mistyped or the page may have moved.'}
        </p>

        {pathname ? (
          <p className="mx-auto mt-4 inline-block rounded border border-border bg-background px-3 py-1 font-mono text-xs text-muted-foreground">
            {pathname}
          </p>
        ) : null}

        <div className="mt-8 flex flex-wrap items-center justify-center gap-3 border-t border-border pt-6">
          <Button asChild size="lg">
            <Link to="/dashboard">
              <Home className="size-4" />
              {language === 'id' ? 'Kembali ke Dashboard' : 'Back to Dashboard'}
            </Link>
          </Button>
          <Button asChild variant="outline" size="lg">
            <Link to="/grammar-tree">
              <GitFork className="size-4" />
              Grammar Tree
            </Link>
          </Button>
          <Button asChild variant="ghost" size="lg">
            <Link to="/guide">
              <Compass className="size-4" />
              {language === 'id' ? 'Panduan' : 'Guide'}
            </Link>
          </Button>
        </div>
      </div>
    </PageFrame>
  )
}
