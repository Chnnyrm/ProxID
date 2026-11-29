/**
 * StoryTourOperator.tsx - Scripted in-app tour operator driving the real application.
 * Pure ASCII, palette compliant (#474329 ink, #F0E5DB sand, #FC75B4 accent).
 *
 * Implements Pass 13:
 * - Operates the real application across live routes (/services, /jobs, /agent, /profile, /map).
 * - 23 Beats (12 Agent capabilities + 11 Concordium features).
 * - Concept illustration card for each beat, followed by live in-app spotlighted steps.
 * - Dimming overlay with circular/rounded-rect cutout, animated open with 300ms spring.
 * - Soft pink ring that pulses once on arrival around the target.
 * - Folded-paper directional arrow pointing from narration card to target.
 * - Smart card positioning: never covers target, never leaves viewport.
 * - Pace control: Normal (1.0x) vs Slow (1.5x for recording).
 * - Graceful skipping if data/elements are missing; never crashes.
 * - Restores person to /services at end; never runs for signed-out visitors.
 */

import { useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  Gauge,
  Pause,
  Play,
  SkipForward,
  Sparkles,
  X,
} from 'lucide-react'

import { FoldedPaperArrow } from '@/components/FoldedPaperArrow'
import { Button } from '@/components/ui/button'
import { STORY_BEATS, type ScriptedStep, type StoryBeat } from '@/data/storyBeats'
import { calculateCardPlacement, type CardPlacementResult } from '@/lib/tourPlacement'
import { useAuthStore } from '@/store/authStore'
import { useTourStore } from '@/store/tourStore'

