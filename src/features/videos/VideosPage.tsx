import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Film, Plus } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { DataTable, type Column } from '@/components/common/DataTable'
import { EmptyState, ErrorState, Loading } from '@/components/common/EmptyState'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogFooter } from '@/components/ui/Dialog'
import { Fieldset, Input, Select } from '@/components/ui/Field'
import { Status, Tag } from '@/components/ui/Status'
import { AssetImage } from '@/components/common/AssetImage'
import { RequireRole } from '@/features/auth/RequireAuth'
import { useProducts } from '@/features/products/hooks'
import { useToast } from '@/components/ui/Toast'
import { qk } from '@/lib/queryKeys'
import { RENDER_TONE } from '@/lib/constants'
import { cn, frameNo, relative } from '@/lib/utils'
import * as api from './api'
import type { Frame, VideoRender } from '@/types/domain'

type Row = VideoRender & { products: { id: string; sku: string; name: string } }

export default function VideosPage() {
  const [creating, setCreating] = useState(false)
  const { data, isPending, error, refetch } = useQuery({
    queryKey: qk.renders(),
    queryFn: () => api.listRenders(),
  })

  const columns: Column<Row>[] = [
    {
      key: 'name', header: 'Render',
      render: (r) => (
        <div>
          <p className="font-medium text-ink">{r.name}</p>
          <p className="font-mono text-[11px] text-muted">{r.products?.sku}</p>
        </div>
      ),
    },
    { key: 'template', header: 'Template', width: '140px', render: (r) => <Tag>{r.template}</Tag> },
    { key: 'ratio', header: 'Ratio', width: '80px', render: (r) => <span className="font-mono text-[12px]">{r.aspect_ratio}</span> },
    {
      key: 'frames', header: 'Frames', width: '80px', align: 'right',
      render: (r) => <span className="font-mono text-[12px]">{r.frame_ids.length}</span>,
    },
    {
      key: 'status', header: 'Status', width: '130px',
      render: (r) => <Status tone={RENDER_TONE[r.status]} label={r.status} pulse={r.status === 'rendering'} />,
    },
    {
      key: 'qa', header: 'QA', width: '110px',
      render: (r) => r.decision ? <Tag>{r.decision.replace('_', ' ')}</Tag> : <span className="text-meta text-faint">Pending</span>,
    },
    {
      key: 'created', header: 'Created', width: '110px', align: 'right',
      render: (r) => <span className="text-meta text-muted">{relative(r.created_at)}</span>,
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Motion"
        title="Videos"
        description="Approved frames are cut into short vertical videos by the render workflow."
        actions={
          <RequireRole roles={['editor', 'retoucher']}>
            <Button variant="primary" onClick={() => setCreating(true)}>
              <Plus className="h-3.5 w-3.5" /> New render
            </Button>
          </RequireRole>
        }
      />

      {error ? <ErrorState error={error} retry={refetch} />
        : isPending ? <Loading rows={4} />
        : (
          <DataTable
            columns={columns}
            rows={data as Row[]}
            empty={
              <EmptyState
                title="No renders yet"
                body="Approve some frames in the review queue, then cut them into a video."
                action={
                  <RequireRole roles={['editor', 'retoucher']}>
                    <Button size="sm" onClick={() => setCreating(true)}><Film className="h-3.5 w-3.5" /> New render</Button>
                  </RequireRole>
                }
              />
            }
          />
        )}

      <NewRenderDialog open={creating} onClose={() => setCreating(false)} />
    </>
  )
}

function NewRenderDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient()
  const { notify } = useToast()
  const { data: products = [] } = useProducts({ stage: 'all' })

  const [productId, setProductId] = useState('')
  const [name, setName] = useState('Launch cut')
  const [template, setTemplate] = useState('walk-cycle')
  const [ratio, setRatio] = useState('9:16')
  const [duration, setDuration] = useState(8)
  const [picked, setPicked] = useState<string[]>([])

  const { data: frames = [] } = useQuery({
    queryKey: ['approved-frames', productId],
    queryFn: () => api.listApprovedFrames(productId) as Promise<Frame[]>,
    enabled: Boolean(productId),
  })

  const create = useMutation({
    mutationFn: () => api.createRender({
      productId, name, frameIds: picked, template, aspectRatio: ratio, durationS: duration,
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['renders'] })
      notify('Render queued')
      setPicked([])
      onClose()
    },
    onError: (e: Error) => notify(e.message, 'error'),
  })

  const toggle = (id: string) =>
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]))

  return (
    <Dialog
      open={open} onClose={onClose} width="lg"
      title="New video render"
      description="Pick the approved frames to cut together, in order."
    >
      <div className="space-y-4 p-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Fieldset label="Product">
            <Select value={productId} onChange={(e) => { setProductId(e.target.value); setPicked([]) }}>
              <option value="">Choose a product</option>
              {products.map((p) => <option key={p.id} value={p.id}>{p.sku} — {p.name}</option>)}
            </Select>
          </Fieldset>
          <Fieldset label="Render name"><Input value={name} onChange={(e) => setName(e.target.value)} /></Fieldset>
          <Fieldset label="Template">
            <Select value={template} onChange={(e) => setTemplate(e.target.value)}>
              <option value="walk-cycle">Walk cycle</option>
              <option value="hero-hold">Hero hold</option>
              <option value="detail-pan">Detail pan</option>
              <option value="quick-cut">Quick cut</option>
            </Select>
          </Fieldset>
          <div className="grid grid-cols-2 gap-3">
            <Fieldset label="Ratio">
              <Select value={ratio} onChange={(e) => setRatio(e.target.value)}>
                <option value="9:16">9:16</option>
                <option value="4:5">4:5</option>
                <option value="1:1">1:1</option>
              </Select>
            </Fieldset>
            <Fieldset label="Seconds">
              <Input type="number" min={3} max={60} value={duration} onChange={(e) => setDuration(Number(e.target.value))} />
            </Fieldset>
          </div>
        </div>

        <div>
          <p className="eyebrow mb-2">Approved frames {picked.length > 0 && <span className="text-ink">· {picked.length} selected</span>}</p>
          {!productId ? (
            <p className="border border-dashed border-rule px-3 py-6 text-center text-[13px] text-muted">
              Choose a product to see its approved frames.
            </p>
          ) : frames.length === 0 ? (
            <p className="border border-dashed border-rule px-3 py-6 text-center text-[13px] text-muted">
              Nothing approved for this product yet.
            </p>
          ) : (
            <ul className="grid max-h-56 grid-cols-4 gap-2 overflow-y-auto sm:grid-cols-6">
              {frames.map((f) => {
                const order = picked.indexOf(f.id)
                return (
                  <li key={f.id}>
                    <button
                      onClick={() => toggle(f.id)}
                      aria-pressed={order > -1}
                      className={cn('gate relative block aspect-[4/5] w-full overflow-hidden', order > -1 && 'border-ink ring-1 ring-ink')}
                    >
                      <AssetImage bucket={f.bucket} path={f.path} alt={`Frame ${f.frame_no}`} />
                      {order > -1 && (
                        <span className="absolute left-1 top-1 flex h-4 w-4 items-center justify-center rounded-sm bg-ink font-mono text-[10px] text-paper">
                          {order + 1}
                        </span>
                      )}
                      <span className="absolute bottom-0 right-0 bg-panel/90 px-1 font-mono text-[9px] text-muted">
                        {frameNo(f.frame_no)}
                      </span>
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </div>

      <DialogFooter>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="primary" loading={create.isPending}
          disabled={!productId || picked.length === 0}
          onClick={() => create.mutate()}
        >
          Queue render
        </Button>
      </DialogFooter>
    </Dialog>
  )
}
