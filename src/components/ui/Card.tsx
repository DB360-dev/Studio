import type { ReactNode } from 'react'
import { cn } from '@/lib/utils'

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return <section className={cn('rounded border border-hairline bg-panel', className)}>{children}</section>
}

export function PanelHeader({ title, action, description }: {
  title: string; description?: string; action?: ReactNode
}) {
  return (
    <header className="flex items-start justify-between gap-4 border-b border-hairline px-4 py-3">
      <div>
        <h2 className="font-display text-[15px] font-medium tracking-tight text-ink">{title}</h2>
        {description && <p className="mt-0.5 text-meta text-muted">{description}</p>}
      </div>
      {action}
    </header>
  )
}

export function PanelBody({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn('p-4', className)}>{children}</div>
}
