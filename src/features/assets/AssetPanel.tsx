import { useRef, useState } from 'react'
import { Upload, Star, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Panel, PanelBody, PanelHeader } from '@/components/ui/Card'
import { AssetImage } from '@/components/common/AssetImage'
import { EmptyState } from '@/components/common/EmptyState'
import { RequireRole } from '@/features/auth/RequireAuth'
import { bytes, cn, pluralise } from '@/lib/utils'
import { useAddAssets, useAssets, useDeleteAsset, useToggleReference } from './hooks'
import type { Asset, AssetKind } from '@/types/domain'

const TABS: { key: AssetKind; label: string; hint: string }[] = [
  { key: 'raw', label: 'Raw shots', hint: 'Straight off the camera, white background' },
  { key: 'retouched', label: 'Retouched', hint: 'Cleaned in Photoshop, smudges removed' },
]

export function AssetPanel({ productId }: { productId: string }) {
  const [tab, setTab] = useState<AssetKind>('raw')
  const { data: assets = [], isPending } = useAssets(productId)
  const add = useAddAssets(productId)
  const toggle = useToggleReference(productId)
  const remove = useDeleteAsset(productId)
  const fileInput = useRef<HTMLInputElement>(null)

  const shown = assets.filter((a) => a.kind === tab)
  const refCount = assets.filter((a) => a.is_reference).length

  const onFiles = (files: FileList | null) => {
    if (files?.length) add.mutate({ files: Array.from(files), kind: tab })
  }

  return (
    <Panel>
      <PanelHeader
        title="Shots"
        description={
          refCount
            ? `${pluralise(refCount, 'reference')} feed the model on every generation.`
            : 'Star retouched shots to use them as generation references.'
        }
        action={
          <RequireRole roles={['editor', 'retoucher']}>
            <Button size="sm" loading={add.isPending} onClick={() => fileInput.current?.click()}>
              <Upload className="h-3.5 w-3.5" /> Upload
            </Button>
          </RequireRole>
        }
      />

      <div className="flex gap-4 border-b border-hairline px-4">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            title={t.hint}
            className={cn(
              '-mb-px border-b-2 py-2 text-[13px] transition-colors',
              tab === t.key ? 'border-ink font-medium text-ink' : 'border-transparent text-muted hover:text-ink',
            )}
          >
            {t.label}
            <span className="ml-1.5 font-mono text-[11px] text-faint">
              {assets.filter((a) => a.kind === t.key).length}
            </span>
          </button>
        ))}
      </div>

      <input
        ref={fileInput} type="file" multiple accept="image/*" className="hidden"
        onChange={(e) => { onFiles(e.target.files); e.target.value = '' }}
      />

      <PanelBody>
        {isPending ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="aspect-square animate-pulse rounded bg-hairline/50" />
            ))}
          </div>
        ) : shown.length === 0 ? (
          <EmptyState
            title={tab === 'raw' ? 'No raw shots yet' : 'Nothing retouched yet'}
            body={
              tab === 'raw'
                ? 'Upload the white-background shots exactly as they came off the camera.'
                : 'Upload the Photoshop exports once the background and product are clean.'
            }
            action={
              <RequireRole roles={['editor', 'retoucher']}>
                <Button size="sm" onClick={() => fileInput.current?.click()}>Upload files</Button>
              </RequireRole>
            }
          />
        ) : (
          <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
            {shown.map((asset) => (
              <AssetTile
                key={asset.id}
                asset={asset}
                onToggle={() => toggle.mutate(asset)}
                onDelete={() => remove.mutate(asset)}
              />
            ))}
          </ul>
        )}
      </PanelBody>
    </Panel>
  )
}

function AssetTile({ asset, onToggle, onDelete }: {
  asset: Asset; onToggle: () => void; onDelete: () => void
}) {
  return (
    <li className={cn('gate group overflow-hidden', asset.is_reference && 'border-ink')}>
      <div className="relative aspect-square bg-paper">
        <AssetImage bucket={asset.bucket} path={asset.path} alt={asset.angle ?? 'Product shot'} />

        <RequireRole roles={['editor', 'retoucher']}>
          <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-1 bg-panel/95 px-1.5 py-1 opacity-0 transition-opacity group-focus-within:opacity-100 group-hover:opacity-100">
            <button
              onClick={onToggle}
              className="flex items-center gap-1 rounded px-1 py-0.5 text-[11px] text-muted hover:text-ink"
              aria-pressed={asset.is_reference}
            >
              <Star className={cn('h-3 w-3', asset.is_reference && 'fill-ink text-ink')} />
              {asset.is_reference ? 'Reference' : 'Use as reference'}
            </button>
            <button onClick={onDelete} className="rounded p-0.5 text-faint hover:text-patch-red" aria-label="Remove shot">
              <Trash2 className="h-3 w-3" />
            </button>
          </div>
        </RequireRole>
      </div>

      <div className="flex items-center justify-between border-t border-hairline px-1.5 py-1">
        <span className="font-mono text-[10px] text-faint">
          {asset.width && asset.height ? `${asset.width}×${asset.height}` : '—'}
        </span>
        <span className="font-mono text-[10px] text-faint">{bytes(asset.bytes)}</span>
      </div>
    </li>
  )
}
