import { useState } from 'react'
import { Lock, LockOpen } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Textarea } from '@/components/ui/Field'
import { Panel, PanelBody, PanelHeader } from '@/components/ui/Card'
import { RequireRole } from '@/features/auth/RequireAuth'
import { stamp } from '@/lib/utils'
import { useLockDescriptor, useUnlockDescriptor } from './hooks'
import type { Product } from '@/types/domain'

const TEMPLATE = `Low-top sneaker in white full-grain leather with a perforated toe box.
Navy suede heel counter and matching navy swoosh-free side panel.
Gum rubber outsole with a herringbone tread.
Flat white cotton laces, seven eyelet pairs, silver metal eyelets.
Debossed wordmark on the lateral heel, 12mm tall.
Cream foxing tape with a single stitched seam at the medial arch.`

/**
 * The locked descriptor. Everything downstream quotes this text unchanged, so
 * it is presented as a document of record: monospace, dated, attributed.
 */
export function DescriptorPanel({ product }: { product: Product }) {
  const [draft, setDraft] = useState(product.descriptor ?? '')
  const lock = useLockDescriptor(product.id)
  const unlock = useUnlockDescriptor(product.id)

  if (product.descriptor_locked) {
    return (
      <Panel>
        <PanelHeader
          title="Product descriptor"
          description={`Locked ${stamp(product.locked_at)} — quoted verbatim in every frame.`}
          action={
            <RequireRole roles={['admin']}>
              <Button size="sm" variant="ghost" onClick={() => unlock.mutate()} loading={unlock.isPending}>
                <LockOpen className="h-3.5 w-3.5" /> Unlock
              </Button>
            </RequireRole>
          }
        />
        <PanelBody className="p-0">
          <div className="flex">
            <div className="flex w-9 shrink-0 flex-col items-center border-r border-hairline bg-paper py-3">
              <Lock className="h-3.5 w-3.5 text-faint" strokeWidth={1.75} />
            </div>
            <pre className="flex-1 overflow-x-auto whitespace-pre-wrap p-3 font-mono text-[12px] leading-relaxed text-ink">
              {product.descriptor}
            </pre>
          </div>
        </PanelBody>
      </Panel>
    )
  }

  return (
    <Panel>
      <PanelHeader
        title="Product descriptor"
        description="Describe only what must never change: shape, materials, colour blocking, logo, hardware."
      />
      <PanelBody className="space-y-3">
        <Textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          rows={9}
          placeholder={TEMPLATE}
          className="font-mono text-[12px] leading-relaxed"
        />
        <div className="flex items-center justify-between gap-3">
          <p className="text-meta text-muted">
            Leave out pose, background, lighting and wardrobe — those are randomised per frame.
          </p>
          <RequireRole roles={['editor', 'retoucher']}>
            <Button
              variant="primary" size="sm"
              disabled={draft.trim().length < 40}
              loading={lock.isPending}
              onClick={() => lock.mutate(draft.trim())}
            >
              <Lock className="h-3.5 w-3.5" /> Lock descriptor
            </Button>
          </RequireRole>
        </div>
      </PanelBody>
    </Panel>
  )
}
