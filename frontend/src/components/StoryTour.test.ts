import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { STORY_BEATS, TOTAL_TOUR_DURATION_MS, formatSecondsCue, getCueOffsetSeconds } from '@/data/storyBeats'
import { TOTAL_ACTS, useTourStore } from '@/store/tourStore'

describe('Five-Act Story Tour Specification', () => {
  it('declares exactly 5 narrative acts summing to 3 minutes (180s) for demo recording', () => {
    expect(STORY_BEATS).toHaveLength(TOTAL_ACTS)
    expect(TOTAL_TOUR_DURATION_MS).toBe(180000)
    expect(formatSecondsCue(getCueOffsetSeconds(0, -1))).toBe('0:00')
    expect(formatSecondsCue(Math.round(TOTAL_TOUR_DURATION_MS / 1000))).toBe('3:00')
    expect(STORY_BEATS.map((b) => b.category)).toEqual([
      'problem',
      'app',
      'agent',
      'agent_risk',
      'concordium',
    ])

    const closingSteps = STORY_BEATS.flatMap((b) => b.steps).filter((s) => s.isClosingCard)
    expect(closingSteps).toHaveLength(1)
    expect(closingSteps[0]?.honestyChecklist?.some((i) => i.status === 'live')).toBe(true)
    expect(closingSteps[0]?.honestyChecklist?.some((i) => i.status === 'roadmap')).toBe(true)
  })

  it('includes verifiable evidence cards covering Web Push, ZK Proof, CIS-8004, x402, and Art. 12', () => {
    const evidenceSteps = STORY_BEATS.flatMap((b) => b.steps).filter((s) => s.isEvidenceCard)
    expect(evidenceSteps.length).toBeGreaterThanOrEqual(5)

    const publicDir = path.resolve(__dirname, '../../public')
    for (const step of evidenceSteps) {
      expect(step.evidence).toBeDefined()
      expect(step.evidence?.images.length).toBeGreaterThan(0)
      for (const img of step.evidence?.images ?? []) {
        const assetPath = path.join(publicDir, img.src.replace(/^\//, ''))
        expect(fs.existsSync(assetPath)).toBe(true)
      }
    }
  })

  it('has realistic act dwell budgets and valid DOM targets', () => {
    const validRoutes = ['/services', '/jobs', '/agent', '/profile', '/messages', '/map', '/activity']

    STORY_BEATS.forEach((act) => {
      const totalMs =
        act.conceptDurationMs + act.steps.reduce((acc, s) => acc + s.duration, 0)
      expect(totalMs).toBeGreaterThanOrEqual(20000)
      expect(act.title).toBeTruthy()
      expect(act.subtitle).toBeTruthy()
      expect(act.conceptStory).toBeTruthy()
      expect(act.conceptLesson).toBeTruthy()

      act.steps.forEach((step) => {
        expect(validRoutes).toContain(step.route)
        expect(step.waitFor).toMatch(/^[a-zA-Z0-9_\-[\]="'.#]+$/)
        expect(step.target).toMatch(/^[a-zA-Z0-9_\-[\]="'.#]+$/)
        expect(step.narration.length).toBeGreaterThan(0)
        expect(step.duration).toBeGreaterThanOrEqual(5000)
      })
    })
  })

  it('bounds persisted act index to 0..4 and supports pace/pause toggles', () => {
    const state = useTourStore.getState()
    expect(state.isTourActive).toBe(false)

    state.setStoryBeat(99)
    expect(useTourStore.getState().storyBeat).toBe(4)

    state.setStoryBeat(-3)
    expect(useTourStore.getState().storyBeat).toBe(0)

    state.setPace('slow')
    expect(useTourStore.getState().pace).toBe('slow')

    state.setPace('normal')
    expect(useTourStore.getState().pace).toBe('normal')
  })
})
