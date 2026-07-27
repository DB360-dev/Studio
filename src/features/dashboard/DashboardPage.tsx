import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState, Loading } from '@/components/common/EmptyState'
import { Panel, PanelBody, PanelHeader } from '@/components/ui/Card'
import { Status } from '@/components/ui/Status'
import { supabase } from '@/lib/supabase'
import { qk } from '@/lib/queryKeys'
import { STAGES, STAGE_TONE, BATCH_TONE } from '@/lib/constants'
import { relative } from '@/lib/utils'
import { useSession } from '@/features/auth/useSession'
import type { BatchStatus, ProductStage } from '@/types/domain'

async function loadStats() {
  const [products, queue, batches, scheduled] = await Promise.all([
    supabase.from('products').select('stage'),
    supabase.from('frames').select('id', { count: 'exact', head: true }).eq('status', 'succeeded').is('decision', null),
    supabase.from('batches').select('id, name, status, created_at, products(sku, name)').order('created_at', { ascending: false }).limit(6),
    supabase.from('social_posts').select('id', { count: 'exact', head: true }).eq('status', 'scheduled'),
  ])

  const byStage = (products.data ?? []).reduce<Record<string, number>>((acc, p) => {
    acc[p.stage] = (acc[p.stage] ?? 0) + 1
    return acc
  }, {})

  return {
    byStage,
    total: products.data?.length ?? 0,
    awaitingReview: queue.count ?? 0,
    scheduled: scheduled.count ?? 0,
    recentBatches: (batches.data ?? []) as unknown as {
      id: string; name: string; status: BatchStatus; created_at: string
      products: { sku: string; name: string }
    }[],
  }
}

export default function DashboardPage() {
  const { profile } = useSession()
  const { data, isPending, error, refetch } = useQuery({ queryKey: qk.stats, queryFn: loadStats })

  if (error) return <ErrorState error={error} retry={refetch} />
  if (isPending) return <Loading rows={4} />

  const first = profile?.full_name?.split(' ')[0]

  return (
    <>
      <PageHeader
        eyebrow="Today"
        title={first ? `Good to see you, ${first}` : 'Overview'}
        description={`${data.total} products in the catalogue · ${data.awaitingReview} frames waiting on QA · ${data.scheduled} posts scheduled`}
      />

      {/* The funnel is drawn as a bar per stage, so a bottleneck is visible
          without reading a single number. */}
      <Panel className="mb-6">
        <PanelHeader title="Where the work is" description="Products by pipeline stage." />
        <PanelBody>
          <ul className="space-y-2.5">
            {STAGES.map((stage) => {
              const count = data.byStage[stage.key] ?? 0
              const pct = data.total ? (count / data.total) * 100 : 0
              return (
                <li key={stage.key} className="flex items-center gap-3">
                  <span className="w-20 shrink-0 text-[13px] text-muted">{stage.label}</span>
                  <div className="h-4 flex-1 overflow-hidden rounded-sm bg-hairline/60">
                    <div
                      className={`h-full ${count ? barColour(stage.key) : ''}`}
                      style={{ width: `${Math.max(pct, count ? 2 : 0)}%` }}
                    />
                  </div>
                  <span className="w-8 shrink-0 text-right font-mono text-[12px] tabular-nums text-ink">{count}</span>
                </li>
              )
            })}
          </ul>
        </PanelBody>
      </Panel>

      <div className="grid gap-6 lg:grid-cols-2">
        <Panel>
          <PanelHeader
            title="Recent batches"
            action={<Link to="/generation" className="text-meta text-muted underline underline-offset-2 hover:text-ink">All batches</Link>}
          />
          <PanelBody className="p-0">
            {data.recentBatches.length === 0 ? (
              <p className="px-4 py-6 text-[13px] text-muted">Nothing generated yet.</p>
            ) : (
              <ul>
                {data.recentBatches.map((b) => (
                  <li key={b.id} className="border-b border-hairline last:border-0">
                    <Link to={`/generation/${b.id}`} className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-paper">
                      <div className="min-w-0">
                        <p className="truncate text-[13px] font-medium text-ink">{b.name}</p>
                        <p className="font-mono text-[11px] text-muted">{b.products?.sku}</p>
                      </div>
                      <div className="flex shrink-0 items-center gap-3">
                        <Status tone={BATCH_TONE[b.status]} label={b.status} pulse={b.status === 'running'} />
                        <span className="w-16 text-right text-meta text-faint">{relative(b.created_at)}</span>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHeader title="Next steps" description="What this workspace expects from you." />
          <PanelBody className="space-y-3">
            <Step
              to="/review"
              label={`Review ${data.awaitingReview} frames`}
              body="Compare each generated frame against its reference master and record a decision."
              tone={data.awaitingReview > 0 ? 'amber' : 'green'}
            />
            <Step
              to="/videos"
              label="Cut approved frames into video"
              body="Once frames pass QA, group them into a vertical cut for social."
              tone="neutral"
            />
            <Step
              to="/publishing"
              label={`${data.scheduled} posts queued`}
              body="The workflow publishes at the scheduled time and reports back here."
              tone={data.scheduled > 0 ? 'blue' : 'neutral'}
            />
          </PanelBody>
        </Panel>
      </div>
    </>
  )
}

function Step({ to, label, body, tone }: {
  to: string; label: string; body: string; tone: 'neutral' | 'amber' | 'blue' | 'green'
}) {
  return (
    <Link to={to} className="block border-l-2 border-hairline pl-3 transition-colors hover:border-ink">
      <Status tone={tone} label={label} className="font-medium" />
      <p className="mt-0.5 text-[13px] text-muted">{body}</p>
    </Link>
  )
}

function barColour(stage: ProductStage) {
  const tone = STAGE_TONE[stage]
  return {
    neutral: 'bg-patch-neutral', amber: 'bg-patch-amber',
    blue: 'bg-patch-blue', green: 'bg-patch-green', red: 'bg-patch-red',
  }[tone]
}
