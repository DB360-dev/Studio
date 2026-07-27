import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { qk } from '@/lib/queryKeys'
import { useToast } from '@/components/ui/Toast'
import * as api from './api'
import type { Product } from '@/types/domain'

export function useProducts(filters: api.ProductFilters) {
  return useQuery({
    queryKey: qk.products(filters),
    queryFn: () => api.listProducts(filters),
  })
}

export function useProduct(id: string) {
  return useQuery({
    queryKey: qk.product(id),
    queryFn: () => api.getProduct(id),
    enabled: Boolean(id),
  })
}

export function useCreateProduct() {
  const qc = useQueryClient()
  const { notify } = useToast()
  return useMutation({
    mutationFn: api.createProduct,
    onSuccess: (product) => {
      qc.invalidateQueries({ queryKey: ['products'] })
      notify(`Added ${product.sku}`)
    },
    onError: (e: Error) => notify(e.message, 'error'),
  })
}

export function useUpdateProduct(id: string) {
  const qc = useQueryClient()
  const { notify } = useToast()
  return useMutation({
    mutationFn: (patch: Partial<Product>) => api.updateProduct(id, patch),
    onSuccess: (product) => {
      qc.setQueryData(qk.product(id), product)
      qc.invalidateQueries({ queryKey: ['products'] })
    },
    onError: (e: Error) => notify(e.message, 'error'),
  })
}

export function useLockDescriptor(id: string) {
  const qc = useQueryClient()
  const { notify } = useToast()
  return useMutation({
    mutationFn: (descriptor: string) => api.lockDescriptor(id, descriptor),
    onSuccess: (product) => {
      qc.setQueryData(qk.product(id), product)
      qc.invalidateQueries({ queryKey: ['products'] })
      notify('Descriptor locked. Generation can start.')
    },
    onError: (e: Error) => notify(e.message, 'error'),
  })
}

export function useUnlockDescriptor(id: string) {
  const qc = useQueryClient()
  const { notify } = useToast()
  return useMutation({
    mutationFn: () => api.unlockDescriptor(id),
    onSuccess: (product) => {
      qc.setQueryData(qk.product(id), product)
      notify('Descriptor unlocked. Existing batches keep their snapshot.')
    },
    onError: (e: Error) => notify(e.message, 'error'),
  })
}
