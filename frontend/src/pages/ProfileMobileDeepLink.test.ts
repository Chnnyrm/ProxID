/**
 * ProfileMobileDeepLink.test.ts - Tests for mobile Concordium deep linking and Intent URLs.
 * Pure ASCII only.
 */

import { describe, expect, it } from 'vitest'
import {
  buildAndroidIntentUrl,
  buildIosDeepLinkUrl,
} from './ProfilePage'

describe('Profile Mobile Deep Linking', () => {
  const nonce = 'test-nonce-12345678'
  const domain = 'proxid-psi.vercel.app'

  it('generates standard Android intent URL with package and browser fallback', () => {
    const url = buildAndroidIntentUrl(nonce, domain)

    expect(url).toContain('intent://verify?nonce=test-nonce-12345678&domain=proxid-psi.vercel.app#Intent;')
    expect(url).toContain('scheme=concordiumwallet;')
    expect(url).toContain('package=com.pioneeringtechventures.wallet;')
    expect(url).toContain('S.browser_fallback_url=https%3A%2F%2Fplay.google.com%2Fstore%2Fapps%2Fdetails%3Fid%3Dcom.pioneeringtechventures.wallet;')
    expect(url.endsWith(';end')).toBe(true)
  })

  it('generates Android intent URL safely when domain is omitted', () => {
    const url = buildAndroidIntentUrl(nonce)

    expect(url).toContain('intent://verify?nonce=test-nonce-12345678#Intent;')
    expect(url).toContain('package=com.pioneeringtechventures.wallet;')
    expect(url.endsWith(';end')).toBe(true)
  })

  it('generates iOS deep link URL with concordiumwallet scheme', () => {
    const url = buildIosDeepLinkUrl(nonce, domain)

    expect(url).toBe('concordiumwallet://verify?nonce=test-nonce-12345678&domain=proxid-psi.vercel.app')
  })

  it('generates iOS deep link URL safely when domain is omitted', () => {
    const url = buildIosDeepLinkUrl(nonce)

    expect(url).toBe('concordiumwallet://verify?nonce=test-nonce-12345678')
  })
})
