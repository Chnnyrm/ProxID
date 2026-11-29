/**
 * FoldedPaperArrow.tsx - Origami paper-craft directional pointer.
 * Pure ASCII, palette compliant (#474329 ink, #F0E5DB sand, #FC75B4 accent).
 *
 * Renders a crisp 3D folded paper pointer with light and shaded facets and a center crease.
 */

import { motion } from 'framer-motion'

export type ArrowDirection = 'up' | 'down' | 'left' | 'right'

interface FoldedPaperArrowProps {
  direction: ArrowDirection
  className?: string
  accent?: boolean
}

export function FoldedPaperArrow({
  direction,
  className = '',
  accent = false,
}: FoldedPaperArrowProps) {
  // Arrow dimensions (32 x 36) pointing DOWN at rotation 0
  const rotationDegrees = {
    down: 0,
    up: 180,
    left: 90,
    right: 270,
  }[direction]

  // Facet colours: sand/crease palette or accent pink palette
  const lightFacet = accent ? '#FC75B4' : '#F0E5DB'
  const shadedFacet = accent ? '#E05898' : '#D8CFC5'
  const strokeColor = '#474329'

  return (
    <motion.div
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0, opacity: 0 }}
      transition={{ type: 'spring', stiffness: 400, damping: 25 }}
      style={{
        transform: `rotate(${rotationDegrees}deg)`,
        transformOrigin: '16px 18px',
      }}
      className={`inline-block select-none pointer-events-none drop-shadow-md ${className}`}
      data-testid={`folded-arrow-${direction}`}
      aria-hidden="true"
    >
      <svg
        width="32"
        height="36"
        viewBox="0 0 32 36"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Left / Upper Facet (Lighter) */}
        <path
          d="M12 2 L16 2 L16 34 L2 18 L12 18 Z"
          fill={lightFacet}
          stroke={strokeColor}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />

        {/* Right / Lower Facet (Shaded) */}
        <path
          d="M16 2 L20 2 L20 18 L30 18 L16 34 Z"
          fill={shadedFacet}
          stroke={strokeColor}
          strokeWidth="1.5"
          strokeLinejoin="round"
        />

        {/* Center Crease */}
        <line
          x1="16"
          y1="2"
          x2="16"
          y2="34"
          stroke={strokeColor}
          strokeWidth="1.5"
          strokeDasharray="2 2"
          strokeOpacity="0.6"
        />

        {/* Highlight fold accent pin */}
        <circle cx="16" cy="18" r="2" fill="#FC75B4" stroke={strokeColor} strokeWidth="1" />
      </svg>
    </motion.div>
  )
}
