import { supabase } from '@/lib/supabase'
import type { Product, ProductStage } from '@/types/domain'

export interface ProductFilters {
  search?: string
  stage?: ProductStage | 'all'
}

export async function listProducts(filters: ProductFilters = {}) {
  let q = supabase.from('products').select('*').order('updated_at', { ascending: false })

  if (filters.stage && filters.stage !== 'all') q = q.eq('stage', filters.stage)
  if (filters.search?.trim()) {
    const term = `%${filters.search.trim()}%`
    q = q.or(`sku.ilike.${term},name.ilike.${term},brand.ilike.${term}`)
  }

  const { data, error } = await q
  if (error) throw new Error(error.message)
  return data as Product[]
}

export async function getProduct(id: string) {
  const { data, error } = await supabase.from('products').select('*').eq('id', id).single()
  if (error) throw new Error(error.message)
  return data as Product
}

export async function createProduct(input: {
  sku: string; name: string; brand?: string; category: string; colorway?: string
}) {
  const { data: { user } } = await supabase.auth.getUser()
  const { data, error } = await supabase
    .from('products')
    .insert({ ...input, created_by: user?.id })
    .select().single()
  if (error) throw new Error(error.message)
  return data as Product
}

export async function updateProduct(id: string, patch: Partial<Product>) {
  const { data, error } = await supabase
    .from('products').update(patch).eq('id', id).select().single()
  if (error) throw new Error(error.message)
  return data as Product
}

/**
 * Freezing the descriptor is the single most consequential action in the app.
 * After this, every generated frame quotes this text verbatim, so drift in the
 * product's appearance can only come from the model, never from the brief.
 */
export async function lockDescriptor(id: string, descriptor: string) {
  const { data: { user } } = await supabase.auth.getUser()
  const { data, error } = await supabase.from('products').update({
    descriptor,
    descriptor_locked: true,
    locked_at: new Date().toISOString(),
    locked_by: user?.id,
    stage: 'ready',
  }).eq('id', id).select().single()
  if (error) throw new Error(error.message)

  await supabase.from('events').insert({
    entity: 'product', entity_id: id, action: 'descriptor_locked',
    payload: { length: descriptor.length }, actor_id: user?.id,
  })
  return data as Product
}

export async function unlockDescriptor(id: string) {
  const { data, error } = await supabase.from('products').update({
    descriptor_locked: false, locked_at: null, locked_by: null, stage: 'retouching',
  }).eq('id', id).select().single()
  if (error) throw new Error(error.message)
  return data as Product
}
