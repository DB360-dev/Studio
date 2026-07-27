import { supabase } from '@/lib/supabase'
import { uploadAsset, removeObject } from '@/lib/storage'
import type { Asset, AssetKind } from '@/types/domain'

export async function listAssets(productId: string) {
  const { data, error } = await supabase
    .from('assets').select('*').eq('product_id', productId)
    .order('created_at', { ascending: true })
  if (error) throw new Error(error.message)
  return data as Asset[]
}

export async function addAsset(input: { productId: string; kind: AssetKind; file: File; angle?: string }) {
  const bucket = input.kind === 'raw' ? 'raw' : 'masters'
  const uploaded = await uploadAsset({
    bucket, productId: input.productId, kind: input.kind, file: input.file,
  })

  const { data: { user } } = await supabase.auth.getUser()
  const { data, error } = await supabase.from('assets').insert({
    product_id: input.productId,
    kind: input.kind,
    angle: input.angle ?? null,
    uploaded_by: user?.id,
    ...uploaded,
  }).select().single()

  if (error) {
    await removeObject(bucket, uploaded.path)   // do not leave orphans in storage
    throw new Error(error.message)
  }
  return data as Asset
}

export async function toggleReference(asset: Asset) {
  const { data, error } = await supabase
    .from('assets').update({ is_reference: !asset.is_reference })
    .eq('id', asset.id).select().single()
  if (error) throw new Error(error.message)
  return data as Asset
}

export async function deleteAsset(asset: Asset) {
  const { error } = await supabase.from('assets').delete().eq('id', asset.id)
  if (error) throw new Error(error.message)
  await removeObject(asset.bucket, asset.path)
}
