import { useEffect, useMemo, useRef, useState } from 'react'
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import {
  Check,
  Database,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Moon,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  Trash2,
} from 'lucide-react'
import {
  AI_PROVIDER_PRESETS,
  clearStoredAiConfig,
  getDefaultAiConfig,
  getProviderPreset,
  getStoredAiConfig,
  hasActiveClientAiConfig,
  saveStoredAiConfig,
} from '#/lib/ai-config'
import type { AiClientConfig, AiProviderId } from '#/lib/ai-config'
import {
  OPENROUTER_SUGGESTED_MODELS,
  consumeStoredPkceVerifier,
  startOpenRouterOAuth,
} from '#/lib/openrouter-auth'
import {
  exchangeOpenRouterCode,
  extractApiError,
  fetchBackendStatus,
  fetchOpenRouterModels,
  queryKeys,
  testAiConnection,
} from '#/lib/api'
import { COLOR_PALETTES, usePreferences } from '#/lib/preferences'
import type { ColorPaletteMeta } from '#/lib/preferences'
import { Button } from '#/components/ui/button'
import { Input } from '#/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '#/components/ui/select'
import {
  PageFrame,
  PageHeader,
  RoleLabel,
} from '#/components/shared/StateViews'
import { cn } from '#/lib/utils'
import { buildPageHead } from '#/lib/seo'

const SettingsSearchSchema = z.object({
  code: z.string().optional(),
})

export const Route = createFileRoute('/settings')({
  validateSearch: (search) => SettingsSearchSchema.parse(search),
  head: () =>
    buildPageHead({
      title: 'Settings',
      description:
        'Configure your AI provider and API key (BYOK), warm or cool color themes, and tutor explanation language.',
      path: '/settings',
      noIndex: true,
    }),
  component: SettingsPage,
})

const WARM_PALETTES = COLOR_PALETTES.filter((p) => p.tone === 'warm')
const COOL_PALETTES = COLOR_PALETTES.filter((p) => p.tone === 'cool')

