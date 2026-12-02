/**
 * Hooks for the Article 12 audit trail and Concordium RegisterData anchoring.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { auditService } from '@/services/auditService'

export const auditKeys = {
  trail: (limit = 50, offset = 0) => ['audit', 'trail', limit, offset] as const,
}

export function useAuditTrail(limit = 50, offset = 0) {
  return useQuery({
    queryKey: auditKeys.trail(limit, offset),
    queryFn: () => auditService.trail(limit, offset),
  })
}

export function useAnchorPendingAudit() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (limit?: number) => auditService.anchorPending(limit ?? 50),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['audit', 'trail'] })
    },
  })
}
