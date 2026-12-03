import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { STORY_BEATS, TOTAL_TOUR_DURATION_MS, formatSecondsCue, getCueOffsetSeconds } from '@/data/storyBeats'
import { TOTAL_ACTS, useTourStore } from '@/store/tourStore'

describe('Two-Act Visual Concordium & Trusted Agents Tour Specification', () => {
  it('declares 2 acts summing to 180s with an exact 45s / 135s split', () => {
    expect(TOTAL_ACTS).toBe(2)
    expect(STORY_BEATS).toHaveLength(2)
    expect(TOTAL_TOUR_DURATION_MS).toBe(180000)

    const act1 = STORY_BEATS[0]!
    const act2 = STORY_BEATS[1]!
    const act1Ms = act1.conceptDurationMs + act1.steps.reduce((acc, s) => acc + s.duration, 0)
    const act2Ms = act2.conceptDurationMs + act2.steps.reduce((acc, s) => acc + s.duration, 0)

    expect(act1.category).toBe('setup')
    expect(act2.category).toBe('concordium')
    expect(act1Ms).toBe(45000)
    expect(act2Ms).toBe(135000)

    expect(formatSecondsCue(getCueOffsetSeconds(0, -1))).toBe('0:00')
    expect(formatSecondsCue(getCueOffsetSeconds(1, -1))).toBe('0:45')
    expect(formatSecondsCue(Math.round(TOTAL_TOUR_DURATION_MS / 1000))).toBe('3:00')
  })

  it('enforces concise visual-first copy (<= 16 words per beat) and no cognitive overload text walls', () => {
    for (const act of STORY_BEATS) {
      for (const step of act.steps) {
        expect(step.stepTitle.length).toBeGreaterThan(0)
        for (const line of step.narration) {
          const words = line.trim().split(/\s+/).length
          expect(words).toBeLessThanOrEqual(16)
        }
        if (step.evidence) {
          const summaryWords = step.evidence.summary.trim().split(/\s+/).length
          expect(summaryWords).toBeLessThanOrEqual(16)
        }
      }
    }
  })

  it('covers every Concordium brief & workshop requirement with legible artefacts', () => {
    const act2Steps = STORY_BEATS[1]!.steps
    const blob = JSON.stringify(act2Steps).toLowerCase()

    const requiredTerms = [
      'verify & access',
      '300s',
      'zero-knowledge',
      '1421',
      '1600',
      '12802,0',
      'agent-card',
      'hash mismatch',
      'mcp',
      '/register-agent',
      'concordium',
      'x402',
      'sponsor',
      'apex',
      'plt',
      'article 12',
      'registerdata',
      'gdpr',
      'agent idp',
    ]
    for (const term of requiredTerms) {
      expect(blob).toContain(term)
    }

    const act2Routes = new Set(act2Steps.map((s) => s.route))
    expect(act2Routes.has('/map')).toBe(false)
    expect(blob).not.toContain('radius slider')
    expect(blob).not.toContain('offer service form')

    const evidenceSteps = STORY_BEATS.flatMap((b) => b.steps).filter((s) => s.isEvidenceCard)
    expect(evidenceSteps.length).toBeGreaterThanOrEqual(10)

    const publicDir = path.resolve(__dirname, '../../public')
    for (const step of evidenceSteps) {
      const ev = step.evidence
      expect(ev).toBeDefined()
      const hasVisual =
        (ev?.images.length ?? 0) > 0 ||
        Boolean(ev?.illustrationComponent) ||
        Boolean(ev?.artefactBanner) ||
        Boolean(ev?.comparison)
      expect(hasVisual).toBe(true)

      for (const img of ev?.images ?? []) {
        const assetPath = path.join(publicDir, img.src.replace(/^\//, ''))
        expect(fs.existsSync(assetPath)).toBe(true)
      }
    }
  })

  it('ends with the Concordium Testnet closing quote returning to /services', () => {
    const closingSteps = STORY_BEATS.flatMap((b) => b.steps).filter((s) => s.isClosingCard)
    expect(closingSteps).toHaveLength(1)
    expect(closingSteps[0]?.route).toBe('/services')
    expect(closingSteps[0]?.closingQuote).toContain(
      'Everything green here runs on Concordium testnet today.',
    )
    expect(closingSteps[0]?.honestyChecklist?.some((i) => i.status === 'live')).toBe(true)
    expect(closingSteps[0]?.honestyChecklist?.some((i) => i.status === 'roadmap')).toBe(true)
  })

  it('bounds persisted act index to 0..1 and supports pace toggles', () => {
    const state = useTourStore.getState()
    expect(state.isTourActive).toBe(false)

    state.setStoryBeat(99)
    expect(useTourStore.getState().storyBeat).toBe(1)

    state.setStoryBeat(-3)
    expect(useTourStore.getState().storyBeat).toBe(0)

    state.setPace('slow')
    expect(useTourStore.getState().pace).toBe('slow')

    state.setPace('normal')
    expect(useTourStore.getState().pace).toBe('normal')
  })
})
