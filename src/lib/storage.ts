import { supabase } from './supabase'
import { SIGNED_URL_TTL } from './constants'

/**
 * Buckets are private, so every preview needs a signed URL. Signing is a
 * round trip, so results are memoised until shortly before they expire.
 */
const cache = new Map<string, { url: string; expires: number }>()

export async function signedUrl(bucket: string, path: string): Promise<string> {
  const key = `${bucket}/${path}`
  const hit = cache.get(key)
  if (hit && hit.expires > Date.now()) return hit.url

  const { data, error } = await supabase.storage.from(bucket).createSignedUrl(path, SIGNED_URL_TTL)
  if (error || !data) throw new Error(error?.message ?? 'Could not sign URL')

  cache.set(key, { url: data.signedUrl, expires: Date.now() + (SIGNED_URL_TTL - 60) * 1000 })
  return data.signedUrl
}

export async function signedUrls(items: { bucket: string; path: string }[]) {
  const entries = await Promise.all(
    items.map(async (i) => [`${i.bucket}/${i.path}`, await signedUrl(i.bucket, i.path)] as const),
  )
  return Object.fromEntries(entries)
}

export async function uploadAsset(opts: {
  bucket: string
  productId: string
  kind: string
  file: File
}) {
  const ext = opts.file.name.split('.').pop()?.toLowerCase() ?? 'jpg'
  const path = `${opts.productId}/${opts.kind}/${crypto.randomUUID()}.${ext}`

  const { error } = await supabase.storage
    .from(opts.bucket)
    .upload(path, opts.file, { cacheControl: '3600', upsert: false })
  if (error) throw new Error(error.message)

  const dims = await readDimensions(opts.file)
  return { bucket: opts.bucket, path, bytes: opts.file.size, ...dims }
}

function readDimensions(file: File): Promise<{ width: number | null; height: number | null }> {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(file)
    const img = new Image()
    img.onload = () => {
      resolve({ width: img.naturalWidth, height: img.naturalHeight })
      URL.revokeObjectURL(url)
    }
    img.onerror = () => { resolve({ width: null, height: null }); URL.revokeObjectURL(url) }
    img.src = url
  })
}

export async function removeObject(bucket: string, path: string) {
  const { error } = await supabase.storage.from(bucket).remove([path])
  if (error) throw new Error(error.message)
}
