import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CalendarClock, Send } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { DataTable, type Column } from '@/components/common/DataTable'
import { EmptyState, ErrorState, Loading } from '@/components/common/EmptyState'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogFooter } from '@/components/ui/Dialog'
import { Fieldset, Input, Select, Textarea } from '@/components/ui/Field'
import { Status, Tag } from '@/components/ui/Status'
import { RequireRole } from '@/features/auth/RequireAuth'
import { useToast } from '@/components/ui/Toast'
import { qk } from '@/lib/queryKeys'
import { PLATFORM_LABEL, POST_TONE } from '@/lib/constants'
import { stamp } from '@/lib/utils'
import * as api from './api'
import type { Platform, SocialPost } from '@/types/domain'

type Row = SocialPost & { products: { sku: string; name: string } }

export default function PublishingPage() {
  const [scheduling, setScheduling] = useState(false)
  const qc = useQueryClient()
  const { notify } = useToast()

  const { data, isPending, error, refetch } = useQuery({ queryKey: qk.posts(), queryFn: api.listPosts })

  const cancel = useMutation({
    mutationFn: api.cancelPost,
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['posts'] }); notify('Moved back to draft') },
    onError: (e: Error) => notify(e.message, 'error'),
  })

  const columns: Column<Row>[] = [
    {
      key: 'product', header: 'Product',
      render: (p) => (
        <div>
          <p className="font-medium text-ink">{p.products?.name}</p>
          <p className="font-mono text-[11px] text-muted">{p.products?.sku}</p>
        </div>
      ),
    },
    { key: 'platform', header: 'Platform', width: '140px', render: (p) => <Tag>{PLATFORM_LABEL[p.platform]}</Tag> },
    {
      key: 'caption', header: 'Caption',
      render: (p) => <p className="line-clamp-2 max-w-md text-[13px] text-muted">{p.caption || '—'}</p>,
    },
    {
      key: 'when', header: 'Goes out', width: '170px',
      render: (p) => <span className="text-meta text-muted">{stamp(p.scheduled_for)}</span>,
    },
    {
      key: 'status', header: 'Status', width: '130px',
      render: (p) => <Status tone={POST_TONE[p.status]} label={p.status} pulse={p.status === 'publishing'} />,
    },
    {
      key: 'action', header: '', width: '90px', align: 'right',
      render: (p) =>
        p.status === 'scheduled' ? (
          <RequireRole roles={['publisher']}>
            <button onClick={() => cancel.mutate(p.id)} className="text-meta text-muted underline underline-offset-2 hover:text-ink">
              Unschedule
            </button>
          </RequireRole>
        ) : null,
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Distribution"
        title="Publishing"
        description="Only QA-approved videos can be scheduled. The workflow posts them at the set time."
        actions={
          <RequireRole roles={['publisher']}>
            <Button variant="primary" onClick={() => setScheduling(true)}>
              <CalendarClock className="h-3.5 w-3.5" /> Schedule post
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
                title="Nothing scheduled"
                body="Approve a video render, then schedule it to the platforms you post on."
                action={
                  <RequireRole roles={['publisher']}>
                    <Button size="sm" onClick={() => setScheduling(true)}><Send className="h-3.5 w-3.5" /> Schedule post</Button>
                  </RequireRole>
                }
              />
            }
          />
        )}

      <ScheduleDialog open={scheduling} onClose={() => setScheduling(false)} />
    </>
  )
}

function ScheduleDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient()
  const { notify } = useToast()
  const { data: renders = [] } = useQuery({ queryKey: ['approved-renders'], queryFn: api.listApprovedRenders })

  const [renderId, setRenderId] = useState('')
  const [platform, setPlatform] = useState<Platform>('instagram')
  const [caption, setCaption] = useState('')
  const [hashtags, setHashtags] = useState('')
  const [when, setWhen] = useState('')

  const chosen = renders.find((r) => r.id === renderId)

  const schedule = useMutation({
    mutationFn: () => api.schedulePost({
      productId: chosen!.product_id,
      videoRenderId: renderId,
      platform,
      caption,
      hashtags: hashtags.split(/[\s,]+/).filter(Boolean).map((h) => h.replace(/^#/, '')),
      scheduledFor: new Date(when).toISOString(),
    }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['posts'] })
      notify('Post scheduled')
      onClose()
    },
    onError: (e: Error) => notify(e.message, 'error'),
  })

  return (
    <Dialog
      open={open} onClose={onClose}
      title="Schedule post"
      description="Approved renders only — anything else is rejected by the database."
    >
      <div className="space-y-4 p-4">
        <Fieldset label="Video" hint={`${renders.length} approved`}>
          <Select value={renderId} onChange={(e) => setRenderId(e.target.value)}>
            <option value="">Choose a render</option>
            {renders.map((r) => (
              <option key={r.id} value={r.id}>{r.products?.sku} — {r.name} ({r.aspect_ratio})</option>
            ))}
          </Select>
        </Fieldset>

        <div className="grid gap-4 sm:grid-cols-2">
          <Fieldset label="Platform">
            <Select value={platform} onChange={(e) => setPlatform(e.target.value as Platform)}>
              {(Object.keys(PLATFORM_LABEL) as Platform[]).map((p) => (
                <option key={p} value={p}>{PLATFORM_LABEL[p]}</option>
              ))}
            </Select>
          </Fieldset>
          <Fieldset label="Goes out" hint="Your local time">
            <Input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
          </Fieldset>
        </div>

        <Fieldset label="Caption" hint={`${caption.length} characters`}>
          <Textarea rows={3} value={caption} onChange={(e) => setCaption(e.target.value)} />
        </Fieldset>

        <Fieldset label="Hashtags" hint="Space or comma separated">
          <Input value={hashtags} onChange={(e) => setHashtags(e.target.value)} placeholder="newseason sneakers streetwear" />
        </Fieldset>
      </div>

      <DialogFooter>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="primary" loading={schedule.isPending}
          disabled={!renderId || !when}
          onClick={() => schedule.mutate()}
        >
          Schedule post
        </Button>
      </DialogFooter>
    </Dialog>
  )
}
