import { RefreshCw } from 'lucide-react'
import { AssetImage } from '@/components/common/AssetImage'
import { Status } from '@/components/ui/Status'
import { FRAME_TONE } from '@/lib/constants'
import { cn, frameNo, ms, seedSlug } from '@/lib/utils'
import type { Frame } from '@/types/domain'

/**
 * The contact sheet. A batch is a roll of film: numbered frames in a grid, seed
 * slugs printed in the margin, QA marks made directly on the frame. Retouchers
 * already read sheets this way, so the screen borrows the convention rather
 * than inventing a card layout.
 */
export function ContactSheet({ frames, onSelect, onRetry, selectedId }: {
  frames: Frame[]
  onSelect?: (frame: Frame) => void
  onRetry?: (frame: Frame) => void
  selectedId?: string | null
}) {
  return (
    <div className="rounded border border-hairline bg-panel p-3">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {frames.map((frame) => (
          <FrameCell
            key={frame.id}
            frame={frame}
            selected={selectedId === frame.id}
            onSelect={onSelect}
            onRetry={onRetry}
          />
        ))}
      </div>
    </div>
  )
}

function FrameCell({ frame, selected, onSelect, onRetry }: {
  frame: Frame
  selected: boolean
  onSelect?: (f: Frame) => void
  onRetry?: (f: Frame) => void
}) {
  const marked = frame.decision

  return (
    <figure className="group">
      <div
        role={onSelect ? 'button' : undefined}
        tabIndex={onSelect ? 0 : undefined}
        onClick={onSelect ? () => onSelect(frame) : undefined}
        onKeyDown={onSelect ? (e) => e.key === 'Enter' && onSelect(frame) : undefined}
        className={cn(
          'gate relative aspect-[4/5] overflow-hidden transition-colors',
          onSelect && 'cursor-pointer hover:border-rule',
          selected && 'border-ink ring-1 ring-ink',
        )}
      >
        {frame.status === 'succeeded' ? (
          <AssetImage bucket={frame.bucket} path={frame.path} alt={`Frame ${frameNo(frame.frame_no)}`} />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-2 bg-paper px-2 text-center">
            <Status
              tone={FRAME_TONE[frame.status]}
              label={frame.status === 'running' ? 'Rendering' : frame.status}
              pulse={frame.status === 'running'}
            />
            {frame.status === 'failed' && (
              <>
                <p className="line-clamp-3 text-[11px] leading-tight text-muted">{frame.error}</p>
                {onRetry && (
                  <button
                    onClick={(e) => { e.stopPropagation(); onRetry(frame) }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-ink underline underline-offset-2"
                  >
                    <RefreshCw className="h-3 w-3" /> Retry
                  </button>
                )}
              </>
            )}
          </div>
        )}

        {/* QA marks are drawn over the frame, the way a grease pencil would be. */}
        {marked && (
          <span
            aria-label={marked === 'approved' ? 'Approved' : 'Rejected'}
            className={cn(
              'absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-sm text-[11px] font-semibold text-paper',
              marked === 'approved' ? 'bg-patch-green' : marked === 'rejected' ? 'bg-patch-red' : 'bg-patch-amber',
            )}
          >
            {marked === 'approved' ? '✓' : marked === 'rejected' ? '✕' : '!'}
          </span>
        )}
      </div>

      {/* Sheet margin: frame number, seed slug, render time. */}
      <figcaption className="mt-1 flex items-baseline justify-between gap-2 font-mono text-[10px] text-faint">
        <span className="text-muted">{frameNo(frame.frame_no)}</span>
        <span>{seedSlug(frame.seed)}</span>
        <span>{ms(frame.latency_ms)}</span>
      </figcaption>
    </figure>
  )
}
