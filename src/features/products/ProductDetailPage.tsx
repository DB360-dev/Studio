import { Link, useParams } from 'react-router-dom'
import { ArrowLeft, Images } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { ErrorState, Loading } from '@/components/common/EmptyState'
import { Button } from '@/components/ui/Button'
import { Tag } from '@/components/ui/Status'
import { AssetPanel } from '@/features/assets/AssetPanel'
import { BatchList } from '@/features/generation/BatchList'
import { NewBatchButton } from '@/features/generation/NewBatchDialog'
import { useAssets } from '@/features/assets/hooks'
import { DescriptorPanel } from './DescriptorPanel'
import { StageRail } from './StageRail'
import { useProduct } from './hooks'

export default function ProductDetailPage() {
  const { id = '' } = useParams()
  const { data: product, isPending, error, refetch } = useProduct(id)
  const { data: assets = [] } = useAssets(id)

  if (error) return <ErrorState error={error} retry={refetch} />
  if (isPending || !product) return <Loading rows={4} />

  const references = assets.filter((a) => a.is_reference)
  const ready = product.descriptor_locked && references.length > 0

  return (
    <>
      <Link to="/products" className="mb-4 inline-flex items-center gap-1.5 text-meta text-muted transition-colors hover:text-ink">
        <ArrowLeft className="h-3.5 w-3.5" /> All products
      </Link>

      <PageHeader
        eyebrow={product.sku}
        title={product.name}
        description={[product.brand, product.colorway].filter(Boolean).join(' · ') || undefined}
        actions={
          ready ? (
            <NewBatchButton productId={product.id} />
          ) : (
            <Button disabled title="Lock the descriptor and star at least one reference shot">
              <Images className="h-3.5 w-3.5" /> Generate shots
            </Button>
          )
        }
      />

      <div className="mb-6"><StageRail stage={product.stage} /></div>

      {!ready && (
        <p className="mb-6 border-l-2 border-patch-amber bg-patch-amber/[0.04] py-2 pl-3 text-[13px] text-ink">
          Generation needs two things: a locked descriptor
          {product.descriptor_locked ? ' ✓' : ''} and at least one starred reference shot
          {references.length ? ' ✓' : ''}.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          <AssetPanel productId={product.id} />
          <BatchList productId={product.id} />
        </div>

        <div className="space-y-6">
          <DescriptorPanel product={product} />

          <div className="rounded border border-hairline bg-panel p-4">
            <p className="eyebrow mb-2.5">Reference set</p>
            {references.length === 0 ? (
              <p className="text-[13px] text-muted">
                No references starred. Star retouched shots that show the product from different angles.
              </p>
            ) : (
              <ul className="flex flex-wrap gap-1.5">
                {references.map((r) => (
                  <li key={r.id}><Tag>{r.angle ?? r.path.split('/').pop()?.slice(0, 8)}</Tag></li>
                ))}
              </ul>
            )}
            <p className="mt-2.5 text-meta text-faint">
              Three to five angles works best: three-quarter, side, and one detail of the logo.
            </p>
          </div>
        </div>
      </div>
    </>
  )
}
