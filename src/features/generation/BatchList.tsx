import { useNavigate } from 'react-router-dom'
import { Panel, PanelHeader } from '@/components/ui/Card'
import { DataTable, type Column } from '@/components/common/DataTable'
import { EmptyState, Loading } from '@/components/common/EmptyState'
import { Status, Tag } from '@/components/ui/Status'
import { BATCH_TONE } from '@/lib/constants'
import { relative, seedSlug } from '@/lib/utils'
import { useBatches } from './hooks'
import type { Batch } from '@/types/domain'

export function BatchList({ productId }: { productId: string }) {
  const navigate = useNavigate()
  const { data, isPending } = useBatches(productId)

  const columns: Column<Batch>[] = [
    { key: 'name', header: 'Batch', render: (b) => <span className="font-medium">{b.name}</span> },
    {
      key: 'status', header: 'Status', width: '130px',
      render: (b) => (
        <Status tone={BATCH_TONE[b.status]} label={b.status} pulse={b.status === 'running'} />
      ),
    },
    {
      key: 'frames', header: 'Frames', width: '80px', align: 'right',
      render: (b) => <span className="font-mono text-[12px]">{b.frame_count}</span>,
    },
    { key: 'seed', header: 'Seed', width: '90px', render: (b) => <Tag>{seedSlug(b.base_seed)}</Tag> },
    {
      key: 'created', header: 'Created', width: '110px', align: 'right',
      render: (b) => <span className="text-meta text-muted">{relative(b.created_at)}</span>,
    },
  ]

  return (
    <Panel>
      <PanelHeader title="Generation batches" description="Each batch reproduces exactly from its seed." />
      <div className="p-4">
        {isPending ? (
          <Loading rows={2} />
        ) : (
          <DataTable
            columns={columns}
            rows={data ?? []}
            onRowClick={(b) => navigate(`/generation/${b.id}`)}
            empty={
              <EmptyState
                title="No batches yet"
                body="Once the descriptor is locked and references are starred, generate your first set."
              />
            }
          />
        )}
      </div>
    </Panel>
  )
}
