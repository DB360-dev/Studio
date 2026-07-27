import { cn } from '@/lib/utils'

type Tone = 'neutral' | 'amber' | 'blue' | 'green' | 'red'

/**
 * Status is shown as a colour-checker patch plus a word — never a glowing
 * pill. The patch is the same square used on a calibration card, which is the
 * vocabulary the retouchers already work in.
 */
const patch: Record<Tone, string> = {
  neutral: 'bg-patch-neutral',
  amber: 'bg-patch-amber',
  blue: 'bg-patch-blue',
  green: 'bg-patch-green',
  red: 'bg-patch-red',
}

export function Status({ tone, label, pulse, className }: {
  tone: Tone; label: string; pulse?: boolean; className?: string
}) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-[13px] text-ink', className)}>
      <span className={cn('h-2 w-2 shrink-0 rounded-sm', patch[tone], pulse && 'animate-pulse')} aria-hidden />
      {label}
    </span>
  )
}

export function Tag({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <span className={cn(
      'inline-flex items-center rounded-sm border border-hairline bg-paper px-1.5 py-0.5',
      'font-mono text-[11px] leading-4 text-muted',
      className,
    )}>
      {children}
    </span>
  )
}
