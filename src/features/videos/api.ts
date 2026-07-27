import { supabase } from '@/lib/supabase'
import type { VideoRender } from '@/types/domain'

export async function listRenders(productId?: string) {
  let q = supabase
    .from('video_renders')
    .select('*, products(id, sku, name)')
    .order('created_at', { ascending: false })
  if (productId) q = q.eq('product_id', productId)

  const { data, error } = await q
  if (error) throw new Error(error.message)
  return data as (VideoRender & { products: { id: string; sku: string; name: string } })[]
}

/**
 * Only approved frames may be sent to the renderer. Enforced here for a clear
 * error message, and again in Postgres so it holds regardless of the client.
 */
export async function createRender(input: {
  productId: string
  name: string
  frameIds: string[]
  template: string
  aspectRatio: string
  durationS: number
}) {
  const { data: frames, error: frameErr } = await supabase
    .from('frames').select('id, decision').in('id', input.frameIds)
  if (frameErr) throw new Error(frameErr.message)

  const unapproved = (frames ?? []).filter((f) => f.decision !== 'approved')
  if (unapproved.length) throw new Error(`${unapproved.length} of the chosen frames are not approved`)

  const { data: { user } } = await supabase.auth.getUser()
  const { data, error } = await supabase.from('video_renders').insert({
    product_id: input.productId,
    name: input.name,
    frame_ids: input.frameIds,
    template: input.template,
    aspect_ratio: input.aspectRatio,
    duration_s: input.durationS,
    created_by: user?.id,
  }).select().single()
  if (error) throw new Error(error.message)

  // n8n picks the render up from the queue and calls back when the file lands.
  return data as VideoRender
}

export async function listApprovedFrames(productId: string) {
  const { data, error } = await supabase
    .from('frames').select('*')
    .eq('product_id', productId).eq('decision', 'approved')
    .order('frame_no')
  if (error) throw new Error(error.message)
  return data
}
