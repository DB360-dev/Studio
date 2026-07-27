import { useMemo, useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { PageHeader } from '@/components/common/PageHeader'
import { Loading, ErrorState } from '@/components/common/EmptyState'
import { Panel, PanelBody, PanelHeader } from '@/components/ui/Card'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogFooter } from '@/components/ui/Dialog'
import { Fieldset, Input, Select, Textarea } from '@/components/ui/Field'
import { Tag } from '@/components/ui/Status'
import { RequireRole } from '@/features/auth/RequireAuth'
import { supabase } from '@/lib/supabase'
import { qk } from '@/lib/queryKeys'
import { AXIS_LABEL } from '@/lib/constants'
import { groupBy, cn } from '@/lib/utils'
import { useToast } from '@/components/ui/Toast'
import { usePresets } from './hooks'
import type { Preset, PresetAxis } from '@/types/domain'

export default function PresetsPage() {
  const { data, isPending, error, refetch } = usePresets()
  const [adding, setAdding] = useState(false)

  const grouped = useMemo(() => groupBy(data ?? [], (p) => p.axis), [data])

  return (
    <>
      <PageHeader
        eyebrow="Prompt library"
        title="Presets"
        description="The vocabulary the generator draws from. Weight decides how often a line gets picked."
        actions={
          <RequireRole roles={['admin']}>
            <Button variant="primary" onClick={() => setAdding(true)}>
              <Plus className="h-3.5 w-3.5" /> Add preset
            </Button>
          </RequireRole>
        }
      />

      {error ? <ErrorState error={error} retry={refetch} />
        : isPending ? <Loading rows={4} />
        : (
          <div className="grid gap-4 lg:grid-cols-2">
            {(Object.keys(AXIS_LABEL) as PresetAxis[]).map((axis) => (
              <Panel key={axis}>
                <PanelHeader
                  title={AXIS_LABEL[axis]}
                  description={`${(grouped[axis] ?? []).filter((p) => p.active).length} active`}
                />
                <PanelBody className="p-0">
                  <ul>
                    {(grouped[axis] ?? []).map((preset) => (
                      <PresetRow key={preset.id} preset={preset} />
                    ))}
                    {!(grouped[axis] ?? []).length && (
                      <li className="px-4 py-3 text-[13px] text-muted">
                        Nothing here yet. Batches cannot randomise this axis until you add a line.
                      </li>
                    )}
                  </ul>
                </PanelBody>
              </Panel>
            ))}
          </div>
        )}

      <AddPresetDialog open={adding} onClose={() => setAdding(false)} />
    </>
  )
}

function PresetRow({ preset }: { preset: Preset }) {
  const qc = useQueryClient()
  const { notify } = useToast()

  const toggle = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('presets').update({ active: !preset.active }).eq('id', preset.id)
      if (error) throw new Error(error.message)
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.presets }),
    onError: (e: Error) => notify(e.message, 'error'),
  })

  return (
    <li className={cn('border-b border-hairline px-4 py-2.5 last:border-0', !preset.active && 'opacity-50')}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="text-[13px] font-medium text-ink">{preset.label}</p>
        <div className="flex shrink-0 items-center gap-2">
          <Tag>×{preset.weight}</Tag>
          <RequireRole roles={['admin']}>
            <button
              onClick={() => toggle.mutate()}
              className="text-meta text-muted underline underline-offset-2 hover:text-ink"
            >
              {preset.active ? 'Disable' : 'Enable'}
            </button>
          </RequireRole>
        </div>
      </div>
      <p className="mt-0.5 font-mono text-[11px] leading-relaxed text-muted">{preset.fragment}</p>
    </li>
  )
}

function AddPresetDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const qc = useQueryClient()
  const { notify } = useToast()
  const [form, setForm] = useState({ axis: 'pose' as PresetAxis, label: '', fragment: '', weight: 2 })

  const create = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from('presets').insert(form)
      if (error) throw new Error(error.message)
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.presets })
      notify('Preset added')
      setForm({ axis: 'pose', label: '', fragment: '', weight: 2 })
      onClose()
    },
    onError: (e: Error) => notify(e.message, 'error'),
  })

  return (
    <Dialog open={open} onClose={onClose} title="Add preset" description="One line of prompt text for a single axis.">
      <div className="grid gap-4 p-4 sm:grid-cols-2">
        <Fieldset label="Axis">
          <Select value={form.axis} onChange={(e) => setForm((f) => ({ ...f, axis: e.target.value as PresetAxis }))}>
            {(Object.keys(AXIS_LABEL) as PresetAxis[]).map((a) => (
              <option key={a} value={a}>{AXIS_LABEL[a]}</option>
            ))}
          </Select>
        </Fieldset>
        <Fieldset label="Weight" hint="1–10, higher appears more often">
          <Input
            type="number" min={1} max={10} value={form.weight}
            onChange={(e) => setForm((f) => ({ ...f, weight: Number(e.target.value) }))}
          />
        </Fieldset>
        <div className="sm:col-span-2">
          <Fieldset label="Label" hint="Shown in the frame inspector">
            <Input value={form.label} onChange={(e) => setForm((f) => ({ ...f, label: e.target.value }))} placeholder="Mid-stride walk" />
          </Fieldset>
        </div>
        <div className="sm:col-span-2">
          <Fieldset label="Prompt text" hint="Written as an instruction to the model">
            <Textarea
              rows={3} value={form.fragment}
              onChange={(e) => setForm((f) => ({ ...f, fragment: e.target.value }))}
              placeholder="full-body, mid-stride walking toward camera, both shoes clearly visible"
              className="font-mono text-[12px]"
            />
          </Fieldset>
        </div>
      </div>
      <DialogFooter>
        <Button onClick={onClose}>Cancel</Button>
        <Button
          variant="primary" loading={create.isPending}
          disabled={!form.label.trim() || !form.fragment.trim()}
          onClick={() => create.mutate()}
        >
          Add preset
        </Button>
      </DialogFooter>
    </Dialog>
  )
}
