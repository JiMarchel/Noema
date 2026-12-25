export const SITE_NAME = 'Noema'
export const DEFAULT_DESCRIPTION =
  'Noema is a calm, open-source AI English tutor for intermediate learners. Build interactive grammar trees, practice writing with hints, mine sentences, and review with FSRS spaced repetition.'

export function getSiteUrl(): string {
  const configured =
    typeof import.meta.env.VITE_SITE_URL === 'string'
      ? import.meta.env.VITE_SITE_URL.trim()
      : ''
  return (configured || 'https://noema.app').replace(/\/+$/, '')
}

export interface PageSeoInput {
  title: string
  description: string
  path: string
  noIndex?: boolean
}

export function buildPageHead({
  title,
  description,
  path,
  noIndex = false,
}: PageSeoInput) {
  const siteUrl = getSiteUrl()
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const canonicalUrl =
    normalizedPath === '/' ? `${siteUrl}/` : `${siteUrl}${normalizedPath}`
  const ogImageUrl = `${siteUrl}/og-image.svg`
  const fullTitle = title.includes(SITE_NAME) ? title : `${title} — ${SITE_NAME}`

  return {
    meta: [
      { title: fullTitle },
      { name: 'description', content: description },
      {
        name: 'robots',
        content: noIndex ? 'noindex, nofollow' : 'index, follow',
      },
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: SITE_NAME },
      { property: 'og:title', content: fullTitle },
      { property: 'og:description', content: description },
      { property: 'og:url', content: canonicalUrl },
      { property: 'og:image', content: ogImageUrl },
      {
        property: 'og:image:alt',
        content: 'Noema — Quiet English study desk with interactive grammar tree',
      },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: fullTitle },
      { name: 'twitter:description', content: description },
      { name: 'twitter:image', content: ogImageUrl },
    ],
    links: [{ rel: 'canonical', href: canonicalUrl }],
  }
}

export function buildWebAppJsonLd(): string {
  const siteUrl = getSiteUrl()
  return JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'WebApplication',
    name: SITE_NAME,
    url: siteUrl,
    applicationCategory: 'EducationalApplication',
    operatingSystem: 'Any',
    inLanguage: ['en', 'id'],
    description: DEFAULT_DESCRIPTION,
    featureList: [
      'Interactive Grammar Tree visualization and dissection practice',
      'English Journal with tutor hints before revealing corrections',
      'Sentence Mining with editable vocabulary, phrases, and grammar analysis',
      'Deterministic FSRS spaced-repetition reviews',
      'Personal recurring grammar error tracking',
    ],
  })
}
