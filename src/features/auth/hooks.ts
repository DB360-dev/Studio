import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useToast } from '@/components/ui/Toast'
import * as api from './api'
import type { UserRole } from '@/types/domain'

export function useWorkspaceNeedsOwner() {
  return useQuery({
    queryKey: ['workspace-needs-owner'],
    queryFn: api.workspaceNeedsOwner,
    staleTime: 0,
    retry: false,
  })
}

export function useInvitePreview(token: string | null) {
  return useQuery({
    queryKey: ['invite-preview', token],
    queryFn: () => api.previewInvite(token!),
    enabled: Boolean(token),
    retry: false,
  })
}

export function useMembers() {
  return useQuery({ queryKey: ['members'], queryFn: api.listMembers })
}

export function useInvites() {
  return useQuery({ queryKey: ['invites'], queryFn: api.listInvites })
}

export function useCreateInvite() {
  const qc = useQueryClient()
  const { notify } = useToast()
  return useMutation({
    mutationFn: api.createInvite,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invites'] })
      notify('Invite created. Copy the link and send it over.')
    },
    onError: (e: Error) => notify(e.message, 'error'),
  })
}

export function useRevokeInvite() {
  const qc = useQueryClient()
  const { notify } = useToast()
  return useMutation({
    mutationFn: api.revokeInvite,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['invites'] })
      notify('Invite revoked')
    },
    onError: (e: Error) => notify(e.message, 'error'),
  })
}

export function useChangeRole() {
  const qc = useQueryClient()
  const { notify } = useToast()
  return useMutation({
    mutationFn: ({ userId, role }: { userId: string; role: UserRole }) => api.changeRole(userId, role),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['members'] })
      qc.invalidateQueries({ queryKey: ['profile'] })
      notify('Role updated')
    },
    onError: (e: Error) => notify(e.message, 'error'),
  })
}
