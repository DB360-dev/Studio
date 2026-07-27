import { useQuery } from '@tanstack/react-query'
import { signedUrl } from '@/lib/storage'
import { cn } from '@/lib/utils'

/**
 * Private-bucket image. Signs on demand and caches by path, so a contact sheet
 * of 24 frames signs 24 URLs once and never again for the session.
 */
export function AssetImage({ bucket, path, alt, className, fit = 'cover' }: {
  bucket: string | null
  path: string | null
  alt: string
  className?: string
  fit?: 'cover' | 'contain'
}) {
  const { data, isPending, isError } = useQuery({
    queryKey: ['signed', bucket, path],
    queryFn: () => signedUrl(bucket!, path!),
    enabled: Boolean(bucket && path),
    staleTime: 55 * 60 * 1000,
  })

  if (!bucket || !path) {
    return <div className={cn('hairline-grid bg-paper opacity-50', className)} aria-label="No image" />
  }
  if (isPending) return <div className={cn('animate-pulse bg-hairline/60', className)} aria-hidden />
  if (isError) {
    return (
      <div className={cn('flex items-center justify-center bg-paper text-meta text-faint', className)}>
        Preview unavailable
      </div>
    )
  }

  return (
    <img
      src={data}
      alt={alt}
      loading="lazy"
      decoding="async"
      className={cn(fit === 'cover' ? 'object-cover' : 'object-contain', 'h-full w-full', className)}
    />
  )
}
