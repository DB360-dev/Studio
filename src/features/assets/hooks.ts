import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '@/lib/queryKeys'
import { useToast } from '@/components/ui/Toast'
import * as api from './api'
import type { Asset, AssetKind } from '@/types/domain'

export function useAssets(productId: string) {
  return useQuery({
    queryKey: qk.assets(productId),
    queryFn: () => api.listAssets(productId),
    enabled: Boolean(productId),
  })
}

export function useAddAssets(productId: string) {
  const qc = useQueryClient()
  const { notify } = useToast()
  return useMutation({
    mutationFn: async ({ files, kind }: { files: File[]; kind: AssetKind }) => {
      const results = await Promise.allSettled(
        files.map((file) => api.addAsset({ productId, kind, file })),
      )
      const failed = results.filter((r) => r.status === 'rejected').length
      if (failed) throw new Error(`${failed} of ${files.length} uploads failed`)
      return results.length
    },
    onSuccess: (count) => {
      qc.invalidateQueries({ queryKey: qk.assets(productId) })
      notify(`Uploaded ${count} ${count === 1 ? 'file' : 'files'}`)
    },
    onError: (e: Error) => notify(e.message, 'error'),
  })
}

export function useToggleReference(productId: string) {
  const qc = useQueryClient()
  const { notify } = useToast()
  return useMutation({
    mutationFn: api.toggleReference,
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.assets(productId) }),
    onError: (e: Error) => notify(e.message, 'error'),
  })
}

export function useDeleteAsset(productId: string) {
  const qc = useQueryClient()
  const { notify } = useToast()
  return useMutation({
    mutationFn: (asset: Asset) => api.deleteAsset(asset),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.assets(productId) })
      notify('Asset removed')
    },
    onError: (e: Error) => notify(e.message, 'error'),
  })
}
