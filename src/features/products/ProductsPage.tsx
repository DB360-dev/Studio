import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { DataTable, type Column } from '@/components/common/DataTable'
import { EmptyState, ErrorState, Loading } from '@/components/common/EmptyState'
import { Button } from '@/components/ui/Button'
import { Input, Select, Fieldset } from '@/components/ui/Field'
import { Dialog, DialogFooter } from '@/components/ui/Dialog'
import { Status, Tag } from '@/components/ui/Status'
import { RequireRole } from '@/features/auth/RequireAuth'
import { STAGES, STAGE_TONE } from '@/lib/constants'
import { relative } from '@/lib/utils'
import { useCreateProduct, useProducts } from './hooks'
import type { Product, ProductStage } from '@/types/domain'

export default function ProductsPage() {
  const navigate = useNavigate()
  const [search, setSearch] = useState('')
  const [stage, setStage] = useState<ProductStage | 'all'>('all')
  const [adding, setAdding] = useState(false)

  const { data, isPending, error, refetch } = useProducts({ search, stage })

  const columns: Column<Product>[] = [
    {
      key: 'sku', header: 'SKU', width: '150px',
      render: (p) => <span className="font-mono text-[12px] text-ink">{p.sku}</span>,
    },
    {
      key: 'name', header: 'Product',
      render: (p) => (
        <div>
          <p className="font-medium text-ink">{p.name}</p>
          <p className="text-meta text-muted">{[p.brand, p.colorway].filter(Boolean).join(' · ') || '—'}</p>
        </div>
      ),
    },
    {
      key: 'stage', header: 'Stage', width: '140px',
      render: (p) => (
        <Status tone={STAGE_TONE[p.stage]} label={STAGES.find((s) => s.key === p.stage)?.label ?? p.stage} />
      ),
    },
    {
      key: 'lock', header: 'Descriptor', width: '110px',
      render: (p) => <Tag>{p.descriptor_locked ? 'Locked' : 'Open'}</Tag>,
    },
    {
      key: 'updated', header: 'Updated', width: '120px', align: 'right',
      render: (p) => <span className="text-meta text-muted">{relative(p.updated_at)}</span>,
    },
  ]

  return (
    <>
      <PageHeader
        eyebrow="Catalogue"
        title="Products"
        description="Every product carries its own reference set and frozen descriptor."
        actions={
          <RequireRole roles={['editor', 'retoucher']}>
            <Button variant="primary" onClick={() => setAdding(true)}>
              <Plus className="h-3.5 w-3.5" /> Add product
            </Button>
          </RequireRole>
        }
      />

      <div className="mb-4 flex flex-wrap gap-2">
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search SKU, name or brand"
          className="max-w-xs"
        />
        <Select value={stage} onChange={(e) => setStage(e.target.value as ProductStage | 'all')} className="max-w-[180px]">
          <option value="all">All stages</option>
          {STAGES.map((s) => <option key={s.key} value={s.key}>{s.label}</option>)}
        </Select>
      </div>

      {error ? <ErrorState error={error} retry={refetch} />
        : isPending ? <Loading rows={5} />
        : (
          <DataTable
            columns={columns}
            rows={data}
            onRowClick={(p) => navigate(`/products/${p.id}`)}
            empty={
              <EmptyState
                title="No products match"
                body="Clear the filters, or add the product you are about to shoot."
                action={
                  <RequireRole roles={['editor', 'retoucher']}>
                    <Button size="sm" onClick={() => setAdding(true)}>Add product</Button>
                  </RequireRole>
                }
              />
            }
          />
        )}

      <AddProductDialog open={adding} onClose={() => setAdding(false)} />
    </>
  )
}

function AddProductDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate()
  const create = useCreateProduct()
  const [form, setForm] = useState({ sku: '', name: '', brand: '', colorway: '', category: 'footwear' })

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = () => {
    create.mutate(form, {
      onSuccess: (product) => { onClose(); navigate(`/products/${product.id}`) },
    })
  }

  return (
    <Dialog open={open} onClose={onClose} title="Add product" description="You can fill in the descriptor after the shoot.">
      <div className="grid gap-4 p-4 sm:grid-cols-2">
        <Fieldset label="SKU"><Input value={form.sku} onChange={set('sku')} placeholder="AW25-RNR-014" className="font-mono" /></Fieldset>
        <Fieldset label="Category">
          <Select value={form.category} onChange={set('category')}>
            <option value="footwear">Footwear</option>
            <option value="apparel">Apparel</option>
            <option value="accessory">Accessory</option>
          </Select>
        </Fieldset>
        <Fieldset label="Name" hint="As it appears on the line sheet">
          <Input value={form.name} onChange={set('name')} placeholder="Runner Low" />
        </Fieldset>
        <Fieldset label="Brand"><Input value={form.brand} onChange={set('brand')} /></Fieldset>
        <Fieldset label="Colourway"><Input value={form.colorway} onChange={set('colorway')} placeholder="White / Navy / Gum" /></Fieldset>
      </div>
      <DialogFooter>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="primary" loading={create.isPending}
          disabled={!form.sku.trim() || !form.name.trim()}
          onClick={submit}
        >
          Add product
        </Button>
      </DialogFooter>
    </Dialog>
  )
}
