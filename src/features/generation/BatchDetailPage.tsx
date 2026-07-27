import { useMemo, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ArrowLeft } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState, Loading } from '@/components/common/EmptyState'
import { Dialog } from '@/components/ui/Dialog'
import { Status, Tag } from '@/components/ui/Status'
import { AssetImage } from '@/components/common/AssetImage'
import { BATCH_TONE, AXIS_LABEL } from '@/lib/constants'
import { frameNo, ms, relative, seedSlug, stamp } from '@/lib/utils'
import { ContactSheet } from './ContactSheet'
import { useBatch, useFrames, useFrameSubscription, useRetryFrame } from './hooks'
import type { Frame, PresetAxis } from '@/types/domain'

export default function BatchDetailPage() {
  const { id = '' } = useParams()
  const [inspect, setInspect] = useState<Frame | null>(null)

  const { data: batch, isPending, error, refetch } = useBatch(id)
  const { data: frames = [] } = useFrames(id)
  const retry = useRetryFrame(id)

  const live = batch?.status === 'running' || batch?.status === 'queued'
  useFrameSubscription(id, Boolean(live))

  const progress = useMemo(() => {
    const done = frames.filter((f) => f.status === 'succeeded').length
    const failed = frames.filter((f) => f.status === 'failed').length
    return { done, failed, total: frames.length }
  }, [frames])

  if (error) return <ErrorState error={error} retry={refetch} />
  if (isPending || !batch) return <Loading rows={4} />

  return (
    <>
      <Link
        to={`/products/${batch.product_id}`}
        className="mb-4 inline-flex items-center gap-1.5 text-meta text-muted transition-colors hover:text-ink"
      >
        <ArrowLeft className="h-3.5 w-3.5" /> {batch.products.name}
      </Link>

      <PageHeader
        eyebrow={`${batch.products.sku} · Seed ${seedSlug(batch.base_seed)}`}
        title={batch.name}
        actions={
          <div className="flex items-center gap-3">
            <Status tone={BATCH_TONE[batch.status]} label={batch.status} pulse={Boolean(live)} />
            <span className="font-mono text-[12px] tabular-nums text-muted">
              {progress.done}/{progress.total}
              {progress.failed > 0 && <span className="text-patch-red"> · {progress.failed} failed</span>}
            </span>
          </div>
        }
      />

      <div className="mb-6 grid gap-px overflow-hidden rounded border border-hairline bg-hairline sm:grid-cols-4">
        <Meta label="Model" value={batch.model.split('/').pop() ?? batch.model} mono />
        <Meta label="Randomised" value={batch.axes.map((a: PresetAxis) => AXIS_LABEL[a]).join(', ')} />
        <Meta label="Dispatched" value={relative(batch.dispatched_at)} />
        <Meta label="Finished" value={batch.finished_at ? relative(batch.finished_at) : '—'} />
      </div>

      {batch.error && (
        <p className="mb-6 border-l-2 border-patch-red bg-patch-red/[0.04] py-2 pl-3 text-[13px]">{batch.error}</p>
      )}

      {frames.length === 0 ? (
        <Loading label="Waiting for frames" rows={3} />
      ) : (
        <ContactSheet
          frames={frames}
          selectedId={inspect?.id}
          onSelect={setInspect}
          onRetry={(f) => retry.mutate(f.id)}
        />
      )}

      <FrameInspector frame={inspect} descriptor={batch.descriptor_snapshot} onClose={() => setInspect(null)} />
    </>
  )
}

function Meta({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div className="bg-panel px-3 py-2.5">
      <p className="eyebrow mb-1">{label}</p>
      <p className={mono ? 'font-mono text-[12px] text-ink' : 'text-[13px] text-ink'}>{value}</p>
    </div>
  )
}

/** Loupe view: the frame at size, with the exact prompt that produced it. */
function FrameInspector({ frame, descriptor, onClose }: {
  frame: Frame | null; descriptor: string; onClose: () => void
}) {
  if (!frame) return null

  return (
    <Dialog
      open width="xl" onClose={onClose}
      title={`Frame ${frameNo(frame.frame_no)}`}
      description={`Seed ${frame.seed} · ${ms(frame.latency_ms)} · ${stamp(frame.created_at)}`}
    >
      <div className="grid max-h-[70vh] gap-0 overflow-y-auto sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
        <div className="flex items-center justify-center border-r border-hairline bg-paper p-4">
          <div className="gate max-h-[60vh] w-full overflow-hidden">
            <AssetImage bucket={frame.bucket} path={frame.path} alt={`Frame ${frame.frame_no}`} fit="contain" className="max-h-[60vh]" />
          </div>
        </div>

        <div className="space-y-4 p-4">
          <div>
            <p className="eyebrow mb-2">Randomised for this frame</p>
            <ul className="space-y-1">
              {Object.entries(frame.axis_choices).map(([axis, choice]) => (
                <li key={axis} className="flex items-baseline justify-between gap-3 border-b border-hairline pb-1 text-[13px]">
                  <span className="text-muted">{AXIS_LABEL[axis as PresetAxis] ?? axis}</span>
                  <span className="text-right text-ink">{choice.label}</span>
                </li>
              ))}
            </ul>
          </div>

          <div>
            <p className="eyebrow mb-2">Locked descriptor</p>
            <pre className="max-h-40 overflow-y-auto whitespace-pre-wrap rounded border border-hairline bg-paper p-2.5 font-mono text-[11px] leading-relaxed text-muted">
              {descriptor}
            </pre>
          </div>

          <div>
            <p className="eyebrow mb-2">Full prompt sent</p>
            <pre className="max-h-56 overflow-y-auto whitespace-pre-wrap rounded border border-hairline bg-paper p-2.5 font-mono text-[11px] leading-relaxed text-muted">
              {frame.prompt}
            </pre>
          </div>

          {frame.error && (
            <div>
              <p className="eyebrow mb-1 text-patch-red">Error</p>
              <p className="text-[13px] text-ink">{frame.error}</p>
            </div>
          )}

          <div className="flex flex-wrap gap-1.5">
            <Tag>{seedSlug(frame.seed)}</Tag>
            <Tag>{frame.status}</Tag>
            {frame.decision && <Tag>{frame.decision.replace('_', ' ')}</Tag>}
          </div>
        </div>
      </div>
    </Dialog>
  )
}
