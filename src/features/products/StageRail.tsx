import { STAGES } from '@/lib/constants'
import { cn } from '@/lib/utils'
import type { ProductStage } from '@/types/domain'

/**
 * The stage rail is the one place the pipeline is drawn as a sequence, because
 * here the order genuinely carries meaning: work cannot skip a step.
 */
export function StageRail({ stage }: { stage: ProductStage }) {
  const index = STAGES.findIndex((s) => s.key === stage)

  return (
    <ol className="flex flex-wrap items-stretch gap-px overflow-hidden rounded border border-hairline bg-hairline">
      {STAGES.map((s, i) => {
        const done = i < index
        const current = i === index
        return (
          <li
            key={s.key}
            title={s.hint}
            aria-current={current ? 'step' : undefined}
            className={cn(
              'flex min-w-[92px] flex-1 flex-col justify-center px-2.5 py-2 transition-colors',
              current ? 'bg-ink text-paper' : done ? 'bg-panel text-ink' : 'bg-panel text-faint',
            )}
          >
            <span className={cn('font-mono text-[10px] tabular-nums', current ? 'text-paper/60' : 'text-faint')}>
              {String(i + 1).padStart(2, '0')}
            </span>
            <span className="font-display text-[12px] font-medium leading-tight">{s.label}</span>
          </li>
        )
      })}
    </ol>
  )
}
