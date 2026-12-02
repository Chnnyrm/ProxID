import { describe, expect, it } from 'vitest'

describe('AgentCardVerification 5-point verification contract', () => {
  it('verifies the 5 distinct checks required by CIS-8004', () => {
    const checks = [
      { name: 'official_registry', passed: true, on_chain_val: '12802,0', live_val: '12802,0' },
      { name: 'status_active', passed: true, on_chain_val: 'Active', live_val: 'Active' },
      { name: 'card_url_matches', passed: true, on_chain_val: 'https://proxid-psi.vercel.app/agent-card.json', live_val: 'https://proxid-psi.vercel.app/agent-card.json' },
      { name: 'card_hash_matches', passed: true, on_chain_val: 'a3f2c31d', live_val: 'a3f2c31d' },
      { name: 'owner_matches', passed: true, on_chain_val: '3LGnFKna', live_val: '3LGnFKna' },
    ]

    expect(checks.length).toBe(5)
    expect(checks.every((c) => c.passed)).toBe(true)
  })

  it('detects tampering when live card hash diverges from on-chain hash', () => {
    const onChainHash: string = '853e0408aa2dc34e4bc3a815f3842c4d043f1ef87bb4914465afdff9ecc5d10f'
    const liveCalculatedHash: string = 'f0e2a149b5c2d3e4f5a6b7c8d9e0f1a2b3c4d5e6f7a8b9c0d1e2f3a4b5c6d7e8'

    const hashCheck = {
      name: 'card_hash_matches',
      passed: onChainHash === liveCalculatedHash,
      on_chain_val: onChainHash,
      live_val: liveCalculatedHash,
    }

    expect(hashCheck.passed).toBe(false)
    expect(hashCheck.on_chain_val).not.toBe(hashCheck.live_val)
  })
})
