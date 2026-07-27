import { supabase } from '@/lib/supabase'
import type { Platform, SocialPost } from '@/types/domain'

export async function listPosts() {
  const { data, error } = await supabase
    .from('social_posts')
    .select('*, products(id, sku, name), video_renders(id, name, poster_path, bucket)')
    .order('scheduled_for', { ascending: true, nullsFirst: false })
  if (error) throw new Error(error.message)
  return data as (SocialPost & {
    products: { id: string; sku: string; name: string }
    video_renders: { id: string; name: string; poster_path: string | null; bucket: string | null } | null
  })[]
}

export async function listApprovedRenders() {
  const { data, error } = await supabase
    .from('video_renders')
    .select('id, name, product_id, aspect_ratio, products(sku, name)')
    .eq('status', 'ready').eq('decision', 'approved')
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return data as unknown as {
    id: string; name: string; product_id: string; aspect_ratio: string
    products: { sku: string; name: string }
  }[]
}

/**
 * Scheduling only. The publish itself is n8n's job: it polls for posts whose
 * time has come, pushes to the platform API, and calls back with the result.
 * Keeping tokens out of this app is the point.
 */
export async function schedulePost(input: {
  productId: string
  videoRenderId: string
  platform: Platform
  caption: string
  hashtags: string[]
  scheduledFor: string
}) {
  const { data: { user } } = await supabase.auth.getUser()
  const { data, error } = await supabase.from('social_posts').insert({
    product_id: input.productId,
    video_render_id: input.videoRenderId,
    platform: input.platform,
    caption: input.caption,
    hashtags: input.hashtags,
    scheduled_for: input.scheduledFor,
    status: 'scheduled',
    created_by: user?.id,
  }).select().single()
  if (error) throw new Error(error.message)
  return data as SocialPost
}

export async function cancelPost(id: string) {
  const { error } = await supabase
    .from('social_posts').update({ status: 'draft', scheduled_for: null }).eq('id', id)
  if (error) throw new Error(error.message)
}
