/**
 * StoryTourOperator.tsx - Five-Act Interactive Demo Driver & Recording Operator.
 *
 * Drives real application routes seamlessly through Acts 1-5:
 * - Supports interactive viewing and `?demo=1` hands-free recording mode.
 * - Starts immediately at Act 1 with zero clicks when `?demo=1` is present.
 * - Suppresses popups, uses `fallbackTarget` on fresh empty accounts so steps never stall,
 *   and exits cleanly to `/services` stripping `?demo=1` at the end.
 *
 * Pure ASCII only.
 */

import { useCallback, useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock3,
  ExternalLink,
  Gauge,
  Pause,
  Play,
  Sparkles,
  X,
} from 'lucide-react'

import { FoldedPaperArrow } from '@/components/FoldedPaperArrow'
import { Button } from '@/components/ui/button'
import {
  STORY_BEATS,
  TOTAL_TOUR_DURATION_MS,
  formatSecondsCue,
  getCueOffsetSeconds,
  type ScriptedStep,
  type StoryBeat,
} from '@/data/storyBeats'
import { calculateCardPlacement, type CardPlacementResult } from '@/lib/tourPlacement'
import { useAuthStore } from '@/store/authStore'
import { useTourStore } from '@/store/tourStore'

/**
 * Navigation renders desktop sidebar and mobile tab bar items with matching
 * `data-tour` attributes. Skip hidden (`0x0`) responsive duplicates so mobile
 * spotlights lock onto the visible tab bar instead of `(0, 0)`.
 */
function queryVisibleTourTarget(selector: string): Element | null {
  const candidates = document.querySelectorAll(selector)
  for (const el of candidates) {
    const r = el.getBoundingClientRect()
    if (r.width > 0 && r.height > 0) {
      return el
    }
  }
  return null
}

