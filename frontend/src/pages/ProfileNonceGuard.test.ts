import { describe, expect, it } from 'vitest'
import { getActiveVerificationNonce } from './ProfilePage'

describe('ProfilePage verification nonce guard', () => {
  it('reproduces the unhandled TypeError when reading .nonce on undefined request.data', () => {
    // Simulates the exact buggy behavior in ProfilePage:
    // When awaiting wallet, verification.data exists from query, but request.data (mutation) is undefined
    const mockRequestState: { data?: { nonce: string } } = { data: undefined }

    // This reproduces the exact exception reported by Ksschkw:
    // TypeError: Cannot read properties of undefined (reading 'nonce')
    expect(() => {
      // @ts-expect-error - simulating un-guarded property access
      return mockRequestState.data.nonce
    }).toThrow(TypeError)
  })

  it('safely extracts nonce from verification.data when request.data is undefined', () => {
    const requestData = undefined
    const verificationData = { nonce: 'test-nonce-12345678', status: 'pending' }

    const nonce = getActiveVerificationNonce(requestData, verificationData)
    expect(nonce).toBe('test-nonce-12345678')
    expect(nonce?.slice(0, 8)).toBe('test-non')
  })

  it('safely extracts nonce from request.data when present', () => {
    const requestData = { nonce: 'req-nonce-98765432', purpose: 'identity' }
    const verificationData = undefined

    const nonce = getActiveVerificationNonce(requestData, verificationData)
    expect(nonce).toBe('req-nonce-98765432')
  })

  it('returns null and does not throw when both request and verification data are undefined or missing', () => {
    const nonce = getActiveVerificationNonce(undefined, undefined)
    expect(nonce).toBeNull()
    expect(nonce?.slice(0, 8)).toBeUndefined()
  })
})
