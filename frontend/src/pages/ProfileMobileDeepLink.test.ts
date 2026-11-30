/**
 * ProfileMobileDeepLink.test.ts - Tests for mobile Concordium deep linking and Intent URLs.
 * Pure ASCII only.
 */

import { describe, expect, it } from 'vitest'
import {
  buildAndroidIntentUrl,
  buildConcordiumDirectDeepLinkUrl,
  buildIosDeepLinkUrl,
  CONCORDIUM_WALLET_URLS,
} from './ProfilePage'

describe('Profile Mobile Deep Linking & Store URLs', () => {
  const nonce = 'test-nonce-12345678'
  const domain = 'proxid-psi.vercel.app'

  it('provides verified official Concordium store URLs', () => {
    expect(CONCORDIUM_WALLET_URLS.androidPlayStore).toBe(
      'https://play.google.com/store/apps/details?id=com.pioneeringtechventures.wallet',
    )
    expect(CONCORDIUM_WALLET_URLS.iosAppStore).toBe(
      'https://apps.apple.com/us/app/concordium-wallet/id1593386457',
    )
    expect(CONCORDIUM_WALLET_URLS.androidPlayStore).not.toContain('software.concordium.mobilewallet')
    expect(CONCORDIUM_WALLET_URLS.iosAppStore).not.toContain('1552826188')
  })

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

  it('generates direct Concordium custom scheme URL for mobile verification', () => {
    const url = buildConcordiumDirectDeepLinkUrl(nonce, domain)
    expect(url).toBe('concordium://verify?nonce=test-nonce-12345678&domain=proxid-psi.vercel.app')

    const urlWithoutDomain = buildConcordiumDirectDeepLinkUrl(nonce)
    expect(urlWithoutDomain).toBe('concordium://verify?nonce=test-nonce-12345678')
  })
})
