import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useEffect } from 'react'
import { qk } from '@/lib/queryKeys'
import { supabase } from '@/lib/supabase'
import { useToast } from '@/components/ui/Toast'
import * as api from './api'

export function usePresets() {
  return useQuery({ queryKey: qk.presets, queryFn: api.listPresets, staleTime: 10 * 60 * 1000 })
}

export function useBatches(productId?: string) {
  return useQuery({ queryKey: qk.batches(productId), queryFn: () => api.listBatches(productId) })
}

export function useBatch(id: string) {
  return useQuery({
    queryKey: qk.batch(id),
    queryFn: () => api.getBatch(id),
    enabled: Boolean(id),
  })
}

export function useFrames(batchId: string) {
  return useQuery({
    queryKey: qk.frames(batchId),
    queryFn: () => api.listFrames(batchId),
    enabled: Boolean(batchId),
  })
}

/**
 * Live frame updates while a batch renders. Realtime replaces polling here:
 * a 24-frame batch would otherwise mean hundreds of wasted requests.
 */
export function useFrameSubscription(batchId: string, active: boolean) {
  const qc = useQueryClient()
  useEffect(() => {
    if (!batchId || !active) return
    const channel = supabase
      .channel(`frames:${batchId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'frames', filter: `batch_id=eq.${batchId}` },
        () => {
          qc.invalidateQueries({ queryKey: qk.frames(batchId) })
          qc.invalidateQueries({ queryKey: qk.batch(batchId) })
        },
      )
      .subscribe()
    return () => { supabase.removeChannel(channel) }
  }, [batchId, active, qc])
}

export function useCreateBatch() {
  const qc = useQueryClient()
  const { notify } = useToast()
  return useMutation({
    mutationFn: api.createBatch,
    onSuccess: (batch) => {
      qc.invalidateQueries({ queryKey: ['batches'] })
      notify(`Batch "${batch.name}" created`)
    },
    onError: (e: Error) => notify(e.message, 'error'),
  })
}

export function useDispatchBatch() {
  const qc = useQueryClient()
  const { notify } = useToast()
  return useMutation({
    mutationFn: api.dispatchBatch,
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['batches'] })
      qc.invalidateQueries({ queryKey: qk.batch(res.batchId) })
      notify(`${res.framesQueued} frames queued`)
    },
    onError: (e: Error) => notify(e.message, 'error'),
  })
}

export function useRetryFrame(batchId: string) {
  const qc = useQueryClient()
  const { notify } = useToast()
  return useMutation({
    mutationFn: api.retryFrame,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.frames(batchId) })
      notify('Frame re-rendered')
    },
    onError: (e: Error) => notify(e.message, 'error'),
  })
}

export function useReviewQueue(productId?: string) {
  return useQuery({
    queryKey: qk.reviewQueue({ productId }),
    queryFn: () => api.listReviewQueue({ productId }),
  })
}
