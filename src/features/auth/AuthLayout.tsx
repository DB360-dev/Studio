import type { ReactNode } from 'react'

/** Shared frame for the signed-out screens, so they read as one product. */
export function AuthLayout({ title, intro, children, footer }: {
  title: string
  intro: string
  children: ReactNode
  footer?: ReactNode
}) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-paper px-4 py-10">
      <div className="w-full max-w-[360px]">
        <div className="mb-8">
          <div className="mb-5 flex items-end gap-1.5" aria-hidden>
            {['bg-patch-neutral', 'bg-patch-amber', 'bg-patch-blue', 'bg-patch-green', 'bg-patch-red'].map((c) => (
              <span key={c} className={`h-4 w-4 rounded-sm ${c}`} />
            ))}
          </div>
          <h1 className="font-display text-xl font-medium tracking-[-0.02em]">{title}</h1>
          <p className="mt-1 text-[13px] text-muted">{intro}</p>
        </div>

        {children}

        {footer && <div className="mt-6 border-t border-hairline pt-4 text-meta text-muted">{footer}</div>}
      </div>
    </main>
  )
}

export function FormError({ children }: { children: ReactNode }) {
  return (
    <p role="alert" className="border-l-2 border-patch-red bg-patch-red/[0.04] py-2 pl-3 text-[13px] text-ink">
      {children}
    </p>
  )
}
