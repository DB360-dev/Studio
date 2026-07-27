import type { ReactNode } from 'react'

/** An empty screen is an invitation to act, so it always carries the action. */
export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center border border-dashed border-rule bg-paper/60 px-6 py-14 text-center">
      <div className="hairline-grid mb-4 h-8 w-8 rounded-sm opacity-60" aria-hidden />
      <h3 className="font-display text-[15px] font-medium text-ink">{title}</h3>
      <p className="mt-1.5 max-w-sm text-[13px] text-muted">{body}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function ErrorState({ error, retry }: { error: unknown; retry?: () => void }) {
  const message = error instanceof Error ? error.message : 'Something did not load.'
  return (
    <div className="border border-patch-red/30 bg-patch-red/[0.03] px-4 py-3">
      <p className="eyebrow text-patch-red">Could not load</p>
      <p className="mt-1 text-[13px] text-ink">{message}</p>
      {retry && (
        <button onClick={retry} className="mt-2 text-[13px] font-medium text-ink underline underline-offset-2">
          Try again
        </button>
      )}
    </div>
  )
}

export function Loading({ label = 'Loading', rows = 3 }: { label?: string; rows?: number }) {
  return (
    <div className="space-y-2" role="status" aria-label={label}>
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="h-12 animate-pulse rounded border border-hairline bg-hairline/40" />
      ))}
    </div>
  )
}
