import { useEffect, useMemo, useState } from 'react'
import { Check, X, ChevronLeft, ChevronRight } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { EmptyState, ErrorState, Loading } from '@/components/common/EmptyState'
import { AssetImage } from '@/components/common/AssetImage'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Field'
import { Tag } from '@/components/ui/Status'
import { useSession } from '@/features/auth/useSession'
import { useReviewQueue } from '@/features/generation/hooks'
import { AXIS_LABEL } from '@/lib/constants'
import { cn, frameNo, pluralise, seedSlug } from '@/lib/utils'
import { useReferenceAssets, useSubmitReview } from './hooks'
import type { FrameWithContext, PresetAxis } from '@/types/domain'

/**
 * QA compares one generated frame against the reference master. The only
 * question that matters is whether the product survived generation unchanged,
 * so the reference sits beside the frame at all times and fidelity is scored
 * before a decision can be recorded.
 */
export default function ReviewQueuePage() {
  const { can } = useSession()
  const { data: queue = [], isPending, error, refetch } = useReviewQueue()
  const [index, setIndex] = useState(0)

  const frame = queue[index] as FrameWithContext | undefined

  useEffect(() => { if (index >= queue.length) setIndex(Math.max(0, queue.length - 1)) }, [queue.length, index])

  if (error) return <ErrorState error={error} retry={refetch} />

  return (
    <>
      <PageHeader
        eyebrow="Quality control"
        title="Review queue"
        description="Check the product against its reference. Anything that drifts gets rejected."
        actions={
          queue.length > 0 && (
            <div className="flex items-center gap-2">
              <Button size="sm" onClick={() => setIndex((i) => Math.max(0, i - 1))} disabled={index === 0} aria-label="Previous frame">
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <span className="font-mono text-[12px] tabular-nums text-muted">
                {index + 1} / {queue.length}
              </span>
              <Button size="sm" onClick={() => setIndex((i) => Math.min(queue.length - 1, i + 1))} disabled={index >= queue.length - 1} aria-label="Next frame">
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          )
        }
      />

      {isPending ? <Loading rows={4} />
        : !frame ? (
          <EmptyState
            title="Queue is clear"
            body="Every rendered frame has a decision. New frames appear here as batches finish."
          />
        ) : !can('qa') ? (
          <EmptyState
            title="You can look, not decide"
            body="Recording approvals needs the QA role. Ask an admin to change your role if that is wrong."
          />
        ) : (
          <ReviewCard key={frame.id} frame={frame} onDone={() => setIndex((i) => i)} />
        )}
    </>
  )
}

function ReviewCard({ frame, onDone }: { frame: FrameWithContext; onDone: () => void }) {
  const [fidelity, setFidelity] = useState<number | null>(null)
  const [notes, setNotes] = useState('')
  const submit = useSubmitReview()

  const { data: references = [] } = useReferenceAssets(frame.batches.reference_asset_ids ?? [])
  const reference = references[0]

  const decide = useMemo(
    () => (decision: 'approved' | 'rejected') => {
      submit.mutate(
        { subject: 'frame', subjectId: frame.id, decision, fidelity: fidelity ?? undefined, notes: notes.trim() || undefined },
        { onSuccess: onDone },
      )
    },
    [frame.id, fidelity, notes, submit, onDone],
  )

  // Keyboard first: QA works through dozens of frames per sitting.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLInputElement) return
      if (e.key === 'a') decide('approved')
      if (e.key === 'r') decide('rejected')
      if (['1', '2', '3', '4', '5'].includes(e.key)) setFidelity(Number(e.key))
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [decide])

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="grid gap-3 sm:grid-cols-2">
        <figure>
          <figcaption className="eyebrow mb-1.5">Reference master</figcaption>
          <div className="gate aspect-[4/5] overflow-hidden">
            {reference
              ? <AssetImage bucket={reference.bucket} path={reference.path} alt="Reference master" fit="contain" />
              : <div className="flex h-full items-center justify-center text-[13px] text-muted">No reference on file</div>}
          </div>
        </figure>

        <figure>
          <figcaption className="eyebrow mb-1.5">Generated frame {frameNo(frame.frame_no)}</figcaption>
          <div className="gate aspect-[4/5] overflow-hidden">
            <AssetImage bucket={frame.bucket} path={frame.path} alt={`Frame ${frame.frame_no}`} fit="contain" />
          </div>
        </figure>
      </div>

      <aside className="space-y-4 rounded border border-hairline bg-panel p-4">
        <div>
          <p className="font-display text-[15px] font-medium tracking-tight">{frame.products.name}</p>
          <p className="font-mono text-[11px] text-muted">{frame.products.sku}</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            <Tag>{frame.batches.name}</Tag>
            <Tag>{seedSlug(frame.seed)}</Tag>
          </div>
        </div>

        <div>
          <p className="eyebrow mb-1.5">Generated with</p>
          <ul className="space-y-0.5 text-[13px]">
            {Object.entries(frame.axis_choices).map(([axis, choice]) => (
              <li key={axis} className="flex justify-between gap-3">
                <span className="text-muted">{AXIS_LABEL[axis as PresetAxis] ?? axis}</span>
                <span className="text-right text-ink">{choice.label}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <p className="eyebrow mb-1.5">Product fidelity</p>
          <div className="flex gap-1">
            {[1, 2, 3, 4, 5].map((n) => (
              <button
                key={n}
                onClick={() => setFidelity(n)}
                aria-pressed={fidelity === n}
                className={cn(
                  'h-8 flex-1 rounded border font-mono text-[12px] transition-colors',
                  fidelity === n ? 'border-ink bg-ink text-paper' : 'border-hairline text-muted hover:border-rule',
                )}
              >
                {n}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-meta text-faint">
            5 means the shoe is identical to the reference. 1 means it is a different shoe.
          </p>
        </div>

        <div>
          <p className="eyebrow mb-1.5">Notes</p>
          <Textarea
            rows={3} value={notes} onChange={(e) => setNotes(e.target.value)}
            placeholder="Logo is stretched on the lateral side"
          />
        </div>

        <div className="flex gap-2">
          <Button variant="danger" className="flex-1" loading={submit.isPending} onClick={() => decide('rejected')}>
            <X className="h-3.5 w-3.5" /> Reject
          </Button>
          <Button variant="primary" className="flex-1" loading={submit.isPending} onClick={() => decide('approved')}>
            <Check className="h-3.5 w-3.5" /> Approve
          </Button>
        </div>

        <p className="text-meta text-faint">
          Keyboard: <span className="font-mono text-muted">A</span> approve,{' '}
          <span className="font-mono text-muted">R</span> reject,{' '}
          <span className="font-mono text-muted">1–5</span> fidelity.
        </p>

        <p className="border-t border-hairline pt-3 text-meta text-muted">
          {pluralise(frame.batches.reference_asset_ids?.length ?? 0, 'reference')} were sent with this frame.
        </p>
      </aside>
    </div>
  )
}
