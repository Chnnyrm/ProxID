import { describe, expect, it } from 'vitest'
import { calculateCardPlacement } from './tourPlacement'

describe('calculateCardPlacement', () => {
  it('places card below target when ample space exists below', () => {
    // Target near top-center of a 1440x900 viewport
    const target = {
      left: 600,
      top: 100,
      right: 700,
      bottom: 150,
      width: 100,
      height: 50,
    } as DOMRect

    const result = calculateCardPlacement(target, 1440, 900, false)
    expect(result.arrowDirection).toBe('up')
    expect(result.cardTop).toBeGreaterThanOrEqual(target.bottom + 36)
    expect(result.arrowStyle.top).toBe(-42)
    expect(result.cardLeft).toBeGreaterThanOrEqual(12)
    expect(result.cardLeft + result.cardWidth).toBeLessThanOrEqual(1440 - 12)
  })

  it('places card above target with arrow clearance when space exists above', () => {
    // Target near bottom of viewport
    const target = {
      left: 600,
      top: 750,
      right: 700,
      bottom: 800,
      width: 100,
      height: 50,
    } as DOMRect

    const result = calculateCardPlacement(target, 1440, 900, false)
    expect(result.arrowDirection).toBe('down')
    expect(result.cardBottom).toBeDefined()
    expect(900 - (result.cardBottom ?? 0)).toBeLessThanOrEqual(target.top - 36)
    expect(result.arrowStyle.bottom).toBe(-42)
    expect(result.cardLeft).toBeGreaterThanOrEqual(12)
    expect(result.cardLeft + result.cardWidth).toBeLessThanOrEqual(1440 - 12)
  })

  it('places card to the left or right when vertical space is restricted', () => {
    // Tall target taking up vertical center
    const target = {
      left: 800,
      top: 100,
      right: 900,
      bottom: 800,
      width: 100,
      height: 700,
    } as DOMRect

    const result = calculateCardPlacement(target, 1440, 900, false)
    // Space on right is 540, which fits card. Arrow on card points left towards target.
    expect(result.arrowDirection).toBe('left')
    expect(result.cardLeft).toBeGreaterThanOrEqual(target.right)
  })

  it('guarantees bounds clamping on a small mobile viewport (390x844)', () => {
    const target = {
      left: 20,
      top: 50,
      right: 370,
      bottom: 120,
      width: 350,
      height: 70,
    } as DOMRect

    const result = calculateCardPlacement(target, 390, 844, true)
    expect(result.cardLeft).toBeGreaterThanOrEqual(12)
    expect(result.cardLeft + result.cardWidth).toBeLessThanOrEqual(390 - 12)
    expect(result.cardTop).toBeGreaterThanOrEqual(target.bottom)
  })
})
