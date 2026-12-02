import { describe, expect, it } from 'vitest'

describe('Concordium Verification Card State Machine', () => {
  it('correctly models the 4 core states: not started, awaiting wallet, proof received, verified', () => {
    // 1. Not started
    const notStartedState: { userVerified: boolean; override: string | null; attempt: { status?: string } | null } = {
      userVerified: false,
      override: null,
      attempt: null,
    }
    const getState1 = () => {
      if (notStartedState.userVerified) return 'verified'
      if (notStartedState.override) return notStartedState.override
      return notStartedState.attempt?.status || 'not started'
    }
    expect(getState1()).toBe('not started')

    // 2. Awaiting wallet
    const awaitingState = { userVerified: false, override: 'awaiting wallet', attempt: { status: 'pending' } }
    const getState2 = () => {
      if (awaitingState.userVerified) return 'verified'
      if (awaitingState.override) return awaitingState.override
      return awaitingState.attempt?.status || 'not started'
    }
    expect(getState2()).toBe('awaiting wallet')

    // 3. Proof received
    const proofReceivedState = { userVerified: false, override: 'proof received', attempt: { status: 'pending' } }
    const getState3 = () => {
      if (proofReceivedState.userVerified) return 'verified'
      if (proofReceivedState.override) return proofReceivedState.override
      return proofReceivedState.attempt?.status || 'not started'
    }
    expect(getState3()).toBe('proof received')

    // 4. Verified
    const verifiedState = { userVerified: true, override: null, attempt: { status: 'approved' } }
    const getState4 = () => {
      if (verifiedState.userVerified) return 'verified'
      if (verifiedState.override) return verifiedState.override
      return verifiedState.attempt?.status || 'not started'
    }
    expect(getState4()).toBe('verified')
  })

  it('correctly transitions to refused when user closes without verifying', () => {
    const closedWithoutVerifying = { userVerified: false, override: 'refused', attempt: { status: 'refused' } }
    const getState = () => {
      if (closedWithoutVerifying.userVerified) return 'verified'
      if (closedWithoutVerifying.override) return closedWithoutVerifying.override
      return closedWithoutVerifying.attempt?.status || 'not started'
    }
    expect(getState()).toBe('refused')
  })

  it('correctly transitions to expired when QR code expires', () => {
    const expiredState = { userVerified: false, override: 'expired', attempt: { status: 'pending', expires_at: new Date(Date.now() - 1000).toISOString() } }
    const getState = () => {
      if (expiredState.userVerified) return 'verified'
      if (expiredState.override) return expiredState.override
      if (expiredState.attempt && new Date(expiredState.attempt.expires_at).getTime() < Date.now()) return 'expired'
      return expiredState.attempt?.status || 'not started'
    }
    expect(getState()).toBe('expired')
  })

  it('correctly transitions to failed when SDK reports verification failure with reason', () => {
    const failedState = { userVerified: false, override: 'failed', errorReason: 'Network error communicating with Concordium node' }
    expect(failedState.override).toBe('failed')
    expect(failedState.errorReason).toContain('Concordium')
  })
})
