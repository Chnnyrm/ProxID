/**
 * Article 12 audit trail and Concordium RegisterData anchor operations.
 */

import { api } from '@/lib/api'
import type { AuditTrailResponse } from '@/types/api'

export interface AnchorPendingResult {
  anchored: number
  batch_reference: string | null
  explorer_url: string | null
}

export const auditService = {
  /** Retrieve the recent audit trail with Concordium anchor hashes. */
  trail: (limit = 50, offset = 0) =>
    api.get<AuditTrailResponse>(`/audit/trail?limit=${limit}&offset=${offset}`),

  /** Anchor unanchored audit hashes onto Concordium testnet via RegisterData. */
  anchorPending: (limit = 50) =>
    api.post<AnchorPendingResult>(`/audit/anchor-pending?limit=${limit}`),
}
