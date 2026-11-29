/**
 * tourStore.ts - Global state for onboarding tours and demo story.
 * Pure ASCII only.
 */

import { create } from 'zustand'

export type TourPace = 'normal' | 'slow'

interface TourState {
  isTourActive: boolean
  tourType: 'quick' | 'story' | null
  storyScene: number // Backwards compatibility for quick access
  storyBeat: number // 0 to 22 (for 23 total beats)
  storyStep: number // -1 for introductory card, 0..N for live steps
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

const STORAGE_KEY = 'proxid_story_beat'
const PACE_STORAGE_KEY = 'proxid_tour_pace'

const getInitialBeat = (): number => {
  if (typeof window === 'undefined') return 0
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved !== null) {
    const parsed = parseInt(saved, 10)
    if (!isNaN(parsed) && parsed >= 0 && parsed <= 22) return parsed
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
        document.documentElement.dataset.tourActive = 'true'
      } else {
        delete document.documentElement.dataset.tourActive
      }
    }
    set({
      isTourActive: active,
      tourType: active ? type : null,
      isPlaying: true,
    })
  },

  setStoryScene: (scene) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, scene.toString())
    }
    set({ storyScene: scene, storyBeat: scene, storyStep: -1 })
  },

  setStoryBeat: (beat) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, beat.toString())
    }
    set({ storyBeat: beat, storyScene: beat, storyStep: -1 })
  },

  setStoryStep: (step) => {
    set({ storyStep: step })
  },

  setIsPlaying: (playing) => {
    set({ isPlaying: playing })
  },

  setPace: (pace) => {
    if (typeof window !== 'undefined') {
      localStorage.setItem(PACE_STORAGE_KEY, pace)
    }
    set({ pace })
  },

  setDemoMode: (isDemoMode) => {
    set({ isDemoMode })
  },
}))
