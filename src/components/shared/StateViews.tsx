import type { ReactNode } from 'react'
import { motion } from 'motion/react'
import { AlertCircle, RotateCcw, Sparkles } from 'lucide-react'
import { Button } from '#/components/ui/button'
import { cn } from '#/lib/utils'

export const DESK_EASE = [0.22, 1, 0.36, 1] as const

export function PageFrame({
  children,
  className,
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: DESK_EASE }}
      className={cn('mx-auto w-full max-w-5xl px-4 py-8 sm:px-8 sm:py-10', className)}
    >
      {children}
    </motion.div>
  )
}

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description: string
  actions?: ReactNode
}) {
  return (
    <header className="mb-8 flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1.5">
        <h1 className="font-reading text-3xl font-medium text-foreground sm:text-4xl">
          {title}
        </h1>
        <p className="max-w-2xl text-base text-muted-foreground">{description}</p>
      </div>
      {actions ? <div className="flex shrink-0 items-center gap-2">{actions}</div> : null}
    </header>
  )
}

export function LoadingState({
  label = 'Loading study notes…',
  lines = 3,
}: {
  label?: string
  lines?: number
}) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="space-y-4 rounded-lg border border-border bg-surface p-6"
    >
      <p className="text-sm text-muted-foreground">{label}</p>
      <div className="space-y-2.5">
        {Array.from({ length: lines }).map((_, idx) => (
          <div
            key={idx}
            className={cn(
              'h-4 rounded bg-muted/80',
              idx === 0 ? 'w-3/4' : idx === lines - 1 ? 'w-1/2' : 'w-full',
            )}
          />
        ))}
      </div>
    </div>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description: string
  action?: ReactNode
}) {
  return (
    <div className="rounded-lg border border-border bg-surface px-6 py-10 text-center">
      <h2 className="font-reading text-2xl font-medium text-foreground">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-base text-muted-foreground">
        {description}
      </p>
      {action ? <div className="mt-6 flex justify-center">{action}</div> : null}
    </div>
  )
}

export function ErrorState({
  message,
  code,
  onRetry,
}: {
  message: string
  code?: string
  onRetry?: () => void
}) {
  return (
    <div
      role="alert"
      className="rounded-lg border border-border bg-surface p-6"
      style={{ borderColor: 'var(--tone-error)' }}
    >
      <div className="flex items-start gap-3">
        <AlertCircle
          className="mt-0.5 size-5 shrink-0"
          style={{ color: 'var(--tone-error)' }}
          aria-hidden="true"
        />
        <div className="min-w-0 flex-1 space-y-2">
          <p className="text-base font-medium text-foreground">
            Something interrupted this request
          </p>
          <p className="text-sm text-muted-foreground">{message}</p>
          {code ? (
            <p className="text-xs text-muted-foreground">Error code: {code}</p>
          ) : null}
          {onRetry ? (
            <div className="pt-1">
              <Button variant="outline" size="sm" onClick={onRetry}>
                <RotateCcw className="size-3.5" />
                Try again
              </Button>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  )
}

export function AiNotice({ language }: { language: 'id' | 'en' }) {
  return (
    <p className="flex items-center gap-1.5 text-sm text-muted-foreground">
      <Sparkles className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
      <span>
        {language === 'id'
          ? 'Teks yang Anda kirim dapat diproses oleh penyedia AI untuk analisis belajar.'
          : 'Submitted text may be processed by an AI provider for learning analysis.'}
      </span>
    </p>
  )
}

export type GrammarRoleKind =
  | 'subject'
  | 'predicate'
  | 'object'
  | 'modifier'
  | 'neutral'

export function inferRoleKind(roleText: string): GrammarRoleKind {
  const lower = roleText.toLowerCase()
  if (lower.includes('subject')) return 'subject'
  if (
    lower.includes('predicate') ||
    lower.includes('verb') ||
    lower.includes('root')
  ) {
    return 'predicate'
  }
  if (lower.includes('object') || lower.includes('complement')) return 'object'
  if (
    lower.includes('modifier') ||
    lower.includes('adjunct') ||
    lower.includes('relative') ||
    lower.includes('adverb') ||
    lower.includes('determiner') ||
    lower.includes('prepos')
  ) {
    return 'modifier'
  }
  return 'neutral'
}

export function getRoleColors(kind: GrammarRoleKind): {
  color: string
  background: string
} {
  switch (kind) {
    case 'subject':
      return {
        color: 'var(--role-subject)',
        background: 'var(--role-subject-bg)',
      }
    case 'predicate':
      return {
        color: 'var(--role-predicate)',
        background: 'var(--role-predicate-bg)',
      }
    case 'object':
      return {
        color: 'var(--role-object)',
        background: 'var(--role-object-bg)',
      }
    case 'modifier':
      return {
        color: 'var(--role-modifier)',
        background: 'var(--role-modifier-bg)',
      }
    default:
      return {
        color: 'var(--role-neutral)',
        background: 'var(--role-neutral-bg)',
      }
  }
}

export function RoleLabel({
  label,
  role,
  className,
}: {
  label: string
  role?: GrammarRoleKind
  className?: string
}) {
  const kind = role ?? inferRoleKind(label)
  const palette = getRoleColors(kind)

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded px-2 py-0.5 text-sm font-medium',
        className,
      )}
      style={{
        color: palette.color,
        backgroundColor: palette.background,
      }}
    >
      <span
        className="size-1.5 shrink-0 rounded-full"
        style={{ backgroundColor: palette.color }}
        aria-hidden="true"
      />
      <span>{label}</span>
    </span>
  )
}
