import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Images, Shuffle } from 'lucide-react'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogFooter } from '@/components/ui/Dialog'
import { Checkbox, Fieldset, Input, Select, Textarea } from '@/components/ui/Field'
import { RequireRole } from '@/features/auth/RequireAuth'
import { AXIS_LABEL } from '@/lib/constants'
import { randomSeed, seedSlug } from '@/lib/utils'
import { usePresets, useCreateBatch, useDispatchBatch } from './hooks'
import { DEFAULT_MODEL } from './api'
import type { PresetAxis } from '@/types/domain'

const ALL_AXES: PresetAxis[] = ['pose', 'scene', 'wardrobe', 'lighting', 'camera', 'model']

export function NewBatchButton({ productId }: { productId: string }) {
  const [open, setOpen] = useState(false)
  return (
    <RequireRole roles={['editor', 'retoucher']}>
      <Button variant="primary" onClick={() => setOpen(true)}>
        <Images className="h-3.5 w-3.5" /> Generate shots
      </Button>
      <NewBatchDialog productId={productId} open={open} onClose={() => setOpen(false)} />
    </RequireRole>
  )
}

export function NewBatchDialog({ productId, open, onClose }: {
  productId: string; open: boolean; onClose: () => void
}) {
  const navigate = useNavigate()
  const { data: presets = [] } = usePresets()
  const create = useCreateBatch()
  const dispatch = useDispatchBatch()

  const [name, setName] = useState('Campaign set 1')
  const [frameCount, setFrameCount] = useState(12)
  const [seed, setSeed] = useState(randomSeed)
  const [model, setModel] = useState(DEFAULT_MODEL)
  const [negative, setNegative] = useState('')
  const [axes, setAxes] = useState<PresetAxis[]>(['pose', 'scene', 'wardrobe', 'model'])

  const countFor = (axis: PresetAxis) => presets.filter((p) => p.axis === axis && p.active).length
  const unusable = axes.filter((a) => countFor(a) === 0)
  const busy = create.isPending || dispatch.isPending

  const start = () => {
    create.mutate(
      { productId, name, frameCount, axes, negativePrompt: negative, model, seed },
      {
        onSuccess: (batch) => {
          dispatch.mutate(batch.id, {
            onSuccess: () => { onClose(); navigate(`/generation/${batch.id}`) },
          })
        },
      },
    )
  }

  return (
    <Dialog
      open={open} onClose={onClose} width="lg"
      title="Generate model shots"
      description="The product stays fixed. Everything you tick below is randomised per frame."
    >
      <div className="space-y-5 p-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <Fieldset label="Batch name"><Input value={name} onChange={(e) => setName(e.target.value)} /></Fieldset>
          <Fieldset label="Frames" hint="1–64">
            <Input
              type="number" min={1} max={64} value={frameCount}
              onChange={(e) => setFrameCount(Math.min(64, Math.max(1, Number(e.target.value))))}
            />
          </Fieldset>
          <Fieldset label="Seed" hint={seedSlug(seed)}>
            <div className="flex gap-1.5">
              <Input value={seed} onChange={(e) => setSeed(Number(e.target.value) || 0)} className="font-mono" />
              <Button size="md" onClick={() => setSeed(randomSeed())} aria-label="New seed">
                <Shuffle className="h-3.5 w-3.5" />
              </Button>
            </div>
          </Fieldset>
        </div>

        <div>
          <p className="eyebrow mb-2">Randomise</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {ALL_AXES.map((axis) => {
              const n = countFor(axis)
              return (
                <label
                  key={axis}
                  className="flex cursor-pointer items-center justify-between gap-2 rounded border border-hairline px-2.5 py-2 transition-colors hover:border-rule"
                >
                  <Checkbox
                    label={AXIS_LABEL[axis]}
                    checked={axes.includes(axis)}
                    onChange={(e) =>
                      setAxes((a) => (e.target.checked ? [...a, axis] : a.filter((x) => x !== axis)))
                    }
                  />
                  <span className="font-mono text-[11px] text-faint">{n}</span>
                </label>
              )
            })}
          </div>
          {unusable.length > 0 && (
            <p className="mt-2 text-meta text-patch-red">
              No active presets for {unusable.map((a) => AXIS_LABEL[a]).join(', ')}. Add some under Presets first.
            </p>
          )}
        </div>

        <Fieldset label="Model" hint="Served through OpenRouter">
          <Select value={model} onChange={(e) => setModel(e.target.value)}>
            <option value="google/gemini-2.5-flash-image-preview">Gemini 2.5 Flash Image</option>
            <option value="google/gemini-3-pro-image-preview">Gemini 3 Pro Image</option>
            <option value="openai/gpt-image-1">GPT Image 1</option>
            <option value="black-forest-labs/flux-1.1-pro">FLUX 1.1 Pro</option>
          </Select>
        </Fieldset>

        <Fieldset label="Also avoid" hint="Optional, added to the standard exclusions">
          <Textarea
            value={negative} onChange={(e) => setNegative(e.target.value)} rows={2}
            placeholder="crowd in background, visible brand logos on clothing"
          />
        </Fieldset>

        <p className="border-l-2 border-hairline pl-3 text-meta text-muted">
          The locked descriptor and the starred reference shots are attached automatically. Seed{' '}
          <span className="font-mono text-ink">{seed}</span> reproduces this exact set of pose and scene picks.
        </p>
      </div>

      <DialogFooter>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="primary" loading={busy}
          disabled={unusable.length > 0 || axes.length === 0 || !name.trim()}
          onClick={start}
        >
          Generate {frameCount} frames
        </Button>
      </DialogFooter>
    </Dialog>
  )
}
