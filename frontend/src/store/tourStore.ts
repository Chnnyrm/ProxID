/**
 * tourStore.ts - Global state for onboarding tours and the 2-act Concordium demo.
 * Pure ASCII only.
 */

import { create } from 'zustand'

export type TourPace = 'normal' | 'slow'
export const TOTAL_ACTS = 2

interface TourState {
  isTourActive: boolean
  tourType: 'quick' | 'story' | null
  storyScene: number // Backwards compatibility alias for current act index
  storyBeat: number // 0 to 1 (Act 1: Setup 45s, Act 2: Concordium 135s)
  storyStep: number // -1 for Act concept card, 0..N for live steps
  isPlaying: boolean
  pace: TourPace
  isDemoMode: boolean

  setTourActive: (active: boolean, type?: 'quick' | 'story' | null) => void
  setStoryScene: (scene: number) => void
  setStoryBeat: (beat: number) => void
  setStoryStep: (step: number) => void
  setIsPlaying: (playing: boolean) => void
  setPace: (pace: TourPace) => void
  setDemoMode: (isDemo: boolean) => void
}

const STORAGE_KEY = 'proxid_story_act'
const PACE_STORAGE_KEY = 'proxid_tour_pace'

const getInitialBeat = (): number => {
  if (typeof window === 'undefined') return 0
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved !== null) {
    const parsed = parseInt(saved, 10)
    if (!isNaN(parsed) && parsed >= 0 && parsed < TOTAL_ACTS) return parsed
  }
  return 0
}

const getInitialPace = (): TourPace => {
  if (typeof window === 'undefined') return 'normal'
  const saved = localStorage.getItem(PACE_STORAGE_KEY)
  if (saved === 'slow' || saved === 'normal') return saved
  return 'normal'
}

export const useTourStore = create<TourState>((set) => ({
  isTourActive: false,
  tourType: null,
  storyScene: getInitialBeat(),
  storyBeat: getInitialBeat(),
  storyStep: -1,
  isPlaying: true,
  pace: getInitialPace(),
  isDemoMode: false,

  setTourActive: (active, type = null) => {
    if (typeof document !== 'undefined') {
      if (active) {
        document.body.classList.add('tour-active')
      } else {
        document.body.classList.remove('tour-active')
      }
    }
    set({ isTourActive: active, tourType: active ? type : null })
  },

  setStoryScene: (scene) => {
    const clamped = Math.max(0, Math.min(scene, TOTAL_ACTS - 1))
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, String(clamped))
    }
    set({ storyScene: clamped, storyBeat: clamped })
  },

  setStoryBeat: (beat) => {
    const clamped = Math.max(0, Math.min(beat, TOTAL_ACTS - 1))
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, String(clamped))
    }
    set({ storyBeat: clamped, storyScene: clamped })
  },

  setStoryStep: (step) => set({ storyStep: step }),

  setIsPlaying: (isPlaying) => set({ isPlaying }),

  setPace: (pace) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(PACE_STORAGE_KEY, pace)
    }
    set({ pace })
  },

  setDemoMode: (isDemoMode) => set({ isDemoMode }),
}))
