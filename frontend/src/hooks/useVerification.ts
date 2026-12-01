/**
 * Proof of personhood and attributable human consent hooks.
 */

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { verificationService } from '@/services/verificationService'
import type { ConsentRequest } from '@/types/api'

export const verificationKeys = {
  mine: ['verification', 'mine'] as const,
}

/** The latest verification attempt on this account. */
export function useMyVerification(enabled: boolean) {
  return useQuery({
    queryKey: verificationKeys.mine,
    queryFn: () => verificationService.mine(),
    enabled,
  })
}

/** Create a request and get its QR. */
export function useRequestVerification() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (purpose: 'personhood' | 'age_over_18') => verificationService.request(purpose),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: verificationKeys.mine })
    },
  })
}

/** Check whether the person approved, and pick up the badge if they did. */
export function useApproveVerification() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (
      payload:
        | string
        | {
            nonce: string
            status?: 'approved' | 'refused' | 'cancelled'
            reason?: string
            proof_reference?: string
            account_address?: string
          },
    ) => verificationService.approve(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: verificationKeys.mine })
      void queryClient.invalidateQueries({ queryKey: ['users', 'me'] })
      void queryClient.invalidateQueries({ queryKey: ['auth', 'me'] })
      void queryClient.invalidateQueries({ queryKey: ['jobs'] })
    },
  })
}

/** Record attributable human consent tied to the verified Concordium identity. */
export function useRecordConsent() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (payload: ConsentRequest) => verificationService.recordConsent(payload),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ['audit', 'trail'] })
    },
  })
}
