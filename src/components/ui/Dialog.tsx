import { useEffect, useRef, type ReactNode } from 'react'
import { X } from 'lucide-react'
import { cn } from '@/lib/utils'

export function Dialog({ open, onClose, title, description, children, width = 'md' }: {
  open: boolean
  onClose: () => void
  title: string
  description?: string
  children: ReactNode
  width?: 'sm' | 'md' | 'lg' | 'xl'
}) {
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose() }
    document.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    ref.current?.focus()
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open, onClose])

  if (!open) return null

  const widths = { sm: 'max-w-sm', md: 'max-w-lg', lg: 'max-w-2xl', xl: 'max-w-5xl' }

  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto p-4 sm:p-8">
      <button
        className="fixed inset-0 bg-ink/25"
        onClick={onClose}
        aria-label="Close dialog"
        tabIndex={-1}
      />
      <div
        ref={ref}
        tabIndex={-1}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className={cn(
          'relative z-10 w-full rounded border border-rule bg-panel',
          'shadow-[0_1px_2px_rgba(20,20,19,0.06),0_12px_32px_-8px_rgba(20,20,19,0.18)]',
          widths[width],
        )}
      >
        <header className="flex items-start justify-between gap-4 border-b border-hairline px-4 py-3">
          <div>
            <h2 className="font-display text-[15px] font-medium tracking-tight">{title}</h2>
            {description && <p className="mt-0.5 text-meta text-muted">{description}</p>}
          </div>
          <button onClick={onClose} className="rounded p-1 text-faint transition-colors hover:bg-hairline hover:text-ink" aria-label="Close">
            <X className="h-4 w-4" />
          </button>
        </header>
        {children}
      </div>
    </div>
  )
}

export function DialogFooter({ children }: { children: ReactNode }) {
  return <footer className="flex items-center justify-end gap-2 border-t border-hairline px-4 py-3">{children}</footer>
}
