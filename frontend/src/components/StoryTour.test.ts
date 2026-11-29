import { describe, expect, it } from 'vitest'
import { STORY_BEATS } from '@/data/storyBeats'
import { useTourStore } from '@/store/tourStore'

describe('Story Tour Beats Specification', () => {
  it('declares exactly 23 beats covering 12 agent and 11 concordium capabilities', () => {
    expect(STORY_BEATS).toHaveLength(23)

    const agentBeats = STORY_BEATS.filter((b) => b.category === 'agent')
    const concordiumBeats = STORY_BEATS.filter((b) => b.category === 'concordium')

    expect(agentBeats).toHaveLength(12)
    expect(concordiumBeats).toHaveLength(11)
  })

  it('contains valid routes and targets for each scripted step', () => {
    const validRoutes = ['/services', '/jobs', '/agent', '/profile', '/messages', '/map']

    STORY_BEATS.forEach((beat) => {
      expect(beat.title).toBeTruthy()
      expect(beat.subtitle).toBeTruthy()
      expect(beat.conceptStory).toBeTruthy()
      expect(beat.conceptLesson).toBeTruthy()

      beat.steps.forEach((step) => {
        expect(validRoutes).toContain(step.route)
        expect(step.waitFor).toMatch(/^[a-zA-Z0-9_\-[\]="'.#]+$/)
        expect(step.target).toMatch(/^[a-zA-Z0-9_\-[\]="'.#]+$/)
        expect(step.narration.length).toBeGreaterThan(0)
        expect(step.duration).toBeGreaterThanOrEqual(1000)
      })
    })
  })

  it('initializes tour store with correct defaults and pace toggles', () => {
    const state = useTourStore.getState()
    expect(state.isTourActive).toBe(false)
    expect(state.storyBeat).toBeGreaterThanOrEqual(0)

    state.setPace('slow')
    expect(useTourStore.getState().pace).toBe('slow')

    state.setPace('normal')
    expect(useTourStore.getState().pace).toBe('normal')
  })
})
