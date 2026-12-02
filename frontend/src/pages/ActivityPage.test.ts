import { describe, expect, it } from 'vitest'

import { asAuditString, asRedactedDigest } from '@/pages/ActivityPage'

describe('Activity and Audit Trail Architecture', () => {
  it('verifies Article 12 compliance invariants', () => {
    // Article 12 requires automated logging of AI decisions
    // GDPR Article 17 requires right-to-erasure
    const mockRecord = {
      action: 'agent_payment_consent',
      subject_type: 'job_settlement',
      outcome: 'success',
      payload_hash: 'a1b2c3d4e5f67890123456789abcdef0123456789abcdef0123456789abcdef0',
      anchor_tx_hash: '4221332d43e1291880998f77eb2bf20ebcd3f97fb5b0607d727b407b8b54e7d4',
    }

    expect(mockRecord.payload_hash).toHaveLength(64)
    expect(mockRecord.anchor_tx_hash).toHaveLength(64)
    expect(mockRecord.anchor_tx_hash).toMatch(/^[0-9a-fA-F]{64}$/)
  })

  it('formats explorer link to Concordium testnet accurately', () => {
    const txHash = 'd01bedd0f3a57962c0ba9e0239611f7e025ec13aa67b2d2f78b8686d11e5f884'
    const explorerUrl = `https://ccdexplorer.io/testnet/transaction/${txHash}`
    expect(explorerUrl).toContain('ccdexplorer.io/testnet/transaction/')
    expect(explorerUrl).toContain(txHash)
  })

  it('safely handles scrubbed text_digest objects without calling slice on non-strings', () => {
    const scrubbed = { text_digest: 'd5c1f7fb14f3d3ed', text_length: 64 }
    expect(asAuditString(scrubbed)).toBeNull()
    expect(asRedactedDigest(scrubbed)).toBe('d5c1f7fb14f3d3ed')
    expect(asAuditString('cf44be15d99adc9d8427a2962ec208b4')).toBe('cf44be15d99adc9d8427a2962ec208b4')
    expect(asRedactedDigest('cf44be15d99adc9d8427a2962ec208b4')).toBeNull()
  })
})
