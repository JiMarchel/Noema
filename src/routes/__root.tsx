import {
  HeadContent,
  Scripts,
  ScriptOnce,
  createRootRouteWithContext,
} from '@tanstack/react-router'
import type { QueryClient } from '@tanstack/react-query'
import { PreferencesProvider } from '#/lib/preferences'
import { AppShell } from '#/components/layout/AppShell'
import { NotFoundPage } from '#/components/shared/NotFoundPage'
import {
  DEFAULT_DESCRIPTION,
  SITE_NAME,
  buildWebAppJsonLd,
  getSiteUrl,
} from '#/lib/seo'
import appCss from '../styles.css?url'

interface MyRouterContext {
  queryClient: QueryClient
}

const THEME_INIT_SCRIPT =
  "(function(){try{var stored=null,pal=null;try{stored=window.localStorage.getItem('theme');pal=window.localStorage.getItem('english-practice:palette')}catch(e){}var prefersDark=window.matchMedia('(prefers-color-scheme: dark)').matches;var resolved=(stored==='light'||stored==='dark')?stored:(prefersDark?'dark':'light');var validPal=(pal==='claude'||pal==='amber'||pal==='sage'||pal==='slate'||pal==='nord')?pal:'claude';var root=document.documentElement;root.classList.remove('light','dark');root.classList.add(resolved);root.setAttribute('data-theme',resolved);root.setAttribute('data-palette',validPal);root.style.colorScheme=resolved;}catch(e){}})();"

export const Route = createRootRouteWithContext<MyRouterContext>()({
  head: () => {
    const siteUrl = getSiteUrl()
    const ogImage = `${siteUrl}/og-image.svg`
    return {
      meta: [
        { charSet: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { title: `${SITE_NAME} — Quiet English Study Desk` },
        { name: 'application-name', content: SITE_NAME },
        { name: 'description', content: DEFAULT_DESCRIPTION },
        {
          name: 'keywords',
          content:
            'Noema, AI English tutor, belajar bahasa Inggris, grammar tree, syntax tree, sentence mining, FSRS spaced repetition, English writing practice',
        },
        {
          name: 'theme-color',
          content: '#F5F4EF',
          media: '(prefers-color-scheme: light)',
        },
        {
          name: 'theme-color',
          content: '#1C1B18',
          media: '(prefers-color-scheme: dark)',
        },
        { property: 'og:type', content: 'website' },
        { property: 'og:site_name', content: SITE_NAME },
        { property: 'og:title', content: `${SITE_NAME} — Quiet English Study Desk` },
        { property: 'og:description', content: DEFAULT_DESCRIPTION },
        { property: 'og:image', content: ogImage },
        { property: 'og:locale', content: 'en_US' },
        { property: 'og:locale:alternate', content: 'id_ID' },
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:title', content: `${SITE_NAME} — Quiet English Study Desk` },
        { name: 'twitter:description', content: DEFAULT_DESCRIPTION },
        { name: 'twitter:image', content: ogImage },
      ],
      links: [
        { rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' },
        { rel: 'apple-touch-icon', href: '/favicon.svg' },
        { rel: 'manifest', href: '/manifest.webmanifest' },
        { rel: 'stylesheet', href: appCss },
      ],
      scripts: [
        {
          type: 'application/ld+json',
          children: buildWebAppJsonLd(),
        },
      ],
    }
  },
  notFoundComponent: NotFoundPage,
  shellComponent: RootDocument,
})

function RootDocument({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <ScriptOnce>{THEME_INIT_SCRIPT}</ScriptOnce>
        <HeadContent />
      </head>
      <body className="antialiased selection:bg-primary/20">
        <PreferencesProvider>
          <AppShell>{children}</AppShell>
        </PreferencesProvider>
        <Scripts />
      </body>
    </html>
  )
}