export function StoryTourOperator() {
  const navigate = useNavigate()
  const location = useLocation()
  const shouldReduce = useReducedMotion() ?? false

  const status = useAuthStore((state) => state.status)
  const user = useAuthStore((state) => state.user)
  const updateProfile = useAuthStore((state) => state.updateProfile)

  const isTourActive = useTourStore((state) => state.isTourActive)
  const tourType = useTourStore((state) => state.tourType)
  const storyBeat = useTourStore((state) => state.storyBeat)
  const storyStep = useTourStore((state) => state.storyStep)
  const isPlaying = useTourStore((state) => state.isPlaying)
  const pace = useTourStore((state) => state.pace)
  const isDemoMode = useTourStore((state) => state.isDemoMode)

  const setTourActive = useTourStore((state) => state.setTourActive)
  const setStoryBeat = useTourStore((state) => state.setStoryBeat)
  const setStoryStep = useTourStore((state) => state.setStoryStep)
  const setIsPlaying = useTourStore((state) => state.setIsPlaying)
  const setPace = useTourStore((state) => state.setPace)
  const setDemoMode = useTourStore((state) => state.setDemoMode)

  const [targetRect, setTargetRect] = useState<DOMRect | null>(null)
  const [placement, setPlacement] = useState<CardPlacementResult | null>(null)
  const [targetKey, setTargetKey] = useState<string>('')
  const [isWaitingForElement, setIsWaitingForElement] = useState<boolean>(false)
  const [skippedNotice, setSkippedNotice] = useState<string | null>(null)

  const currentBeat: StoryBeat = STORY_BEATS[storyBeat] ?? STORY_BEATS[0]
  const currentStep: ScriptedStep | undefined =
    storyStep >= 0 && currentBeat.steps ? currentBeat.steps[storyStep] : undefined

  // Check demo query parameter and auto-launch story tour
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    if (params.get('demo') === '1') {
      if (!isDemoMode) setDemoMode(true)
      if (status === 'signed-in' && tourType !== 'story') {
        setTourActive(true, 'story')
      }
    }
  }, [location.search, isDemoMode, status, tourType, setDemoMode, setTourActive])

  // Security guard: Never run for signed-out visitors
  useEffect(() => {
    if (isTourActive && tourType === 'story' && (status !== 'signed-in' || !user)) {
      setTourActive(false, null)
    }
  }, [isTourActive, tourType, status, user, setTourActive])

  // Finish tour handler: restore to /services and mark onboarded
  const handleFinish = useCallback(() => {
    setTourActive(false, null)
    setStoryBeat(0)
    setStoryStep(-1)
    if (status === 'signed-in') {
      void updateProfile({ onboarded: true })
    }
    navigate('/services')
  }, [setTourActive, setStoryBeat, setStoryStep, status, updateProfile, navigate])

  // Advance to next step or next beat
  const handleNext = useCallback(() => {
    setSkippedNotice(null)
    if (storyStep === -1) {
      // Transition from concept card to first live step (if available)
      if (currentBeat.steps && currentBeat.steps.length > 0) {
        setStoryStep(0)
      } else if (storyBeat < STORY_BEATS.length - 1) {
        setStoryBeat(storyBeat + 1)
        setStoryStep(-1)
      } else {
        handleFinish()
      }
    } else if (storyStep < currentBeat.steps.length - 1) {
      // Advance to next step within current beat
      setStoryStep(storyStep + 1)
    } else {
      // Move to next beat's concept card
      if (storyBeat < STORY_BEATS.length - 1) {
        setStoryBeat(storyBeat + 1)
        setStoryStep(-1)
      } else {
        handleFinish()
      }
    }
  }, [storyStep, storyBeat, currentBeat.steps, setStoryStep, setStoryBeat, handleFinish])

  // Back to previous step or previous beat
  const handlePrev = useCallback(() => {
    setSkippedNotice(null)
    if (storyStep > 0) {
      setStoryStep(storyStep - 1)
    } else if (storyStep === 0) {
      setStoryStep(-1)
    } else if (storyBeat > 0) {
      const prevBeat = STORY_BEATS[storyBeat - 1]
      setStoryBeat(storyBeat - 1)
      setStoryStep(prevBeat.steps.length > 0 ? prevBeat.steps.length - 1 : -1)
    }
  }, [storyStep, storyBeat, setStoryStep, setStoryBeat])

  // Jump directly to a beat
  const handleJumpBeat = (idx: number) => {
    setSkippedNotice(null)
    setStoryBeat(idx)
    setStoryStep(-1)
  }

  // Toggle pace between normal (1.0x) and slow (1.5x)
  const handleTogglePace = () => {
    setPace(pace === 'normal' ? 'slow' : 'normal')
  }

  // Measure and update target rectangle
  const measureTarget = useCallback(
    (el: Element) => {
      const rect = el.getBoundingClientRect()
      setTargetRect(rect)
      const isMobile = window.innerWidth < 640
      const calc = calculateCardPlacement(rect, window.innerWidth, window.innerHeight, isMobile)
      setPlacement(calc)
      setTargetKey(`${currentStep?.id}-${rect.top}-${rect.left}`)
    },
    [currentStep]
  )

  // Step Operator Execution Effect
  useEffect(() => {
    if (!isTourActive || tourType !== 'story') return
    if (storyStep === -1 || !currentStep) {
      setTargetRect(null)
      setPlacement(null)
      return
    }

    let isMounted = true
    setIsWaitingForElement(true)

    // 1. Navigate to route if not already there
    if (location.pathname !== currentStep.route) {
      navigate(currentStep.route)
    }

    // 2. Poll for waitFor selector (up to 5 seconds)
    const startTime = Date.now()
    const pollInterval = setInterval(() => {
      if (!isMounted) {
        clearInterval(pollInterval)
        return
      }

      const waitEl = document.querySelector(currentStep.waitFor)
      const targetEl = document.querySelector(currentStep.target)

      if (waitEl && targetEl) {
        clearInterval(pollInterval)
        setIsWaitingForElement(false)

        // Scroll into view if requested
        if (currentStep.scrollIntoView !== false) {
          try {
            targetEl.scrollIntoView({ behavior: 'smooth', block: 'center', inline: 'center' })
          } catch {}
        }

        // Wait a frame for layout to settle, then measure
        requestAnimationFrame(() => {
          if (!isMounted) return
          measureTarget(targetEl)

          // Perform optional simulated action
          if (currentStep.action) {
            const { type, value } = currentStep.action
            if (type === 'fill' && value && targetEl instanceof HTMLInputElement) {
              targetEl.focus()
              targetEl.value = value
              targetEl.dispatchEvent(new Event('input', { bubbles: true }))
              targetEl.dispatchEvent(new Event('change', { bubbles: true }))
            } else if (type === 'click' && targetEl instanceof HTMLElement) {
              targetEl.click()
            }
          }
        })
      } else if (waitEl && !targetEl && Date.now() - startTime > 1500) {
        // Container exists, but target item is absent (e.g. fresh account with empty list)
        clearInterval(pollInterval)
        setIsWaitingForElement(false)
        const note =
          currentStep.noteOnSkip ||
          `Target item not present on this account. Continuing tour.`
        setSkippedNotice(note)
        setTimeout(() => {
          if (isMounted) handleNext()
        }, 1500)
      } else if (Date.now() - startTime > 5000) {
        // Selector timed out after 5 seconds: skip step cleanly and log
        clearInterval(pollInterval)
        setIsWaitingForElement(false)
        console.warn(
          `[StoryTour] waitFor "${currentStep.waitFor}" not visible after 5s. Skipping step.`
        )
        const note =
          currentStep.noteOnSkip ||
          `Data not available for ${currentBeat.title}. Skipping to next step.`
        setSkippedNotice(note)
        setTimeout(() => {
          if (isMounted) handleNext()
        }, 1500)
      }
    }, 100)

    // Window resize / scroll listener to keep spotlight pinned
    const handleRecalculate = () => {
      const el = document.querySelector(currentStep.target)
      if (el) measureTarget(el)
    }

    window.addEventListener('resize', handleRecalculate, { passive: true })
    window.addEventListener('scroll', handleRecalculate, { passive: true })

    return () => {
      isMounted = false
      clearInterval(pollInterval)
      window.removeEventListener('resize', handleRecalculate)
      window.removeEventListener('scroll', handleRecalculate)
    }
  }, [
    isTourActive,
    tourType,
    storyStep,
    currentStep,
    location.pathname,
    navigate,
    measureTarget,
    currentBeat.title,
    handleNext,
  ])

  // Auto-advance timer when isPlaying is true
  useEffect(() => {
    if (!isTourActive || tourType !== 'story' || !isPlaying) return

    // Concept cards hold for 6 seconds; live steps hold for step.duration * paceMultiplier
    const paceMultiplier = pace === 'slow' ? 1.5 : 1.0
    const duration =
      storyStep === -1
        ? 6500 * paceMultiplier
        : (currentStep?.duration ?? 4000) * paceMultiplier

    const timer = setTimeout(() => {
      handleNext()
    }, duration)

    return () => clearTimeout(timer)
  }, [isTourActive, tourType, isPlaying, storyStep, storyBeat, currentStep, pace, handleNext])

  if (!isTourActive || tourType !== 'story') return null

  // -------------------------------------------------------------------------
  // PHASE A: Concept Card View (when storyStep === -1)
  // -------------------------------------------------------------------------
  if (storyStep === -1) {
    const Illustration = currentBeat.illustrationComponent
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Story Tour: ${currentBeat.title}`}
        className="fixed inset-0 z-[1200] flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs select-none"
      >
        <div className="relative w-full max-w-lg rounded-2xl border-2 border-structural bg-surface p-4 sm:p-6 shadow-2xl flex flex-col space-y-4 max-h-[96vh] overflow-y-auto animate-fade-rise">
          {/* Header with Title & Beat Navigation */}
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-accent-ink bg-accent px-2 py-0.5 rounded-md">
                BEAT {currentBeat.beatIndex} / {STORY_BEATS.length}
              </span>
              <span className="font-mono text-[10px] text-muted uppercase">
                {currentBeat.category === 'agent' ? 'Agent Capability' : 'Concordium Feature'}
              </span>
              {isDemoMode && (
                <span className="font-mono text-[9px] uppercase tracking-wider text-accent border border-accent/40 rounded px-1.5 py-0.5 bg-accent/10 font-bold">
                  REC DEMO
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {/* Pace Toggle: Normal vs Slow */}
              <button
                type="button"
                onClick={handleTogglePace}
                className="flex items-center gap-1 px-2 py-1 rounded-lg border border-line bg-surface text-[10px] font-mono font-bold text-ink hover:bg-sunken transition-colors"
                title={`Current pace: ${pace}. Tap to toggle.`}
              >
                <Gauge size={12} />
                <span>{pace === 'slow' ? '1.5x Slow' : '1.0x Normal'}</span>
              </button>

              {/* Pause / Play Auto-play */}
              <button
                type="button"
                onClick={() => setIsPlaying(!isPlaying)}
                className="p-1.5 rounded-lg border border-line bg-surface text-ink hover:bg-sunken transition-colors"
                title={isPlaying ? 'Pause auto-play' : 'Resume auto-play'}
              >
                {isPlaying ? <Pause size={14} /> : <Play size={14} />}
              </button>

              {/* Close Button */}
              <button
                type="button"
                onClick={handleFinish}
                className="rounded-lg p-1.5 text-muted hover:text-ink hover:bg-sunken transition-colors"
                title="Exit tour to /services"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Paper-Craft Cartoon Illustration */}
          {Illustration && (
            <div className="flex justify-center py-1">
              <Illustration className="w-full h-auto max-h-[200px] object-contain rounded-xl select-none" isPlaying={isPlaying} />
            </div>
          )}

          {/* Staggered Concept Prose */}
          <div className="space-y-2">
            <h2 className="font-display text-lg sm:text-xl font-bold uppercase tracking-tight text-ink">
              {currentBeat.subtitle}
            </h2>
            <p className="text-xs sm:text-sm text-ink leading-relaxed">
              {currentBeat.conceptStory}
            </p>
            <div className="rounded-xl border border-line bg-sunken/40 p-3 text-xs text-muted">
              <strong className="text-ink font-semibold">How ProxID solves this: </strong>
              <span>{currentBeat.conceptLesson}</span>
            </div>
          </div>

          {/* Beat Progression Chips */}
          <div className="flex items-center justify-center gap-1 pt-1 flex-wrap max-w-full">
            {STORY_BEATS.map((b, idx) => (
              <button
                key={b.id}
                type="button"
                onClick={() => handleJumpBeat(idx)}
                className={`h-2 rounded-full transition-all duration-200 ${
                  storyBeat === idx
                    ? 'w-5 bg-structural'
                    : 'w-1.5 bg-line hover:bg-muted/60'
                }`}
                title={`Jump to Beat ${idx + 1}: ${b.title}`}
                aria-label={`Jump to Beat ${idx + 1}: ${b.title}`}
              />
            ))}
          </div>

          {/* Controls: Skip, Back, Watch Live */}
          <div className="flex items-center justify-between pt-2 border-t border-line">
            <button
              type="button"
              onClick={handleFinish}
              className="text-xs font-semibold text-muted hover:text-ink hover:underline"
            >
              Skip to App
            </button>

            <div className="flex items-center gap-2">
              <Button
                intent="secondary"
                size="sm"
                disabled={storyBeat === 0}
                onClick={handlePrev}
              >
                <ArrowLeft size={14} className="mr-1" />
                Back
              </Button>
              <Button intent="primary" size="sm" onClick={handleNext}>
                <Sparkles size={14} className="mr-1" />
                <span>Watch Live in App</span>
                <ArrowRight size={14} className="ml-1" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // -------------------------------------------------------------------------
  // PHASE B: In-App Live Spotlight Operator View (when storyStep >= 0)
  // -------------------------------------------------------------------------
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Live Demo: ${currentBeat.title}`}
      className="fixed inset-0 z-[1100] pointer-events-none select-none"
    >
      {/* 1. SVG Spotlight Cutout Mask with 300ms Spring Animation */}
      <svg className="fixed inset-0 w-full h-full pointer-events-none" aria-hidden="true">
        <defs>
          <mask id="proxid-story-operator-mask">
            <rect width="100%" height="100%" fill="white" />
            {targetRect && (
              <motion.rect
                initial={false}
                animate={{
                  x: targetRect.left - 8,
                  y: targetRect.top - 8,
                  width: targetRect.width + 16,
                  height: targetRect.height + 16,
                  rx: currentStep?.cutoutShape === 'circle' ? (targetRect.width + 16) / 2 : 14,
                }}
                transition={
                  shouldReduce
                    ? { duration: 0.1 }
                    : { type: 'spring', stiffness: 350, damping: 25, duration: 0.3 }
                }
                fill="black"
              />
            )}
          </mask>
        </defs>
        <rect
          width="100%"
          height="100%"
          fill="#1C1B12"
          fillOpacity="0.75"
          mask="url(#proxid-story-operator-mask)"
        />
      </svg>

      {/* 2. Soft Pink Ring that pulses once on arrival around the target */}
      {targetRect && (
        <motion.div
          key={`pulse-${targetKey}`}
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: [0, 1, 0.8, 0], scale: [0.95, 1, 1.05, 1.1] }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
          className="fixed pointer-events-none z-[1101] rounded-2xl border-2 border-accent ring-4 ring-accent/30"
          style={{
            top: targetRect.top - 8,
            left: targetRect.left - 8,
            width: targetRect.width + 16,
            height: targetRect.height + 16,
            borderRadius:
              currentStep?.cutoutShape === 'circle' ? '9999px' : '14px',
          }}
        />
      )}

      {/* 3. Floating Smart Narration Card & Folded-Paper Pointer */}
      {placement && (
        <div
          className="fixed pointer-events-auto z-[1102]"
          style={{
            top: placement.cardTop,
            left: placement.cardLeft,
            width: placement.cardWidth,
          }}
        >
          {/* Folded-Paper Directional Arrow pointing at target */}
          <div style={placement.arrowStyle}>
            <FoldedPaperArrow direction={placement.arrowDirection} accent={true} />
          </div>

          {/* Narration Card Body */}
          <motion.div
            key={`card-${storyBeat}-${storyStep}`}
            initial={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="rounded-2xl border-2 border-structural bg-surface p-4 shadow-2xl flex flex-col space-y-3"
          >
            {/* Top Bar with Beat/Step Counters & Controls */}
            <div className="flex items-center justify-between border-b border-line pb-2">
              <div className="flex items-center gap-1.5">
                <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-accent-ink bg-accent px-1.5 py-0.5 rounded">
                  BEAT {currentBeat.beatIndex}/23
                </span>
                <span className="font-mono text-[10px] text-muted">
                  STEP {storyStep + 1}/{currentBeat.steps.length}
                </span>
                {isDemoMode && (
                  <span className="font-mono text-[8px] uppercase tracking-wider text-accent border border-accent/40 rounded px-1 py-0.5 bg-accent/10 font-bold">
                    REC DEMO
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1">
                {/* Pace Toggle */}
                <button
                  type="button"
                  onClick={handleTogglePace}
                  className="flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-line bg-page text-[9px] font-mono font-bold text-ink hover:bg-sunken"
                  title="Toggle recording pace (1.5x Slow vs 1.0x Normal)"
                >
                  <Gauge size={10} />
                  <span>{pace === 'slow' ? '1.5x' : '1.0x'}</span>
                </button>

                {/* Pause / Play */}
                <button
                  type="button"
                  onClick={() => setIsPlaying(!isPlaying)}
                  className="p-1 rounded border border-line bg-surface text-ink hover:bg-sunken"
                  title={isPlaying ? 'Pause' : 'Play'}
                >
                  {isPlaying ? <Pause size={12} /> : <Play size={12} />}
                </button>

                {/* Skip Tour */}
                <button
                  type="button"
                  onClick={handleFinish}
                  className="p-1 text-muted hover:text-ink"
                  title="Exit tour to /services"
                >
                  <X size={14} />
                </button>
              </div>
            </div>

            {/* Line-by-line Staggered Narration */}
            <div className="space-y-1.5">
              <h3 className="font-display text-sm font-bold uppercase tracking-tight text-ink">
                {currentBeat.title}
              </h3>

              {currentStep?.narration.map((line, idx) => (
                <motion.p
                  key={idx}
                  initial={shouldReduce ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.15 * idx, duration: 0.25 }}
                  className="text-xs text-ink leading-relaxed"
                >
                  {line}
                </motion.p>
              ))}

              {skippedNotice && (
                <p className="text-[11px] font-mono text-accent italic">
                  {skippedNotice}
                </p>
              )}
            </div>

            {/* Action Bar: Back, Next Step, Skip */}
            <div className="flex items-center justify-between pt-2 border-t border-line text-xs">
              <button
                type="button"
                onClick={handleFinish}
                className="text-[11px] font-medium text-muted hover:text-ink hover:underline"
              >
                Skip
              </button>

              <div className="flex items-center gap-1.5">
                <Button intent="secondary" size="sm" onClick={handlePrev}>
                  <ArrowLeft size={12} className="mr-0.5" />
                  Back
                </Button>
                <Button intent="primary" size="sm" onClick={handleNext}>
                  <span>
                    {storyStep < currentBeat.steps.length - 1
                      ? 'Next Step'
                      : storyBeat < STORY_BEATS.length - 1
                      ? 'Next Beat'
                      : 'Finish Tour'}
                  </span>
                  <ArrowRight size={12} className="ml-0.5" />
                </Button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Fallback spinner while polling for element */}
      {isWaitingForElement && !placement && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[1103] pointer-events-auto rounded-xl border border-structural bg-surface px-4 py-2 text-xs font-mono font-bold text-ink shadow-lg flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-accent animate-ping" />
          <span>Navigating to live component...</span>
        </div>
      )}
    </div>
  )
}
