import { supabase, callFunction } from '@/lib/supabase'
import { randomSeed } from '@/lib/utils'
import type { Batch, Frame, Preset, PresetAxis, FrameWithContext } from '@/types/domain'

export const DEFAULT_MODEL = 'google/gemini-2.5-flash-image-preview'

export async function listPresets() {
  const { data, error } = await supabase
    .from('presets').select('*').order('axis').order('label')
  if (error) throw new Error(error.message)
  return data as Preset[]
}

export async function listBatches(productId?: string) {
  let q = supabase
    .from('batches')
    .select('*, products(id, sku, name)')
    .order('created_at', { ascending: false })
  if (productId) q = q.eq('product_id', productId)

  const { data, error } = await q
  if (error) throw new Error(error.message)
  return data as (Batch & { products: { id: string; sku: string; name: string } })[]
}

export async function getBatch(id: string) {
  const { data, error } = await supabase
    .from('batches').select('*, products(id, sku, name, colorway)').eq('id', id).single()
  if (error) throw new Error(error.message)
  return data as Batch & { products: { id: string; sku: string; name: string; colorway: string | null } }
}

export async function listFrames(batchId: string) {
  const { data, error } = await supabase
    .from('frames').select('*').eq('batch_id', batchId).order('frame_no')
  if (error) throw new Error(error.message)
  return data as Frame[]
}

export async function createBatch(input: {
  productId: string
  name: string
  frameCount: number
  axes: PresetAxis[]
  negativePrompt?: string
  model?: string
  seed?: number
}) {
  const { data: { user } } = await supabase.auth.getUser()
  const { data, error } = await supabase.from('batches').insert({
    product_id: input.productId,
    name: input.name,
    frame_count: input.frameCount,
    axes: input.axes,
    negative_prompt: input.negativePrompt ?? '',
    model: input.model ?? DEFAULT_MODEL,
    base_seed: input.seed ?? randomSeed(),
    created_by: user?.id,
  }).select().single()
  if (error) throw new Error(error.message)
  return data as Batch
}

/**
 * Hands the batch to the edge function, which expands the frames, composes the
 * prompts, moves the product to `generating` and calls n8n. One round trip.
 */
export async function dispatchBatch(batchId: string) {
  return callFunction<{ batchId: string; framesQueued: number }>('dispatch-batch', { batchId })
}

export async function retryFrame(frameId: string) {
  return callFunction<{ frameId: string }>('generate-image', { frameId })
}

export async function cancelBatch(batchId: string) {
  const { error } = await supabase
    .from('batches').update({ status: 'cancelled' }).eq('id', batchId)
  if (error) throw new Error(error.message)
}

/** Frames that have rendered and are waiting on a QA decision. */
export async function listReviewQueue(opts: { productId?: string } = {}) {
  let q = supabase
    .from('frames')
    .select('*, batches(id, name, model, descriptor_snapshot, reference_asset_ids), products(id, sku, name, colorway)')
    .eq('status', 'succeeded')
    .is('decision', null)
    .order('created_at', { ascending: true })
    .limit(60)
  if (opts.productId) q = q.eq('product_id', opts.productId)

  const { data, error } = await q
  if (error) throw new Error(error.message)
  return data as FrameWithContext[]
}
