import { supabase } from '@/lib/supabase'
import type { Asset, Review, ReviewDecision } from '@/types/domain'

export async function submitReview(input: {
  subject: 'frame' | 'video_render' | 'social_post'
  subjectId: string
  decision: ReviewDecision
  fidelity?: number
  notes?: string
}) {
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('Sign in to review')

  // The trigger on `reviews` writes the decision back to the frame or render,
  // so the queue only ever inserts here. One source of truth, full audit trail.
  const { data, error } = await supabase.from('reviews').insert({
    subject: input.subject,
    subject_id: input.subjectId,
    reviewer_id: user.id,
    decision: input.decision,
    fidelity: input.fidelity ?? null,
    notes: input.notes ?? null,
  }).select().single()

  if (error) throw new Error(error.message)
  return data as Review
}

export async function getReferenceAssets(ids: string[]) {
  if (!ids.length) return []
  const { data, error } = await supabase.from('assets').select('*').in('id', ids)
  if (error) throw new Error(error.message)
  return data as Asset[]
}

export async function listReviews(subject: string, subjectId: string) {
  const { data, error } = await supabase
    .from('reviews')
    .select('*, profiles:reviewer_id(full_name)')
    .eq('subject', subject).eq('subject_id', subjectId)
    .order('created_at', { ascending: false })
  if (error) throw new Error(error.message)
  return data as (Review & { profiles: { full_name: string } | null })[]
}
