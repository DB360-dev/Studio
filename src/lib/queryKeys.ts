/** One place for cache keys, so invalidation never guesses. */
export const qk = {
  session: ['session'] as const,
  profile: (id?: string) => ['profile', id] as const,

  products: (filters?: unknown) => ['products', filters ?? {}] as const,
  product: (id: string) => ['product', id] as const,

  assets: (productId: string) => ['assets', productId] as const,
  presets: ['presets'] as const,

  batches: (productId?: string) => ['batches', productId ?? 'all'] as const,
  batch: (id: string) => ['batch', id] as const,
  frames: (batchId: string) => ['frames', batchId] as const,

  reviewQueue: (filters?: unknown) => ['review-queue', filters ?? {}] as const,
  reviews: (subject: string, id: string) => ['reviews', subject, id] as const,

  renders: (productId?: string) => ['renders', productId ?? 'all'] as const,
  posts: (filters?: unknown) => ['posts', filters ?? {}] as const,

  stats: ['stats'] as const,
}
