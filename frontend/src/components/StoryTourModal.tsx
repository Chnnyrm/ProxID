/**
 * StoryTourModal.tsx - In-app story tour operator driving the real application.
 * Pure ASCII, palette compliant (#474329 ink, #F0E5DB sand, #FC75B4 accent).
 *
 * Re-exports the full Scripted Operator for all 23 Beats (12 Agent capabilities + 11 Concordium features).
 */

import { StoryTourOperator } from '@/components/StoryTourOperator'

export function StoryTourModal() {
  return <StoryTourOperator />
}
