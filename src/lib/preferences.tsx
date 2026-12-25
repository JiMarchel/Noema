import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react'
import type { ReactNode } from 'react'
import { MotionConfig } from 'motion/react'
import type { ExplanationLanguage } from '#/lib/api/schemas'

export type ResolvedTheme = 'light' | 'dark'
export type ColorPaletteId = 'claude' | 'amber' | 'sage' | 'slate' | 'nord'

export interface ColorPaletteMeta {
  id: ColorPaletteId
  name: string
  tone: 'warm' | 'cool'
  subtitle: string
  swatches: {
    light: { bg: string; surface: string; primary: string; text: string }
    dark: { bg: string; surface: string; primary: string; text: string }
  }
}

export const COLOR_PALETTES: ColorPaletteMeta[] = [
  {
    id: 'claude',
    name: 'Warm Parchment',
    tone: 'warm',
    subtitle: 'Inspired by Claude — soft cream paper with terracotta clay accent.',
    swatches: {
      light: {
        bg: '#F5F4EF',
        surface: '#FAF9F5',
        primary: '#C15F3C',
        text: '#262522',
      },
      dark: {
        bg: '#1C1B18',
        surface: '#252420',
        primary: '#DA7756',
        text: '#ECEAE4',
      },
    },
  },
  {
    id: 'amber',
    name: 'Warm Linen',
    tone: 'warm',
    subtitle: 'Gentle sunlit cream and umber tones with minimal blue glare.',
    swatches: {
      light: {
        bg: '#F6F1E7',
        surface: '#FDFBF6',
        primary: '#8C5E35',
        text: '#2B241B',
      },
      dark: {
        bg: '#1A1612',
        surface: '#231E18',
        primary: '#D4A36A',
        text: '#EDE5D8',
      },
    },
  },
  {
    id: 'sage',
    name: 'Sage Desk',
    tone: 'cool',
    subtitle: 'Quiet botanical green with muted neutral paper surfaces.',
    swatches: {
      light: {
        bg: '#F3F6F4',
        surface: '#FCFDFC',
        primary: '#2F6B5E',
        text: '#1D2B2A',
      },
      dark: {
        bg: '#131C1B',
        surface: '#1A2524',
        primary: '#7FBBA9',
        text: '#E4ECE9',
      },
    },
  },
  {
    id: 'slate',
    name: 'Cool Mist',
    tone: 'cool',
    subtitle: 'Crisp blue-tinted paper with calm slate ink for clear focus.',
    swatches: {
      light: {
        bg: '#F1F5F8',
        surface: '#FAFBFD',
        primary: '#355C8A',
        text: '#1B2633',
      },
      dark: {
        bg: '#111720',
        surface: '#18202C',
        primary: '#7AA7DB',
        text: '#E3EAF2',
      },
    },
  },
  {
    id: 'nord',
    name: 'Arctic Dusk',
    tone: 'cool',
    subtitle: 'Nord-inspired muted steel-gray and frosted teal for glare-free study.',
    swatches: {
      light: {
        bg: '#ECEFF4',
        surface: '#F7F9FB',
        primary: '#4C6B8A',
        text: '#2E3440',
      },
      dark: {
        bg: '#1E232B',
        surface: '#252B35',
        primary: '#88C0D0',
        text: '#E5E9F0',
      },
    },
  },
]

const VALID_PALETTES = new Set<ColorPaletteId>([
  'claude',
  'amber',
  'sage',
  'slate',
  'nord',
])

interface PreferencesContextValue {
  language: ExplanationLanguage
  setLanguage: (lang: ExplanationLanguage) => void
  theme: ResolvedTheme
  setTheme: (theme: ResolvedTheme) => void
  toggleTheme: () => void
  palette: ColorPaletteId
  setPalette: (palette: ColorPaletteId) => void
}

const LANGUAGE_KEY = 'english-practice:language'
const THEME_KEY = 'theme'
const PALETTE_KEY = 'english-practice:palette'

const PreferencesContext = createContext<PreferencesContextValue | null>(null)

function applyThemeToDom(theme: ResolvedTheme) {
  const root = document.documentElement
  root.classList.remove('light', 'dark')
  root.classList.add(theme)
  root.setAttribute('data-theme', theme)
  root.style.colorScheme = theme
}

function applyPaletteToDom(palette: ColorPaletteId) {
  document.documentElement.setAttribute('data-palette', palette)
}

export function PreferencesProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<ExplanationLanguage>('id')
  const [theme, setThemeState] = useState<ResolvedTheme>('light')
  const [palette, setPaletteState] = useState<ColorPaletteId>('claude')

  useEffect(() => {
    try {
      const storedLang = window.localStorage.getItem(LANGUAGE_KEY)
      if (storedLang === 'id' || storedLang === 'en') {
        setLanguageState(storedLang)
      }

      const storedTheme = window.localStorage.getItem(THEME_KEY)
      if (storedTheme === 'light' || storedTheme === 'dark') {
        setThemeState(storedTheme)
        applyThemeToDom(storedTheme)
      } else {
        const prefersDark = window.matchMedia(
          '(prefers-color-scheme: dark)',
        ).matches
        const initial: ResolvedTheme = prefersDark ? 'dark' : 'light'
        setThemeState(initial)
        applyThemeToDom(initial)
      }

      const storedPalette = window.localStorage.getItem(
        PALETTE_KEY,
      ) as ColorPaletteId | null
      if (storedPalette && VALID_PALETTES.has(storedPalette)) {
        setPaletteState(storedPalette)
        applyPaletteToDom(storedPalette)
      } else {
        applyPaletteToDom('claude')
      }
    } catch {
      // Ignore storage read issues.
    }
  }, [])

  const setLanguage = useCallback((lang: ExplanationLanguage) => {
    setLanguageState(lang)
    try {
      window.localStorage.setItem(LANGUAGE_KEY, lang)
    } catch {
      // Ignore storage write issues.
    }
  }, [])

  const setTheme = useCallback((next: ResolvedTheme) => {
    setThemeState(next)
    applyThemeToDom(next)
    try {
      window.localStorage.setItem(THEME_KEY, next)
    } catch {
      // Ignore storage write issues.
    }
  }, [])

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => {
      const next: ResolvedTheme = prev === 'dark' ? 'light' : 'dark'
      applyThemeToDom(next)
      try {
        window.localStorage.setItem(THEME_KEY, next)
      } catch {
        // Ignore storage write issues.
      }
      return next
    })
  }, [])

  const setPalette = useCallback((next: ColorPaletteId) => {
    setPaletteState(next)
    applyPaletteToDom(next)
    try {
      window.localStorage.setItem(PALETTE_KEY, next)
    } catch {
      // Ignore storage write issues.
    }
  }, [])

  const value = useMemo(
    () => ({
      language,
      setLanguage,
      theme,
      setTheme,
      toggleTheme,
      palette,
      setPalette,
    }),
    [language, setLanguage, theme, setTheme, toggleTheme, palette, setPalette],
  )

  return (
    <PreferencesContext.Provider value={value}>
      <MotionConfig reducedMotion="user">{children}</MotionConfig>
    </PreferencesContext.Provider>
  )
}

export function usePreferences(): PreferencesContextValue {
  const ctx = useContext(PreferencesContext)
  if (!ctx) {
    throw new Error('usePreferences must be used within PreferencesProvider')
  }
  return ctx
}
