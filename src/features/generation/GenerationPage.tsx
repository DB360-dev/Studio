import { useNavigate } from 'react-router-dom'
import { PageHeader } from '@/components/common/PageHeader'
import { DataTable, type Column } from '@/components/common/DataTable'
import { EmptyState, ErrorState, Loading } from '@/components/common/EmptyState'
import { Status, Tag } from '@/components/ui/Status'
import { BATCH_TONE } from '@/lib/constants'
import { relative, seedSlug } from '@/lib/utils'
import { useBatches } from './hooks'
import type { Batch } from '@/types/domain'

type Row = Batch & { products: { id: string; sku: string; name: string } }

export default function GenerationPage() {
  const navigate = useNavigate()
  const { data, isPending, error, refetch } = useBatches()

  const columns: Column<Row>[] = [
    {
      key: 'product', header: 'Product', render: (b) => (
        <div>
          <p className="font-medium text-ink">{b.products?.name}</p>
          <p className="font-mono text-[11px] text-muted">{b.products?.sku}</p>
        </div>
      ),
    },
    { key: 'name', header: 'Batch', render: (b) => b.name },
    {
      key: 'status', header: 'Status', width: '130px',
      render: (b) => <Status tone={BATCH_TONE[b.status]} label={b.status} pulse={b.status === 'running'} />,
    },
    {
      key: 'frames', header: 'Frames', width: '80px', align: 'right',
      render: (b) => <span className="font-mono text-[12px]">{b.frame_count}</span>,
    },
    { key: 'model', header: 'Model', width: '200px', render: (b) => <Tag>{b.model.split('/').pop()}</Tag> },
    { key: 'seed', header: 'Seed', width: '90px', render: (b) => <Tag>{seedSlug(b.base_seed)}</Tag> },
    {
      key: 'created', header: 'Created', width: '110px', align: 'right',
      render: (b) => <span className="text-meta text-muted">{relative(b.created_at)}</span>,
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Rendering"
        title="Generation"
        description="Every batch that has been sent to the model, newest first."
      />
      {error ? <ErrorState error={error} retry={refetch} />
        : isPending ? <Loading rows={5} />
        : (
          <DataTable
            columns={columns}
            rows={data as Row[]}
            onRowClick={(b) => navigate(`/generation/${b.id}`)}
            empty={
              <EmptyState
                title="Nothing generated yet"
                body="Open a product with a locked descriptor and start a batch."
              />
            }
          />
        )}
    </>
  )
}
