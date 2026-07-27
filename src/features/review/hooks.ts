import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useToast } from '@/components/ui/Toast'
import * as api from './api'

export function useSubmitReview() {
  const qc = useQueryClient()
  const { notify } = useToast()
  return useMutation({
    mutationFn: api.submitReview,
    onSuccess: (review) => {
      qc.invalidateQueries({ queryKey: ['review-queue'] })
      qc.invalidateQueries({ queryKey: ['frames'] })
      qc.invalidateQueries({ queryKey: ['renders'] })
      notify(review.decision === 'approved' ? 'Approved' : 'Rejected')
    },
    onError: (e: Error) => notify(e.message, 'error'),
  })
}

export function useReferenceAssets(ids: string[]) {
  return useQuery({
    queryKey: ['reference-assets', ids],
    queryFn: () => api.getReferenceAssets(ids),
    enabled: ids.length > 0,
    staleTime: 10 * 60 * 1000,
  })
}