function SettingsPage() {
  const { code: oauthCode } = Route.useSearch()
  const navigate = useNavigate()
  const { language, setLanguage, theme, setTheme, palette, setPalette } =
    usePreferences()
  const queryClient = useQueryClient()

  // BYOK AI config state (stored strictly in browser localStorage)
  const [aiConfig, setAiConfig] = useState<AiClientConfig>(getDefaultAiConfig)
  const [showKey, setShowKey] = useState(false)
  const [savedNotice, setSavedNotice] = useState(false)
  const [resetDone, setResetDone] = useState(false)
  const [openRouterFreeOnly, setOpenRouterFreeOnly] = useState(true)
  const [openRouterSearch, setOpenRouterSearch] = useState('')
  const [oauthState, setOauthState] = useState<
    | { status: 'idle' }
    | { status: 'connecting' }
    | { status: 'connected' }
    | { status: 'error'; message: string }
  >({ status: 'idle' })
  const handledCodeRef = useRef<string | null>(null)

  useEffect(() => {
    setAiConfig(getStoredAiConfig())
  }, [])

  // Handle OpenRouter OAuth PKCE callback (?code=...)
  useEffect(() => {
    if (!oauthCode || handledCodeRef.current === oauthCode) return
    handledCodeRef.current = oauthCode

    const codeVerifier = consumeStoredPkceVerifier()
    if (!codeVerifier) {
      setOauthState({
        status: 'error',
        message:
          language === 'id'
            ? 'Sesi OAuth OpenRouter sudah kedaluwarsa. Klik "Connect with OpenRouter" lagi untuk memulai ulang.'
            : 'OpenRouter OAuth session expired. Click "Connect with OpenRouter" again to retry.',
      })
      void navigate({ to: '/settings', search: {}, replace: true })
      return
    }

    setOauthState({ status: 'connecting' })

    void exchangeOpenRouterCode({ code: oauthCode, codeVerifier })
      .then(({ key }) => {
        const openRouterPreset = getProviderPreset('openrouter')
        const prev = getStoredAiConfig()
        const nextConfig: AiClientConfig = {
          provider: 'openrouter',
          apiKey: key,
          model:
            prev.provider === 'openrouter' && prev.model.trim()
              ? prev.model.trim()
              : openRouterPreset.defaultModel,
          baseUrl: openRouterPreset.defaultBaseUrl,
        }
        saveStoredAiConfig(nextConfig)
        setAiConfig(nextConfig)
        setOauthState({ status: 'connected' })
      })
      .catch((err: unknown) => {
        setOauthState({
          status: 'error',
          message: extractApiError(err).message,
        })
      })
      .finally(() => {
        void navigate({ to: '/settings', search: {}, replace: true })
      })
  }, [language, navigate, oauthCode, queryClient])

  async function handleConnectOpenRouter() {
    try {
      setOauthState({ status: 'connecting' })
      await startOpenRouterOAuth()
    } catch (err) {
      setOauthState({
        status: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Could not start OpenRouter login.',
      })
    }
  }

  const statusQuery = useQuery({
    queryKey: queryKeys.backendStatus,
    queryFn: fetchBackendStatus,
  })

  const openRouterModelsQuery = useQuery({
    queryKey: queryKeys.openRouterModels,
    queryFn: fetchOpenRouterModels,
    enabled: aiConfig.provider === 'openrouter',
    staleTime: 10 * 60 * 1000,
  })

  const filteredOpenRouterModels = useMemo(() => {
    const all = openRouterModelsQuery.data?.models ?? []
    const q = openRouterSearch.trim().toLowerCase()
    return all
      .filter((m) => {
        if (openRouterFreeOnly && !m.isFree) return false
        if (!q) return true
        return (
          m.id.toLowerCase().includes(q) || m.name.toLowerCase().includes(q)
        )
      })
      .slice(0, 40)
  }, [openRouterFreeOnly, openRouterModelsQuery.data?.models, openRouterSearch])

  const liveFreeCount = useMemo(
    () =>
      (openRouterModelsQuery.data?.models ?? []).filter((m) => m.isFree).length,
    [openRouterModelsQuery.data?.models],
  )

  const testMutation = useMutation({
    mutationFn: () => testAiConnection(aiConfig),
  })

  const currentPreset = getProviderPreset(aiConfig.provider)
  const hasClientKey = hasActiveClientAiConfig(aiConfig)

  function handleProviderChange(nextProvider: AiProviderId) {
    const preset = getProviderPreset(nextProvider)
    setAiConfig((prev) => ({
      ...prev,
      provider: nextProvider,
      model: preset.defaultModel,
      baseUrl: preset.defaultBaseUrl,
    }))
    setSavedNotice(false)
    testMutation.reset()
  }

  function handleSaveAiConfig(e: React.FormEvent) {
    e.preventDefault()
    saveStoredAiConfig({
      provider: aiConfig.provider,
      apiKey: aiConfig.apiKey.trim(),
      model: aiConfig.model.trim() || currentPreset.defaultModel,
      baseUrl: aiConfig.baseUrl.trim() || currentPreset.defaultBaseUrl,
    })
    setSavedNotice(true)
    setTimeout(() => setSavedNotice(false), 3000)
  }

  function handleClearAiConfig() {
    clearStoredAiConfig()
    setAiConfig(getDefaultAiConfig())
    setSavedNotice(false)
    testMutation.reset()
  }

  function handleResetMockData() {
    if (typeof window === 'undefined') return
    try {
      window.localStorage.removeItem('english-practice:mock-store:v1')
      window.localStorage.removeItem('english-practice:simulate-error')
    } catch {
      // Ignore storage errors.
    }
    void queryClient.invalidateQueries()
    setResetDone(true)
    setTimeout(() => setResetDone(false), 3000)
  }

  return (
    <PageFrame>
      <PageHeader
        title="Settings"
        description={
          language === 'id'
            ? 'Atur penyedia AI & API key milikmu sendiri (BYOK), tema warna, dan koneksi database.'
            : 'Configure your own AI provider and API key (BYOK), color theme, and database status.'
        }
      />

      <div className="space-y-12">
        {/* AI Provider (Bring Your Own Key) */}
        <section
          aria-label="AI provider configuration"
          className="space-y-5 border-b border-border pb-10"
        >
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-reading text-2xl font-medium text-foreground">
                {language === 'id'
                  ? 'AI Provider & API Key (BYOK)'
                  : 'AI Provider & API Key (BYOK)'}
              </h2>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-primary">
                <Sparkles className="size-3.5" aria-hidden="true" />
                {hasClientKey
                  ? `${currentPreset.name} · Browser key`
                  : statusQuery.data?.envAiConfigured
                    ? `${statusQuery.data.envAiProvider} · Server env`
                    : language === 'id'
                      ? 'Mode demo offline'
                      : 'Offline demo mode'}
              </span>
            </div>
            <p className="max-w-2xl text-base text-muted-foreground">
              {language === 'id'
                ? 'Pilih penyedia AI apa saja (DeepSeek, Gemini, OpenAI, OpenRouter, Claude, atau Ollama lokal). API key disimpan hanya di localStorage browser-mu dan tidak pernah disimpan ke database atau log server.'
                : 'Use any AI provider (DeepSeek, Gemini, OpenAI, OpenRouter, Claude, or local Ollama). Your API key stays strictly in your browser’s localStorage and is never written to the database or server logs.'}
            </p>
          </div>

          {/* Quick 1-Click Connect with OpenRouter (OAuth PKCE) */}
          <div className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-1">
              <p className="font-reading text-xl font-medium text-foreground">
                {language === 'id'
                  ? 'Hubungkan 1-klik dengan OpenRouter'
                  : 'Quick connect with OpenRouter'}
              </p>
              <p className="max-w-xl text-sm text-muted-foreground">
                {language === 'id'
                  ? 'Login resmi lewat OpenRouter (OAuth PKCE) tanpa perlu copy-paste API key manual — langsung bisa pakai Gemini, DeepSeek, Claude, atau model gratis.'
                  : 'Official OAuth PKCE login — automatically creates a user-controlled key in your browser for Gemini, DeepSeek, Claude, and free models.'}
              </p>
              {oauthState.status === 'connected' ? (
                <p className="pt-1 text-sm font-medium text-primary">
                  {language === 'id'
                    ? 'Berhasil terhubung ke OpenRouter! API key tersimpan aman di browser ini.'
                    : 'Connected to OpenRouter! Your key is saved locally in this browser.'}
                </p>
              ) : null}
              {oauthState.status === 'error' ? (
                <p
                  className="pt-1 text-sm"
                  style={{ color: 'var(--tone-error)' }}
                  role="alert"
                >
                  {oauthState.message}
                </p>
              ) : null}
            </div>
            <Button
              type="button"
              variant="outline"
              disabled={oauthState.status === 'connecting'}
              onClick={() => void handleConnectOpenRouter()}
              className="shrink-0"
            >
              <ExternalLink className="size-4" />
              {oauthState.status === 'connecting'
                ? language === 'id'
                  ? 'Menghubungkan…'
                  : 'Connecting…'
                : 'Connect with OpenRouter'}
            </Button>
          </div>

          <form
            onSubmit={handleSaveAiConfig}
            className="space-y-4 rounded-lg border border-border bg-surface p-5 sm:p-6"
          >
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="ai-provider-select"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Provider
                </label>
                <Select
                  value={aiConfig.provider}
                  onValueChange={(val) =>
                    handleProviderChange(val as AiProviderId)
                  }
                >
                  <SelectTrigger
                    id="ai-provider-select"
                    className="w-full bg-background"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {AI_PROVIDER_PRESETS.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">
                  {language === 'id'
                    ? currentPreset.hint_id
                    : currentPreset.hint_en}
                </p>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="ai-model-input"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Model name
                </label>
                <Input
                  id="ai-model-input"
                  value={aiConfig.model}
                  onChange={(e) => {
                    setAiConfig((prev) => ({ ...prev, model: e.target.value }))
                    setSavedNotice(false)
                  }}
                  placeholder={currentPreset.defaultModel}
                  className="bg-background"
                />
                {aiConfig.provider === 'openrouter' ? (
                  <div className="space-y-2.5 pt-1">
                    <div className="flex flex-wrap gap-1.5">
                      {OPENROUTER_SUGGESTED_MODELS.map((m) => (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setAiConfig((prev) => ({ ...prev, model: m.id }))
                            setSavedNotice(false)
                            testMutation.reset()
                          }}
                          className={cn(
                            'rounded border px-2 py-0.5 text-xs transition-colors',
                            aiConfig.model === m.id
                              ? 'border-primary bg-accent text-foreground'
                              : 'border-border bg-background text-muted-foreground hover:text-foreground',
                          )}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            </div>

            {/* Live OpenRouter Model Catalog (always up-to-date, Free & All) */}
            {aiConfig.provider === 'openrouter' ? (
              <div className="space-y-3 rounded-md border border-border bg-background p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-foreground">
                      {language === 'id'
                        ? 'Katalog model aktif OpenRouter'
                        : 'Live OpenRouter models'}
                    </span>
                    <div className="inline-flex rounded border border-border bg-surface p-0.5 text-xs">
                      <button
                        type="button"
                        onClick={() => setOpenRouterFreeOnly(true)}
                        className={cn(
                          'rounded px-2 py-0.5 font-medium transition-colors',
                          openRouterFreeOnly
                            ? 'bg-primary text-primary-foreground'
                            : 'text-muted-foreground hover:text-foreground',
                        )}
                      >
                        Free{liveFreeCount > 0 ? ` (${liveFreeCount})` : ''}
                      </button>
                      <button
                        type="button"
                        onClick={() => setOpenRouterFreeOnly(false)}
                        className={cn(
                          'rounded px-2 py-0.5 font-medium transition-colors',
                          !openRouterFreeOnly
                            ? 'bg-primary text-primary-foreground'
                            : 'text-muted-foreground hover:text-foreground',
                        )}
                      >
                        All
                      </button>
                    </div>
                  </div>
                  <a
                    href="https://openrouter.ai/collections/free-models"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                  >
                    openrouter.ai/collections/free-models
                    <ExternalLink className="size-3" aria-hidden="true" />
                  </a>
                </div>

                <div className="relative">
                  <Search
                    className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground"
                    aria-hidden="true"
                  />
                  <Input
                    value={openRouterSearch}
                    onChange={(e) => setOpenRouterSearch(e.target.value)}
                    placeholder={
                      language === 'id'
                        ? 'Cari model aktif (mis. gemma, qwen, deepseek, free)…'
                        : 'Filter live models (e.g. gemma, qwen, deepseek, free)…'
                    }
                    className="h-8 bg-surface pl-8 text-xs"
                  />
                </div>

                {openRouterModelsQuery.isLoading ? (
                  <p className="text-xs text-muted-foreground">
                    {language === 'id'
                      ? 'Memuat daftar model aktif dari OpenRouter…'
                      : 'Loading live models from OpenRouter…'}
                  </p>
                ) : openRouterModelsQuery.isError ? (
                  <p className="text-xs text-muted-foreground">
                    {extractApiError(openRouterModelsQuery.error).message}
                  </p>
                ) : filteredOpenRouterModels.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    {language === 'id'
                      ? 'Tidak ada model yang cocok.'
                      : 'No matching models found.'}
                  </p>
                ) : (
                  <div className="max-h-44 space-y-1 overflow-y-auto pr-1">
                    {filteredOpenRouterModels.map((m) => {
                      const active = aiConfig.model === m.id
                      return (
                        <button
                          key={m.id}
                          type="button"
                          onClick={() => {
                            setAiConfig((prev) => ({ ...prev, model: m.id }))
                            setSavedNotice(false)
                            testMutation.reset()
                          }}
                          className={cn(
                            'flex w-full items-center justify-between gap-2 rounded px-2.5 py-1.5 text-left text-xs transition-colors',
                            active
                              ? 'bg-accent font-medium text-foreground'
                              : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground',
                          )}
                        >
                          <span className="min-w-0 truncate">
                            <span className="text-foreground">{m.name}</span>{' '}
                            <span className="font-mono text-[11px] opacity-70">
                              ({m.id})
                            </span>
                          </span>
                          {m.isFree ? (
                            <span className="shrink-0 font-medium text-primary">
                              Free
                            </span>
                          ) : null}
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>
            ) : null}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <label
                  htmlFor="ai-apikey-input"
                  className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground"
                >
                  <KeyRound className="size-3.5" aria-hidden="true" />
                  API Key{' '}
                  {!currentPreset.requiresKey ? '(optional for local)' : ''}
                </label>
                <div className="relative">
                  <Input
                    id="ai-apikey-input"
                    type={showKey ? 'text' : 'password'}
                    autoComplete="off"
                    spellCheck={false}
                    value={aiConfig.apiKey}
                    onChange={(e) => {
                      setAiConfig((prev) => ({
                        ...prev,
                        apiKey: e.target.value,
                      }))
                      setSavedNotice(false)
                    }}
                    placeholder={currentPreset.keyPlaceholder}
                    className="bg-background pr-10"
                  />
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    aria-label={showKey ? 'Hide API key' : 'Show API key'}
                    className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                  >
                    {showKey ? (
                      <EyeOff className="size-4" aria-hidden="true" />
                    ) : (
                      <Eye className="size-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="ai-baseurl-input"
                  className="text-xs font-medium text-muted-foreground"
                >
                  Base URL
                </label>
                <Input
                  id="ai-baseurl-input"
                  type="url"
                  value={aiConfig.baseUrl}
                  onChange={(e) => {
                    setAiConfig((prev) => ({
                      ...prev,
                      baseUrl: e.target.value,
                    }))
                    setSavedNotice(false)
                  }}
                  placeholder={currentPreset.defaultBaseUrl}
                  className="bg-background"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 border-t border-border pt-4">
              <Button type="submit">
                {savedNotice ? (
                  <>
                    <Check className="size-4" />
                    {language === 'id' ? 'Tersimpan' : 'Saved'}
                  </>
                ) : language === 'id' ? (
                  'Simpan konfigurasi AI'
                ) : (
                  'Save AI config'
                )}
              </Button>

              <Button
                type="button"
                variant="outline"
                disabled={testMutation.isPending}
                onClick={() => {
                  saveStoredAiConfig(aiConfig)
                  testMutation.mutate()
                }}
              >
                {testMutation.isPending
                  ? language === 'id'
                    ? 'Menguji koneksi…'
                    : 'Testing…'
                  : language === 'id'
                    ? 'Tes koneksi'
                    : 'Test connection'}
              </Button>

              {aiConfig.apiKey ? (
                <Button
                  type="button"
                  variant="ghost"
                  onClick={handleClearAiConfig}
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-4" />
                  {language === 'id' ? 'Hapus key' : 'Clear key'}
                </Button>
              ) : null}
            </div>

            {testMutation.isSuccess ? (
              <p className="text-sm font-medium text-primary">
                Connected to {testMutation.data.provider} (
                {testMutation.data.model}) — reply: “{testMutation.data.reply}”
              </p>
            ) : null}

            {testMutation.isError ? (
              <p
                className="text-sm"
                style={{ color: 'var(--tone-error)' }}
                role="alert"
              >
                {extractApiError(testMutation.error).message}
              </p>
            ) : null}
          </form>
        </section>

        {/* Light / Dark Mode */}
        <section
          aria-label="Appearance mode"
          className="space-y-4 border-b border-border pb-10"
        >
          <div className="space-y-1">
            <h2 className="font-reading text-2xl font-medium text-foreground">
              Brightness
            </h2>
            <p className="text-base text-muted-foreground">
              Every color theme below adapts automatically to light and dark
              mode.
            </p>
          </div>

          <div
            role="radiogroup"
            aria-label="Light or dark mode"
            className="inline-flex rounded-md border border-border bg-surface p-1"
          >
            <button
              type="button"
              role="radio"
              aria-checked={theme === 'light'}
              onClick={() => setTheme('light')}
              className={cn(
                'inline-flex items-center gap-2 rounded px-4 py-2 text-sm font-medium transition-colors duration-200',
                theme === 'light'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Sun className="size-4" aria-hidden="true" />
              Light
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={theme === 'dark'}
              onClick={() => setTheme('dark')}
              className={cn(
                'inline-flex items-center gap-2 rounded px-4 py-2 text-sm font-medium transition-colors duration-200',
                theme === 'dark'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Moon className="size-4" aria-hidden="true" />
              Dark
            </button>
          </div>
        </section>

        {/* Color Themes */}
        <section
          aria-label="Color theme"
          className="space-y-8 border-b border-border pb-10"
        >
          <div className="space-y-1">
            <h2 className="font-reading text-2xl font-medium text-foreground">
              Color theme
            </h2>
            <p className="text-base text-muted-foreground">
              Choose a warm paper feel or a cool, crisp desk palette. Changes
              apply immediately.
            </p>
          </div>

          {/* Warm Themes */}
          <div className="space-y-3">
            <h3 className="font-sans text-sm font-medium text-muted-foreground">
              Warm themes
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              {WARM_PALETTES.map((item) => (
                <PaletteOption
                  key={item.id}
                  item={item}
                  mode={theme}
                  selected={palette === item.id}
                  onSelect={() => setPalette(item.id)}
                />
              ))}
            </div>
          </div>

          {/* Cool Themes */}
          <div className="space-y-3">
            <h3 className="font-sans text-sm font-medium text-muted-foreground">
              Cool themes
            </h3>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {COOL_PALETTES.map((item) => (
                <PaletteOption
                  key={item.id}
                  item={item}
                  mode={theme}
                  selected={palette === item.id}
                  onSelect={() => setPalette(item.id)}
                />
              ))}
            </div>
          </div>

          {/* Live Reading Preview */}
          <div className="space-y-3 pt-2">
            <p className="text-sm font-medium text-muted-foreground">
              Live reading preview
            </p>
            <div className="rounded-lg border border-border bg-surface p-6">
              <p className="font-reading text-2xl leading-snug text-foreground sm:text-3xl">
                The student{' '}
                <span
                  className="rounded px-1"
                  style={{
                    backgroundColor: 'var(--role-modifier-bg)',
                    borderBottom: '2px solid var(--role-modifier)',
                  }}
                >
                  who studied hard
                </span>{' '}
                passed the exam.
              </p>
              <p className="mt-3 text-base text-muted-foreground">
                {language === 'id'
                  ? 'Pratinjau teks bacaan dan warna peran tata bahasa pada tema aktif.'
                  : 'Preview of reading typography and grammar role tints under your current theme.'}
              </p>
              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-4">
                <RoleLabel label="Subject" role="subject" />
                <RoleLabel label="Predicate" role="predicate" />
                <RoleLabel label="Object" role="object" />
                <RoleLabel label="Modifier" role="modifier" />
              </div>
            </div>
          </div>
        </section>

        {/* Explanation Language */}
        <section
          aria-label="Explanation language"
          className="space-y-4 border-b border-border pb-10"
        >
          <div className="space-y-1">
            <h2 className="font-reading text-2xl font-medium text-foreground">
              Explanation language
            </h2>
            <p className="text-base text-muted-foreground">
              Choose whether AI tutor hints, grammar tree explanations, and
              journal notes are written in Bahasa Indonesia or English.
            </p>
          </div>

          <div
            role="radiogroup"
            aria-label="Tutor explanation language"
            className="inline-flex rounded-md border border-border bg-surface p-1"
          >
            <button
              type="button"
              role="radio"
              aria-checked={language === 'id'}
              onClick={() => setLanguage('id')}
              className={cn(
                'rounded px-4 py-2 text-sm font-medium transition-colors duration-200',
                language === 'id'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              ID · Bahasa Indonesia
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={language === 'en'}
              onClick={() => setLanguage('en')}
              className={cn(
                'rounded px-4 py-2 text-sm font-medium transition-colors duration-200',
                language === 'en'
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              EN · English
            </button>
          </div>
        </section>

        {/* Database & Study Data Status */}
        <section aria-label="Database status" className="space-y-4">
          <div className="space-y-1">
            <h2 className="font-reading text-2xl font-medium text-foreground">
              Database &amp; study data
            </h2>
            <div className="flex items-start gap-2.5 rounded-lg border border-border bg-surface p-4 text-sm">
              <Database
                className={cn(
                  'mt-0.5 size-4 shrink-0',
                  statusQuery.data?.dbConnected
                    ? 'text-primary'
                    : 'text-muted-foreground',
                )}
                aria-hidden="true"
              />
              <div className="space-y-1">
                <p className="font-medium text-foreground">
                  {statusQuery.isLoading
                    ? 'Checking database connection…'
                    : statusQuery.data?.dbConnected &&
                        (!statusQuery.data.authConfigured ||
                          statusQuery.data.signedIn)
                      ? `Synced to PostgreSQL (${statusQuery.data.userEmail ?? statusQuery.data.dbHost ?? 'database'})`
                      : statusQuery.data?.dbConnected &&
                          statusQuery.data.authConfigured &&
                          !statusQuery.data.signedIn
                        ? 'Guest mode — using local browser storage'
                        : 'PostgreSQL not connected — using local browser storage'}
                </p>
                <p className="text-muted-foreground">
                  {statusQuery.data?.dbConnected &&
                  (!statusQuery.data.authConfigured ||
                    statusQuery.data.signedIn)
                    ? 'Learning items, FSRS review states, journal entries, and recurring error patterns are persisted in your private Supabase Postgres account.'
                    : statusQuery.data?.dbConnected &&
                        statusQuery.data.authConfigured &&
                        !statusQuery.data.signedIn
                      ? 'Sign in with email & password to sync your study desk to Supabase PostgreSQL across devices.'
                      : 'Add your Supabase / PostgreSQL DATABASE_URL in .env.local and run `bun run db:push` to persist data in Postgres.'}
                </p>
                {statusQuery.data?.authConfigured &&
                !statusQuery.data.signedIn ? (
                  <div className="pt-1.5">
                    <Button asChild size="sm" variant="outline">
                      <Link to="/login">
                        {language === 'id'
                          ? 'Masuk / Daftar akun'
                          : 'Sign in / Create account'}
                      </Link>
                    </Button>
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          {!statusQuery.data?.dbConnected ? (
            <div className="flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={handleResetMockData}
              >
                <RotateCcw className="size-4" />
                Reset local sample data
              </Button>
              {resetDone ? (
                <span className="text-sm text-primary">
                  Sample data restored.
                </span>
              ) : null}
            </div>
          ) : null}
        </section>
      </div>
    </PageFrame>
  )
}

function PaletteOption({
  item,
  mode,
  selected,
  onSelect,
}: {
  item: ColorPaletteMeta
  mode: 'light' | 'dark'
  selected: boolean
  onSelect: () => void
}) {
  const swatch = mode === 'dark' ? item.swatches.dark : item.swatches.light

  return (
    <button
      type="button"
      role="radio"
      aria-checked={selected}
      onClick={onSelect}
      className={cn(
        'flex flex-col gap-3.5 rounded-lg border p-4 text-left transition-colors duration-200',
        selected
          ? 'border-primary bg-accent/60'
          : 'border-border bg-surface hover:bg-accent/40',
      )}
    >
      <div
        className="flex items-center justify-between rounded-md border p-3"
        style={{
          backgroundColor: swatch.bg,
          borderColor:
            mode === 'dark' ? 'rgba(255,255,255,0.08)' : 'rgba(0,0,0,0.08)',
        }}
        aria-hidden="true"
      >
        <div
          className="flex flex-1 items-center gap-2.5 rounded px-2.5 py-2"
          style={{ backgroundColor: swatch.surface }}
        >
          <span
            className="size-4 shrink-0 rounded-full"
            style={{ backgroundColor: swatch.primary }}
          />
          <div className="min-w-0 flex-1 space-y-1.5">
            <div
              className="h-2 w-3/4 rounded-full opacity-80"
              style={{ backgroundColor: swatch.text }}
            />
            <div
              className="h-1.5 w-1/2 rounded-full opacity-35"
              style={{ backgroundColor: swatch.text }}
            />
          </div>
        </div>
      </div>

      <div className="space-y-1">
        <div className="flex items-center justify-between gap-2">
          <span className="font-reading text-xl font-medium text-foreground">
            {item.name}
          </span>
          {selected ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-primary">
              <Check className="size-3.5" aria-hidden="true" />
              Active
            </span>
          ) : null}
        </div>
        <p className="text-sm leading-relaxed text-muted-foreground">
          {item.subtitle}
        </p>
      </div>
    </button>
  )
}
