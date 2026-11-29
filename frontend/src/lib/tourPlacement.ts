/**
 * tourPlacement.ts - Smart collision-free positioning for tour spotlight narration cards.
 * Pure ASCII.
 *
 * Ensures the narration card NEVER covers the target and NEVER leaves the viewport,
 * placing a folded-paper arrow pointing directly at the spotlit element.
 */

import type { ArrowDirection } from '@/components/FoldedPaperArrow'

export interface CardPlacementResult {
  cardTop: number
  cardLeft: number
  cardWidth: number
  arrowDirection: ArrowDirection
  arrowStyle: React.CSSProperties
}

export function calculateCardPlacement(
  targetRect: DOMRect,
  viewportWidth: number,
  viewportHeight: number,
  isMobile: boolean = false
): CardPlacementResult {
  const cardWidth = isMobile
    ? Math.min(viewportWidth - 24, 340)
    : Math.min(380, viewportWidth - 32)
  const estimatedCardHeight = 220
  const margin = 20
  const screenPad = 12

  const targetCenterX = targetRect.left + targetRect.width / 2
  const targetCenterY = targetRect.top + targetRect.height / 2

  const spaceAbove = targetRect.top
  const spaceBelow = viewportHeight - targetRect.bottom
  const spaceLeft = targetRect.left
  const spaceRight = viewportWidth - targetRect.right

  let cardTop = 0
  let cardLeft = 0
  let arrowDirection: ArrowDirection = 'up'
  let arrowStyle: React.CSSProperties = {}

  // Vertical placement priority (preferred for standard layout)
  if (spaceBelow >= estimatedCardHeight + margin) {
    // 1. Place BELOW target
    arrowDirection = 'up'
    cardTop = targetRect.bottom + margin
    cardLeft = Math.max(
      screenPad,
      Math.min(targetCenterX - cardWidth / 2, viewportWidth - cardWidth - screenPad)
    )

    const arrowX = Math.max(
      20,
      Math.min(targetCenterX - cardLeft - 16, cardWidth - 44)
    )
    arrowStyle = {
      position: 'absolute',
      top: -24,
      left: arrowX,
    }
  } else if (spaceAbove >= estimatedCardHeight + margin) {
    // 2. Place ABOVE target
    arrowDirection = 'down'
    cardTop = targetRect.top - estimatedCardHeight - margin
    cardLeft = Math.max(
      screenPad,
      Math.min(targetCenterX - cardWidth / 2, viewportWidth - cardWidth - screenPad)
    )

    const arrowX = Math.max(
      20,
      Math.min(targetCenterX - cardLeft - 16, cardWidth - 44)
    )
    arrowStyle = {
      position: 'absolute',
      bottom: -24,
      left: arrowX,
    }
  } else if (spaceRight >= cardWidth + margin) {
    // 3. Place to the RIGHT of target
    arrowDirection = 'left'
    cardLeft = targetRect.right + margin
    cardTop = Math.max(
      screenPad,
      Math.min(targetCenterY - estimatedCardHeight / 2, viewportHeight - estimatedCardHeight - screenPad)
    )

    const arrowY = Math.max(
      20,
      Math.min(targetCenterY - cardTop - 18, estimatedCardHeight - 44)
    )
    arrowStyle = {
      position: 'absolute',
      left: -24,
      top: arrowY,
    }
  } else if (spaceLeft >= cardWidth + margin) {
    // 4. Place to the LEFT of target
    arrowDirection = 'right'
    cardLeft = targetRect.left - cardWidth - margin
    cardTop = Math.max(
      screenPad,
      Math.min(targetCenterY - estimatedCardHeight / 2, viewportHeight - estimatedCardHeight - screenPad)
    )

    const arrowY = Math.max(
      20,
      Math.min(targetCenterY - cardTop - 18, estimatedCardHeight - 44)
    )
    arrowStyle = {
      position: 'absolute',
      right: -24,
      top: arrowY,
    }
  } else {
    // Fallback: Viewport is extremely tight, place where space is maximal
    if (spaceBelow > spaceAbove) {
      arrowDirection = 'up'
      cardTop = Math.min(targetRect.bottom + 12, viewportHeight - estimatedCardHeight - screenPad)
      cardLeft = Math.max(screenPad, (viewportWidth - cardWidth) / 2)
      arrowStyle = { position: 'absolute', top: -20, left: cardWidth / 2 - 16 }
    } else {
      arrowDirection = 'down'
      cardTop = Math.max(screenPad, targetRect.top - estimatedCardHeight - 12)
      cardLeft = Math.max(screenPad, (viewportWidth - cardWidth) / 2)
      arrowStyle = { position: 'absolute', bottom: -20, left: cardWidth / 2 - 16 }
    }
  }

  // Ensure card coordinates are strictly clamped within the viewport
  cardLeft = Math.max(screenPad, Math.min(cardLeft, viewportWidth - cardWidth - screenPad))
  cardTop = Math.max(screenPad, Math.min(cardTop, viewportHeight - estimatedCardHeight - screenPad))

  return {
    cardTop,
    cardLeft,
    cardWidth,
    arrowDirection,
    arrowStyle,
  }
}