export function StoryTourOperator() {
  const navigate = useNavigate()
  const location = useLocation()
  const shouldReduce = useReducedMotion()

  const status = useAuthStore((state) => state.status)
  const user = useAuthStore((state) => state.user)
  const updateProfile = useAuthStore((state) => state.updateProfile)
  const demoLogin = useAuthStore((state) => state.demoLogin)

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
  const [demoLoginAttempted, setDemoLoginAttempted] = useState<boolean>(false)

  const currentBeat: StoryBeat = STORY_BEATS[storyBeat] ?? STORY_BEATS[0]!
  const currentStep: ScriptedStep | undefined =
    storyStep >= 0 && currentBeat.steps ? currentBeat.steps[storyStep] : undefined

  // ?demo=1 recording mode: auto-login judge session if signed-out, and start Act 1 immediately
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    if (params.get('demo') === '1') {
      if (!isDemoMode) {
        setDemoMode(true)
        setStoryBeat(0)
        setStoryStep(-1)
        setIsPlaying(true)
      }
      if (status === 'signed-out' && !demoLoginAttempted) {
        setDemoLoginAttempted(true)
        void demoLogin()
      }
      if (status === 'signed-in' && (!isTourActive || tourType !== 'story')) {
        setTourActive(true, 'story')
      }
    }
  }, [
    location.search,
    isDemoMode,
    status,
    isTourActive,
    tourType,
    demoLoginAttempted,
    demoLogin,
    setDemoMode,
    setStoryBeat,
    setStoryStep,
    setIsPlaying,
    setTourActive,
  ])

  // Keep tour scoped to authenticated users
  useEffect(() => {
    if (isTourActive && tourType === 'story' && status !== 'loading' && (status !== 'signed-in' || !user)) {
      setTourActive(false, null)
    }
  }, [isTourActive, tourType, status, user, setTourActive])

  // Finish handler: exit cleanly, strip ?demo=1 so it does not re-launch, return to /services
  const handleFinish = useCallback(() => {
    setTourActive(false, null)
    setDemoMode(false)
    setIsPlaying(true)
    setStoryBeat(0)
    setStoryStep(-1)
    setSkippedNotice(null)
    if (status === 'signed-in') {
      void updateProfile({ onboarded: true })
    }
    navigate('/services', { replace: true })
  }, [
    setTourActive,
    setDemoMode,
    setIsPlaying,
    setStoryBeat,
    setStoryStep,
    status,
    updateProfile,
    navigate,
  ])

  // Advance cleanly across acts and steps
  const handleNext = useCallback(() => {
    setSkippedNotice(null)
    if (storyStep === -1) {
      if (currentBeat.steps && currentBeat.steps.length > 0) {
        setStoryStep(0)
      } else if (storyBeat < STORY_BEATS.length - 1) {
        setStoryBeat(storyBeat + 1)
        setStoryStep(-1)
      } else {
        handleFinish()
      }
    } else if (storyStep < currentBeat.steps.length - 1) {
      setStoryStep(storyStep + 1)
    } else if (storyBeat < STORY_BEATS.length - 1) {
      setStoryBeat(storyBeat + 1)
      setStoryStep(-1)
    } else {
      handleFinish()
    }
  }, [storyStep, storyBeat, currentBeat.steps, setStoryStep, setStoryBeat, handleFinish])

  // Step backward
  const handlePrev = useCallback(() => {
    setSkippedNotice(null)
    if (storyStep > 0) {
      setStoryStep(storyStep - 1)
    } else if (storyStep === 0) {
      setStoryStep(-1)
    } else if (storyBeat > 0) {
      const prevBeat = STORY_BEATS[storyBeat - 1]
      setStoryBeat(storyBeat - 1)
      setStoryStep(prevBeat && prevBeat.steps.length > 0 ? prevBeat.steps.length - 1 : -1)
    }
  }, [storyStep, storyBeat, setStoryStep, setStoryBeat])

  // Jump directly to any Act (Acts 1..5 are skippable)
  const handleJumpBeat = (idx: number) => {
    setSkippedNotice(null)
    setStoryBeat(idx)
    setStoryStep(-1)
  }

  const handleTogglePace = () => {
    setPace(pace === 'normal' ? 'slow' : 'normal')
  }

  // Compute safe, responsive card placement at both 1440px and 390px viewports
  const measureTarget = useCallback(
    (el: Element) => {
      const rect = el.getBoundingClientRect()
      setTargetRect(rect)
      const isMobile = window.innerWidth < 640
      const calc = calculateCardPlacement(rect, window.innerWidth, window.innerHeight, isMobile)
      setPlacement(calc)
      setTargetKey(`${currentStep?.id}-${Math.round(rect.top)}-${Math.round(rect.left)}`)
    },
    [currentStep],
  )

  // Live step route navigation + element polling + fallbackTarget support
  useEffect(() => {
    if (!isTourActive || tourType !== 'story') return
    if (storyStep === -1 || !currentStep || currentStep.isClosingCard || currentStep.isEvidenceCard) {
      setTargetRect(null)
      setPlacement(null)
      setIsWaitingForElement(false)
      if ((currentStep?.isClosingCard || currentStep?.isEvidenceCard) && location.pathname !== currentStep.route) {
        navigate(currentStep.route)
      }
      return
    }

    let isMounted = true
    setIsWaitingForElement(true)

    if (location.pathname !== currentStep.route) {
      window.scrollTo({ top: 0, behavior: 'auto' })
      navigate(currentStep.route)
    }

    const startTime = Date.now()
    const applyElement = (targetEl: Element) => {
      if (currentStep.scrollIntoView !== false) {
        try {
          targetEl.scrollIntoView({ behavior: 'auto', block: 'center', inline: 'nearest' })
        } catch {
          // Ignore smooth-scroll errors in headless views
        }
      }

      // Ensure fixed/sticky 64px top navbar never covers top-of-page targets
      const preRect = targetEl.getBoundingClientRect()
      if (preRect.top < 72 && !currentStep.target.includes('nav-')) {
        window.scrollBy({ top: preRect.top - 78, behavior: 'auto' })
      }

      requestAnimationFrame(() => {
        if (!isMounted) return
        measureTarget(targetEl)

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
    }

    const pollInterval = setInterval(() => {
      if (!isMounted) {
        clearInterval(pollInterval)
        return
      }

      const waitEl = queryVisibleTourTarget(currentStep.waitFor)
      const primaryEl = queryVisibleTourTarget(currentStep.target)

      if (waitEl && primaryEl) {
        clearInterval(pollInterval)
        setIsWaitingForElement(false)
        applyElement(primaryEl)
        return
      }

      // Fresh empty account resilience: fall back smoothly to permanent landmark
      if (waitEl && !primaryEl && Date.now() - startTime > 1200) {
        const fallbackEl = currentStep.fallbackTarget
          ? queryVisibleTourTarget(currentStep.fallbackTarget)
          : waitEl
        if (fallbackEl) {
          clearInterval(pollInterval)
          setIsWaitingForElement(false)
          if (currentStep.noteOnSkip) setSkippedNotice(currentStep.noteOnSkip)
          applyElement(fallbackEl)
          return
        }
      }

      if (Date.now() - startTime > 4500) {
        clearInterval(pollInterval)
        setIsWaitingForElement(false)
        setSkippedNotice(
          currentStep.noteOnSkip ||
            `Continuing narrative past ${currentBeat.title.toLowerCase()}.`,
        )
        setTimeout(() => {
          if (isMounted) handleNext()
        }, 1200)
      }
    }, 100)

    const handleRecalculate = () => {
      const el =
        queryVisibleTourTarget(currentStep.target) ||
        (currentStep.fallbackTarget ? queryVisibleTourTarget(currentStep.fallbackTarget) : null)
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

  // Auto-advance timer when playing
  useEffect(() => {
    if (!isTourActive || tourType !== 'story' || !isPlaying) return
    const paceMultiplier = pace === 'slow' ? 1.5 : 1.0
    const duration =
      storyStep === -1
        ? currentBeat.conceptDurationMs * paceMultiplier
        : (currentStep?.duration ?? 8000) * paceMultiplier

    const timer = setTimeout(() => {
      handleNext()
    }, duration)

    return () => clearTimeout(timer)
  }, [isTourActive, tourType, isPlaying, storyStep, storyBeat, currentBeat, currentStep, pace, handleNext])

  if (!isTourActive || tourType !== 'story') return null

  const cueLabel = `${formatSecondsCue(getCueOffsetSeconds(storyBeat, storyStep))} / ${formatSecondsCue(
    Math.round(TOTAL_TOUR_DURATION_MS / 1000),
  )}`

  const ActSwitcherBar = (
    <div className="flex flex-wrap items-center gap-1 pt-1">
      {STORY_BEATS.map((act, idx) => (
        <button
          key={act.id}
          type="button"
          onClick={() => handleJumpBeat(idx)}
          data-testid={`story-act-tab-${idx + 1}`}
          className={`rounded-full px-2.5 py-1 text-[10px] font-mono font-bold transition-colors border ${
            storyBeat === idx
              ? 'border-structural bg-ink text-page'
              : 'border-line bg-page text-muted hover:text-ink hover:border-structural'
          }`}
        >
          {idx + 1}. {act.shortLabel}
        </button>
      ))}
    </div>
  )

  // -------------------------------------------------------------------------
  // PHASE B2: Full Evidence Showcase Card (when step.isEvidenceCard is true)
  // -------------------------------------------------------------------------
  if (currentStep?.isEvidenceCard && currentStep.evidence) {
    const ev = currentStep.evidence
    const StepScene = ev.illustrationComponent
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Proof Evidence: ${ev.headline}`}
        data-testid="story-tour-evidence-card"
        className="fixed inset-0 z-[1200] flex items-center justify-center p-2.5 sm:p-5 bg-black/75 backdrop-blur-xs select-none"
      >
        <div className="relative w-full max-w-xl rounded-2xl border-2 border-structural bg-surface p-3.5 sm:p-5 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden animate-fade-rise">
          <div className="shrink-0 flex items-center justify-between gap-2 border-b border-line pb-2.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="whitespace-nowrap shrink-0 font-mono text-[10px] sm:text-xs font-bold uppercase tracking-wider text-accent-ink bg-accent px-2 py-0.5 rounded-md">
                {currentBeat.actLabel}
              </span>
              {isDemoMode && (
                <span className="whitespace-nowrap shrink-0 font-mono text-[9px] uppercase tracking-wider text-accent border border-accent/40 rounded px-1.5 py-0.5 bg-accent/10 font-bold">
                  REC {cueLabel}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleTogglePace}
                className="flex items-center gap-1 px-2 py-1 rounded-lg border border-line bg-surface text-[10px] font-mono font-bold text-ink hover:bg-sunken transition-colors"
                title={`Current pace: ${pace}. Tap to toggle.`}
              >
                <Gauge size={12} />
                <span>{pace === 'slow' ? '1.5x' : '1.0x'}</span>
              </button>
              <button
                type="button"
                data-testid="story-tour-pause"
                onClick={() => setIsPlaying(!isPlaying)}
                className="p-1.5 rounded-lg border border-line bg-surface text-ink hover:bg-sunken transition-colors"
                title={isPlaying ? 'Pause auto-play' : 'Resume auto-play'}
              >
                {isPlaying ? <Pause size={14} /> : <Play size={14} />}
              </button>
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

          <div className="flex-1 overflow-y-auto py-2.5 space-y-2.5 pr-0.5">
            {StepScene && (
              <div className="w-full rounded-xl bg-page/70 border border-line px-2 py-1 flex justify-center">
                <StepScene className="w-full max-w-[310px] h-auto" />
              </div>
            )}

            <div className="space-y-1 text-center sm:text-left">
              <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-accent">
                {ev.sectionLabel}
              </div>
              <h2 className="font-display text-base sm:text-xl font-bold uppercase tracking-tight text-ink leading-tight">
                {ev.headline}
              </h2>
              <p className="text-xs text-ink/90 leading-snug">{ev.summary}</p>
            </div>

            {ev.artefactBanner && (
              <div
                className={`rounded-xl border-2 p-2.5 space-y-1 ${
                  ev.artefactBanner.tone === 'live'
                    ? 'border-emerald-600/40 bg-emerald-50/40'
                    : ev.artefactBanner.tone === 'warning'
                      ? 'border-accent/60 bg-accent/10'
                      : 'border-dashed border-structural bg-sunken/40'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-ink">
                    {ev.artefactBanner.badgeLabel}
                  </span>
                  {ev.artefactBanner.showConcordiumBadge && (
                    <span className="inline-flex items-center gap-1.5 rounded-full border border-structural bg-surface px-2.5 py-0.5 text-[10px] font-mono font-bold text-ink">
                      <img src="/brands/concordium.svg" alt="Concordium" className="h-3.5 w-3.5" />
                      Verified by Concordium
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-ink leading-snug font-medium">
                  {ev.artefactBanner.statement}
                </p>
              </div>
            )}

            {ev.images.length > 0 && (
              <div className="grid grid-cols-1 gap-2">
                {ev.images.map((img) => (
                  <figure
                    key={img.src}
                    className="rounded-xl border border-line bg-page p-1.5 sm:p-2 flex flex-col gap-1"
                  >
                    <img
                      src={img.src}
                      alt={img.alt}
                      className="w-full max-h-[240px] sm:max-h-[300px] object-contain rounded-lg bg-surface"
                    />
                    <figcaption className="text-[10px] font-mono text-muted leading-snug text-center">
                      {img.caption}
                    </figcaption>
                  </figure>
                ))}
              </div>
            )}

            {ev.comparison && (
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-xl border border-emerald-600/40 bg-page p-2 space-y-1">
                  <div className="font-mono text-[9px] font-bold uppercase text-emerald-700">
                    {ev.comparison.leftTitle}
                  </div>
                  <div className="space-y-0.5 text-[11px] font-medium text-ink">
                    {ev.comparison.leftItems.map((item) => (
                      <div key={item}>+ {item}</div>
                    ))}
                  </div>
                </div>
                <div className="rounded-xl border border-structural/40 bg-sunken/40 p-2 space-y-1">
                  <div className="font-mono text-[9px] font-bold uppercase text-ink">
                    {ev.comparison.rightTitle}
                  </div>
                  <div className="space-y-0.5 text-[11px] font-medium text-muted">
                    {ev.comparison.rightItems.map((item) => (
                      <div key={item}>x {item}</div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {ev.externalLink && (
              <div className="flex justify-center pt-0.5">
                <a
                  href={ev.externalLink.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full border border-structural bg-page px-3 py-1 text-[10px] font-mono font-bold text-ink hover:bg-sunken transition-colors"
                >
                  <img src="/brands/concordium.svg" alt="Concordium" className="h-3 w-3" />
                  <span>{ev.externalLink.label}</span>
                  <ExternalLink size={11} />
                </a>
              </div>
            )}
          </div>

          <div className="shrink-0 pt-2 border-t border-line space-y-2 bg-surface">
            {ActSwitcherBar}

            <div className="flex items-center justify-between pt-1.5 border-t border-line/60">
              <button
                type="button"
                onClick={handleFinish}
                className="text-xs font-semibold text-muted hover:text-ink hover:underline"
              >
                Skip Tour
              </button>

              <div className="flex items-center gap-2">
                <Button intent="secondary" size="sm" onClick={handlePrev}>
                  <ArrowLeft size={14} className="mr-1" />
                  Back
                </Button>
                <Button
                  intent="primary"
                  size="sm"
                  onClick={handleNext}
                  data-testid="story-tour-next-btn"
                >
                  <span>
                    {storyStep < currentBeat.steps.length - 1
                      ? 'Next Scene'
                      : storyBeat < STORY_BEATS.length - 1
                        ? 'Next Act'
                        : 'Closing Summary'}
                  </span>
                  <ArrowRight size={14} className="ml-1" />
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // -------------------------------------------------------------------------
  // PHASE C: Closing Honesty Card (End of Act 5)
  // -------------------------------------------------------------------------
  if (currentStep?.isClosingCard) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Closing Honesty Summary"
        data-testid="story-tour-closing-card"
        className="fixed inset-0 z-[1200] flex items-center justify-center p-3 sm:p-5 bg-black/75 backdrop-blur-xs select-none"
      >
        <div className="relative w-full max-w-2xl rounded-2xl border-2 border-structural bg-surface p-3.5 sm:p-5 shadow-2xl flex flex-col max-h-[90vh] overflow-hidden animate-fade-rise">
          <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="whitespace-nowrap shrink-0 font-mono text-xs font-bold uppercase tracking-wider text-accent-ink bg-accent px-2 py-0.5 rounded-md">
                {currentBeat.actLabel}
              </span>
              {isDemoMode && (
                <span className="whitespace-nowrap shrink-0 font-mono text-[9px] uppercase tracking-wider text-accent border border-accent/40 rounded px-1.5 py-0.5 bg-accent/10 font-bold">
                  REC {cueLabel}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                data-testid="story-tour-pause"
                onClick={() => setIsPlaying(!isPlaying)}
                className="p-1.5 rounded-lg border border-line bg-surface text-ink hover:bg-sunken transition-colors"
                title={isPlaying ? 'Pause auto-play' : 'Resume auto-play'}
              >
                {isPlaying ? <Pause size={14} /> : <Play size={14} />}
              </button>
              <button
                type="button"
                onClick={handleFinish}
                className="rounded-lg p-1.5 text-muted hover:text-ink hover:bg-sunken transition-colors"
                title="Return to /services"
              >
                <X size={16} />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto py-2.5 space-y-2.5 pr-0.5">
            <div className="space-y-2">
              <h2 className="font-display text-lg sm:text-xl font-bold uppercase tracking-tight text-ink">
                Concordium Testnet Proof Summary
              </h2>
              {currentStep.closingQuote && (
                <blockquote className="rounded-xl border-2 border-structural bg-page p-3 text-xs sm:text-sm font-semibold text-ink leading-relaxed">
                  &ldquo;{currentStep.closingQuote}&rdquo;
                </blockquote>
              )}
            </div>

            <div className="grid grid-cols-1 gap-2">
              {(currentStep.honestyChecklist ?? []).map((item) => (
                <div
                  key={item.label}
                  className={`rounded-xl border p-2.5 text-xs space-y-0.5 ${
                    item.status === 'live'
                      ? 'border-line bg-page'
                      : 'border-dashed border-structural/60 bg-sunken/30'
                  }`}
                >
                  <div className="flex items-center gap-1.5 font-semibold text-ink">
                    {item.status === 'live' ? (
                      <CheckCircle2 size={14} className="text-emerald-600 shrink-0" />
                    ) : (
                      <Clock3 size={14} className="text-amber-600 shrink-0" />
                    )}
                    <span>{item.label}</span>
                  </div>
                  <p className="text-[11px] text-muted leading-snug">{item.detail}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="shrink-0 pt-2 border-t border-line space-y-2 bg-surface">
            {ActSwitcherBar}

            <div className="flex items-center justify-between pt-1.5 border-t border-line/60">
              <Button intent="secondary" size="sm" onClick={handlePrev}>
                <ArrowLeft size={14} className="mr-1" />
                Back
              </Button>
              <Button intent="primary" size="sm" onClick={handleFinish} data-testid="story-tour-finish-btn">
                <span>Finish &amp; Explore /services</span>
                <ArrowRight size={14} className="ml-1" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // -------------------------------------------------------------------------
  // PHASE A: Act Illustration Card View (storyStep === -1)
  // -------------------------------------------------------------------------
  if (storyStep === -1) {
    const Illustration = currentBeat.illustrationComponent
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Story Tour ${currentBeat.actLabel}: ${currentBeat.title}`}
        data-testid="story-tour-act-card"
        className="fixed inset-0 z-[1200] flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs select-none"
      >
        <div className="relative w-full max-w-lg rounded-2xl border-2 border-structural bg-surface p-4 sm:p-6 shadow-2xl flex flex-col space-y-4 max-h-[94vh] overflow-y-auto animate-fade-rise">
          <div className="flex items-center justify-between border-b border-line pb-3">
            <div className="flex items-center gap-2 min-w-0">
              <span className="whitespace-nowrap shrink-0 font-mono text-xs font-bold uppercase tracking-wider text-accent-ink bg-accent px-2 py-0.5 rounded-md">
                {currentBeat.actLabel}
              </span>
              {isDemoMode && (
                <span className="whitespace-nowrap shrink-0 font-mono text-[9px] uppercase tracking-wider text-accent border border-accent/40 rounded px-1.5 py-0.5 bg-accent/10 font-bold">
                  REC {cueLabel}
                </span>
              )}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleTogglePace}
                className="flex items-center gap-1 px-2 py-1 rounded-lg border border-line bg-surface text-[10px] font-mono font-bold text-ink hover:bg-sunken transition-colors"
                title={`Current pace: ${pace}. Tap to toggle.`}
              >
                <Gauge size={12} />
                  <span className="whitespace-nowrap">{pace === 'slow' ? '1.5x' : '1.0x'}</span>
              </button>

              <button
                type="button"
                data-testid="story-tour-pause"
                onClick={() => setIsPlaying(!isPlaying)}
                className="p-1.5 rounded-lg border border-line bg-surface text-ink hover:bg-sunken transition-colors"
                title={isPlaying ? 'Pause auto-play' : 'Resume auto-play'}
              >
                {isPlaying ? <Pause size={14} /> : <Play size={14} />}
              </button>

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

          {Illustration && (
            <div className="flex justify-center py-1">
              <Illustration
                className="w-full h-auto max-h-[180px] object-contain rounded-xl select-none"
                isPlaying={isPlaying}
              />
            </div>
          )}

          <div className="space-y-2">
            <h2 className="font-display text-lg sm:text-xl font-bold uppercase tracking-tight text-ink">
              {currentBeat.title}
            </h2>
            <p className="text-xs sm:text-sm text-ink leading-relaxed font-medium">
              {currentBeat.conceptStory}
            </p>
            <div className="rounded-xl border border-line bg-sunken/40 p-3 text-xs text-muted">
              <strong className="text-ink font-semibold">Turning point: </strong>
              <span>{currentBeat.conceptLesson}</span>
            </div>
          </div>

          {ActSwitcherBar}

          <div className="flex items-center justify-between pt-2 border-t border-line">
            <button
              type="button"
              onClick={handleFinish}
              className="text-xs font-semibold text-muted hover:text-ink hover:underline"
            >
              Skip Tour
            </button>

            <div className="flex items-center gap-2">
              <Button intent="secondary" size="sm" disabled={storyBeat === 0} onClick={handlePrev}>
                <ArrowLeft size={14} className="mr-1" />
                Back
              </Button>
              <Button intent="primary" size="sm" onClick={handleNext} data-testid="story-tour-next-btn">
                <Sparkles size={14} className="mr-1" />
                <span>See Live Scene</span>
                <ArrowRight size={14} className="ml-1" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    )
  }

  // -------------------------------------------------------------------------
  // PHASE B: In-App Live Spotlight Operator View (storyStep >= 0)
  // -------------------------------------------------------------------------
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Live Act ${currentBeat.beatIndex}: ${currentBeat.title}`}
      data-testid="story-tour-spotlight"
      className="fixed inset-0 z-[1100] pointer-events-none select-none"
    >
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
                  width: Math.max(4, targetRect.width + 16),
                  height: Math.max(4, targetRect.height + 16),
                  rx: currentStep?.cutoutShape === 'circle' ? Math.max(4, (targetRect.width + 16) / 2) : 14,
                }}
                transition={
                  shouldReduce
                    ? { duration: 0.1 }
                    : { duration: 0.24, ease: [0.22, 1, 0.36, 1] }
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
          fillOpacity="0.72"
          mask="url(#proxid-story-operator-mask)"
        />
      </svg>

      {targetRect && (
        <motion.div
          key={`pulse-${targetKey}`}
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: [0, 1, 0.8, 0], scale: [0.96, 1, 1.04, 1.08] }}
          transition={{ duration: 0.9, ease: 'easeOut' }}
          className="fixed pointer-events-none z-[1101] rounded-2xl border-2 border-accent ring-4 ring-accent/30"
          style={{
            top: targetRect.top - 8,
            left: targetRect.left - 8,
            width: targetRect.width + 16,
            height: targetRect.height + 16,
            borderRadius: currentStep?.cutoutShape === 'circle' ? '9999px' : '14px',
          }}
        />
      )}

      {placement && (
        <div
          className="fixed pointer-events-auto z-[1102]"
          style={
            placement.cardBottom !== undefined
              ? {
                  bottom: placement.cardBottom,
                  left: placement.cardLeft,
                  width: placement.cardWidth,
                }
              : {
                  top: placement.cardTop,
                  left: placement.cardLeft,
                  width: placement.cardWidth,
                }
          }
        >
          <div style={placement.arrowStyle}>
            <FoldedPaperArrow direction={placement.arrowDirection} accent={true} />
          </div>

          <motion.div
            key={`card-${storyBeat}-${storyStep}`}
            initial={shouldReduce ? { opacity: 0 } : { opacity: 0, scale: 0.96 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="rounded-2xl border-2 border-structural bg-surface p-3 sm:p-3.5 shadow-2xl flex flex-col space-y-2"
          >
            <div className="flex items-center justify-between gap-1.5 border-b border-line pb-2">
              <div className="flex items-center gap-1 min-w-0">
                <span className="whitespace-nowrap shrink-0 font-mono text-[10px] font-bold uppercase tracking-wider text-accent-ink bg-accent px-1.5 py-0.5 rounded">
                  ACT {currentBeat.beatIndex}/{STORY_BEATS.length}
                </span>
                <span className="whitespace-nowrap shrink-0 font-mono text-[10px] text-muted">
                  {storyStep + 1}/{currentBeat.steps.length}
                </span>
                {isDemoMode && (
                  <span className="whitespace-nowrap shrink-0 font-mono text-[8px] uppercase tracking-wider text-accent border border-accent/40 rounded px-1 py-0.5 bg-accent/10 font-bold">
                    REC {cueLabel}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={handleTogglePace}
                  className="flex items-center gap-0.5 px-1.5 py-0.5 rounded border border-line bg-page text-[9px] font-mono font-bold text-ink hover:bg-sunken"
                  title="Toggle recording pace"
                >
                  <Gauge size={10} />
                  <span>{pace === 'slow' ? '1.5x' : '1.0x'}</span>
                </button>
                <button
                  type="button"
                  data-testid="story-tour-pause"
                  onClick={() => setIsPlaying(!isPlaying)}
                  className="p-1 rounded border border-line bg-surface text-ink hover:bg-sunken"
                  title={isPlaying ? 'Pause' : 'Play'}
                >
                  {isPlaying ? <Pause size={12} /> : <Play size={12} />}
                </button>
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

            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <h3 className="font-display text-xs sm:text-sm font-bold uppercase tracking-tight text-ink">
                  {currentStep?.stepTitle || currentBeat.title}
                </h3>
                {currentStep?.showConcordiumBadge && (
                  <span className="whitespace-nowrap shrink-0 inline-flex items-center gap-1 rounded-full border border-structural bg-page px-2 py-0.5 text-[9px] font-mono font-bold text-ink">
                    <img src="/brands/concordium.svg" alt="Concordium" className="h-3 w-3" />
                    Verified
                  </span>
                )}
              </div>

              {currentStep?.narration.map((line, idx) => (
                <motion.p
                  key={idx}
                  initial={shouldReduce ? false : { opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.12 * idx, duration: 0.22 }}
                  className="text-xs text-ink leading-relaxed"
                >
                  {line}
                </motion.p>
              ))}

              {skippedNotice && (
                <p className="text-[11px] font-mono text-muted italic">{skippedNotice}</p>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1 pt-0.5">
              {STORY_BEATS.map((act, idx) => (
                <button
                  key={act.id}
                  type="button"
                  onClick={() => handleJumpBeat(idx)}
                  data-testid={`story-act-tab-${idx + 1}`}
                  className={`rounded-full px-1.5 py-0.5 text-[9px] font-mono font-bold transition-colors border ${
                    storyBeat === idx
                      ? 'border-structural bg-ink text-page'
                      : 'border-line bg-page text-muted hover:text-ink hover:border-structural'
                  }`}
                >
                  {idx + 1}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between pt-2 border-t border-line text-xs">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleFinish}
                  className="text-[11px] font-medium text-muted hover:text-ink hover:underline"
                >
                  Skip
                </button>
                {storyBeat < STORY_BEATS.length - 1 && (
                  <button
                    type="button"
                    onClick={() => handleJumpBeat(storyBeat + 1)}
                    className="text-[11px] font-mono text-muted hover:text-ink underline"
                  >
                    Next Act
                  </button>
                )}
              </div>

              <div className="flex items-center gap-1.5">
                <Button intent="secondary" size="sm" onClick={handlePrev}>
                  <ArrowLeft size={12} className="mr-0.5" />
                  Back
                </Button>
                <Button intent="primary" size="sm" onClick={handleNext} data-testid="story-tour-next-btn">
                  <span>
                    {storyStep < currentBeat.steps.length - 1
                      ? 'Next Scene'
                      : storyBeat < STORY_BEATS.length - 1
                        ? 'Next Act'
                        : 'Closing Summary'}
                  </span>
                  <ArrowRight size={12} className="ml-0.5" />
                </Button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {isWaitingForElement && !placement && (
        <div className="fixed bottom-20 left-1/2 -translate-x-1/2 z-[1103] pointer-events-auto rounded-xl border border-structural bg-surface px-4 py-2 text-xs font-mono font-bold text-ink shadow-lg flex items-center gap-2">
          <span className="h-2 w-2 rounded-full bg-accent animate-ping" />
          <span>Navigating to {currentStep?.route || 'scene'}...</span>
        </div>
      )}
    </div>
  )
}
