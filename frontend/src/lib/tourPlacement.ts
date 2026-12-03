/**
 * tourPlacement.ts - Smart collision-free positioning for tour spotlight narration cards.
 * Pure ASCII.
 *
 * Ensures the narration card NEVER covers the target, NEVER clips outside the viewport,
 * and gives FoldedPaperArrow (32x36px) clean clearance so it never overlaps buttons.
 */

import type { ArrowDirection } from '@/components/FoldedPaperArrow'

export interface CardPlacementResult {
  cardTop: number
  cardBottom?: number
  cardLeft: number
  cardWidth: number
  arrowDirection: ArrowDirection
  arrowStyle: React.CSSProperties
}

export function calculateCardPlacement(
  targetRect: DOMRect,
  viewportWidth: number,
  viewportHeight: number,
  isMobile: boolean = false,
): CardPlacementResult {
  const cardWidth = isMobile
    ? Math.min(viewportWidth - 24, 344)
    : Math.min(390, viewportWidth - 32)
  const estimatedCardHeight = isMobile ? 250 : 275
  const arrowGap = 50
  const screenPad = 12
  const minNavClearance = isMobile ? 68 : 16

  const targetCenterX = targetRect.left + targetRect.width / 2
  const targetCenterY = targetRect.top + targetRect.height / 2

  const spaceAbove = targetRect.top - minNavClearance
  const spaceBelow = viewportHeight - targetRect.bottom - screenPad
  const spaceLeft = targetRect.left - screenPad
  const spaceRight = viewportWidth - targetRect.right - screenPad

  let cardTop = minNavClearance
  let cardBottom: number | undefined
  let cardLeft = screenPad
  let arrowDirection: ArrowDirection = 'up'
  let arrowStyle: React.CSSProperties = {}

  if (spaceBelow >= estimatedCardHeight + arrowGap) {
    // Place BELOW target: arrow sits cleanly between target bottom and card top
    arrowDirection = 'up'
    cardTop = Math.max(minNavClearance, targetRect.bottom + arrowGap)
    cardLeft = Math.max(
      screenPad,
      Math.min(targetCenterX - cardWidth / 2, viewportWidth - cardWidth - screenPad),
    )

    const arrowX = Math.max(20, Math.min(targetCenterX - cardLeft - 16, cardWidth - 48))
    arrowStyle = {
      position: 'absolute',
      top: -42,
      left: arrowX,
    }
  } else if (spaceAbove >= estimatedCardHeight + arrowGap) {
    // Place ABOVE target: anchor cardBottom so any card height clears target cleanly
    arrowDirection = 'down'
    cardTop = Math.max(minNavClearance, targetRect.top - estimatedCardHeight - arrowGap)
    cardBottom = viewportHeight - (targetRect.top - arrowGap)
    cardLeft = Math.max(
      screenPad,
      Math.min(targetCenterX - cardWidth / 2, viewportWidth - cardWidth - screenPad),
    )

    const arrowX = Math.max(20, Math.min(targetCenterX - cardLeft - 16, cardWidth - 48))
    arrowStyle = {
      position: 'absolute',
      bottom: -42,
      left: arrowX,
    }
  } else if (!isMobile && spaceRight >= cardWidth + arrowGap) {
    arrowDirection = 'left'
    cardLeft = targetRect.right + arrowGap
    cardTop = Math.max(
      minNavClearance,
      Math.min(targetCenterY - estimatedCardHeight / 2, viewportHeight - estimatedCardHeight - screenPad),
    )
    const arrowY = Math.max(24, Math.min(targetCenterY - cardTop - 18, estimatedCardHeight - 48))
    arrowStyle = { position: 'absolute', left: -38, top: arrowY }
  } else if (!isMobile && spaceLeft >= cardWidth + arrowGap) {
    arrowDirection = 'right'
    cardLeft = targetRect.left - cardWidth - arrowGap
    cardTop = Math.max(
      minNavClearance,
      Math.min(targetCenterY - estimatedCardHeight / 2, viewportHeight - estimatedCardHeight - screenPad),
    )
    const arrowY = Math.max(24, Math.min(targetCenterY - cardTop - 18, estimatedCardHeight - 48))
    arrowStyle = { position: 'absolute', right: -38, top: arrowY }
  } else if (spaceBelow >= spaceAbove) {
    arrowDirection = 'up'
    cardTop = Math.max(
      minNavClearance,
      Math.min(targetRect.bottom + arrowGap, viewportHeight - estimatedCardHeight - screenPad),
    )
    cardLeft = Math.max(screenPad, (viewportWidth - cardWidth) / 2)
    const arrowX = Math.max(20, Math.min(targetCenterX - cardLeft - 16, cardWidth - 48))
    arrowStyle = { position: 'absolute', top: -42, left: arrowX }
  } else {
    arrowDirection = 'down'
    cardTop = Math.max(minNavClearance, targetRect.top - estimatedCardHeight - arrowGap)
    cardBottom = viewportHeight - (targetRect.top - arrowGap)
    cardLeft = Math.max(screenPad, (viewportWidth - cardWidth) / 2)
    const arrowX = Math.max(20, Math.min(targetCenterX - cardLeft - 16, cardWidth - 48))
    arrowStyle = { position: 'absolute', bottom: -42, left: arrowX }
  }

  cardLeft = Math.max(screenPad, Math.min(cardLeft, viewportWidth - cardWidth - screenPad))
  cardTop = Math.max(minNavClearance, Math.min(cardTop, viewportHeight - estimatedCardHeight - screenPad))

  return {
    cardTop,
    cardBottom,
    cardLeft,
    cardWidth,
    arrowDirection,
    arrowStyle,
  }
}
