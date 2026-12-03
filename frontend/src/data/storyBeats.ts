/**
 * storyBeats.ts - Five-Act Narrative Story Tour.
 *
 * Replaces fragmented feature spotlights with one complete story:
 * Act 1: The problem (strangers in a chaotic map)
 * Act 2: The fix - the app + the honest turn (forms are still friction)
 * Act 3: The fix - the agent (symptoms, tools, memory, creation)
 * Act 4: The problem with the agent (why trust an unchecked spender?)
 * Act 5: The fix - Concordium + Closing Honesty Card
 *
 * Pure ASCII only.
 */

import type { ComponentType } from 'react'
import {
  Scene1AmakaNeedsPlumber,
  Scene2TrustAndVerified,
  Scene3VoiceScout,
  Scene6ConcordiumSettlement,
  Scene8AgentConsentGuards,
} from '@/components/illustrations/StoryScenes'

export interface TourStepAction {
  type: 'click' | 'fill'
  value?: string
}

export interface HonestyItem {
  label: string
  detail: string
  status: 'live' | 'roadmap'
}

export interface ScriptedStep {
  id: string
  route: string
  waitFor: string
  target: string
  fallbackTarget?: string
  action?: TourStepAction
  scrollIntoView?: boolean
  narration: string[]
  duration: number
  cutoutShape?: 'rounded' | 'circle'
  noteOnSkip?: string
  isClosingCard?: boolean
  honestyChecklist?: HonestyItem[]
}

export type StoryActCategory = 'problem' | 'app' | 'agent' | 'agent_risk' | 'concordium'

export interface StoryBeat {
  id: string
  beatIndex: number // 1 to 5
  actLabel: string
  shortLabel: string
  category: StoryActCategory
  title: string
  subtitle: string
  conceptStory: string
  conceptLesson: string
  conceptDurationMs: number
  illustrationComponent?: ComponentType<{ className?: string; isPlaying?: boolean }>
  steps: ScriptedStep[]
}

export const STORY_BEATS: StoryBeat[] = [
  // -------------------------------------------------------------------------
  // ACT 1: THE PROBLEM (~25s total)
  // -------------------------------------------------------------------------
  {
    id: 'act-1-problem',
    beatIndex: 1,
    actLabel: 'ACT 1 OF 5',
    shortLabel: 'Problem',
    category: 'problem',
    title: 'TRUSTING A STRANGER LOCALLY',
    subtitle: 'Finding someone local means trusting a stranger with your home and your money.',
    conceptStory:
      'Finding someone local means trusting a stranger with your home and your money. Open classifieds and word-of-mouth chats leave you guessing who is nearby, who is vetted, and who stands behind the invoice.',
    conceptLesson:
      'Before payments or AI enter the picture, neighborhood discovery already has a physical proximity and accountability gap.',
    conceptDurationMs: 6000,
    illustrationComponent: Scene1AmakaNeedsPlumber,
    steps: [
      {
        id: 'act-1-step-1',
        route: '/map',
        waitFor: '[data-tour="tour-map"]',
        target: '[data-tour="tour-map"]',
        scrollIntoView: true,
        duration: 9000,
        narration: [
          'Zoomed out across the city, pins are scattered everywhere.',
          'The skilled people exist, yet distance and reliability remain opaque at a glance.',
        ],
      },
      {
        id: 'act-1-step-2',
        route: '/map',
        waitFor: '[data-tour="nav-services"]',
        target: '[data-tour="nav-services"]',
        scrollIntoView: false,
        duration: 9000,
        narration: [
          'Who actually operates inside your radius, at what price, and backed by what identity?',
          'First, structured local discovery tries to organize the chaos.',
        ],
      },
    ],
  },

  // -------------------------------------------------------------------------
  // ACT 2: THE FIX: THE APP + HONEST TURN (32s total: 0:24 - 0:56)
  // -------------------------------------------------------------------------
  {
    id: 'act-2-app-fix',
    beatIndex: 2,
    actLabel: 'ACT 2 OF 5',
    shortLabel: 'The App',
    category: 'app',
    title: 'THE APP FIXES DISCOVERY - UNTIL FORMS BECOME FRICTION',
    subtitle: 'Verified radius search and upfront pricing replace blind calls, yet manual UI still slows emergencies down.',
    conceptStory:
      'ProxID organizes local providers into a ranked directory with real photos, upfront pricing, live PostGIS radius filtering, and Concordium Verified badges.',
    conceptLesson:
      'Even clean directories still demand filters, forms, and tabs when you simply have an urgent problem.',
    conceptDurationMs: 6000,
    illustrationComponent: Scene2TrustAndVerified,
    steps: [
      {
        id: 'act-2-step-1',
        route: '/services',
        waitFor: '[data-tour="nav-services"]',
        target: '[data-tour="tour-service-card"]',
        fallbackTarget: '[data-tour="nav-services"]',
        scrollIntoView: true,
        duration: 7000,
        noteOnSkip: 'Directory ready. Empty accounts show ranked services as soon as local providers list them.',
        narration: [
          'Ranked local services display real photos, transparent pricing, and verified distance within your radius.',
        ],
      },
      {
        id: 'act-2-step-2',
        route: '/services',
        waitFor: '[data-tour="nav-services"]',
        target: '[data-tour="tour-verified-badge"]',
        fallbackTarget: '[data-tour="nav-services"]',
        scrollIntoView: true,
        duration: 6000,
        narration: [
          'Verified badges indicate a person has proved zero-knowledge humanity and adulthood without sharing private IDs.',
        ],
      },
      {
        id: 'act-2-step-3',
        route: '/services',
        waitFor: '[data-tour="tour-category-filter"]',
        target: '[data-tour="tour-category-filter"]',
        scrollIntoView: true,
        duration: 7000,
        narration: [
          'Honest turn: But forms are still friction, and a person with a bursting pipe or a sore back does not want to browse categories and filter sliders.',
        ],
      },
      {
        id: 'act-2-step-4',
        route: '/services',
        waitFor: '[data-tour="tour-offer-service"]',
        target: '[data-tour="tour-offer-service"]',
        scrollIntoView: true,
        duration: 6000,
        narration: [
          'Tradespeople in the field do not want to tap through multi-field forms either. One conversation should do the heavy lifting.',
        ],
      },
    ],
  },

  // -------------------------------------------------------------------------
  // ACT 3: THE FIX: THE AGENT (44s total: 0:56 - 1:40)
  // -------------------------------------------------------------------------
  {
    id: 'act-3-agent-fix',
    beatIndex: 3,
    actLabel: 'ACT 3 OF 5',
    shortLabel: 'The Agent',
    category: 'agent',
    title: 'THE AGENT REPLACES FORMS WITH ONE CONVERSATION',
    subtitle: 'Say "my back hurts", hire in one thread, keep memory across turns, and manage live records.',
    conceptStory:
      'proxidAI translates raw symptoms directly into ranked trades, remembers prior turns even when fallback heuristics run, and executes real create, edit, and delete operations.',
    conceptLesson:
      'Natural language handles discovery, memory, and marketplace CRUD in one continuous assistant thread.',
    conceptDurationMs: 6000,
    illustrationComponent: Scene3VoiceScout,
    steps: [
      {
        id: 'act-3-step-1',
        route: '/agent',
        waitFor: '[data-tour="tour-agent-input"]',
        target: '[data-tour="tour-agent-input"]',
        action: { type: 'fill', value: 'my back hurts' },
        scrollIntoView: true,
        duration: 10000,
        narration: [
          'A person does not guess category names. Typing "my back hurts" maps directly to local physiotherapists and massage therapists.',
          'Even if the upstream language model degrades, deterministic local intent routing keeps search working.',
        ],
      },
      {
        id: 'act-3-step-2',
        route: '/agent',
        waitFor: '[data-tour="tour-agent-input"]',
        target: '[data-tour="tour-agent-input"]',
        action: { type: 'fill', value: 'find me a plumber' },
        scrollIntoView: true,
        duration: 10000,
        narration: [
          'Next, "find me a plumber" invokes tool calls to rank nearby verified providers and surface one-tap shortlist chips.',
          'Full CRUD tools also let users create, update, close, or delete their own jobs and listings right here.',
        ],
      },
      {
        id: 'act-3-step-3',
        route: '/agent',
        waitFor: '[data-tour="tour-agent-input"]',
        target: '[data-tour="tour-agent-input"]',
        action: { type: 'fill', value: 'what did I just ask?' },
        scrollIntoView: true,
        duration: 9000,
        narration: [
          'Conversation memory persists across navigation and page reloads: asking "what did I just ask?" recalls previous turns verbatim.',
        ],
      },
      {
        id: 'act-3-step-4',
        route: '/services',
        waitFor: '[data-tour="nav-services"]',
        target: '[data-tour="tour-service-card"]',
        fallbackTarget: '[data-tour="tour-offer-service"]',
        scrollIntoView: true,
        duration: 9000,
        narration: [
          'A provider asks proxidAI to create a service listing, and it appears live right here on /services -- alongside hand edit, pause, and soft-delete controls.',
        ],
      },
    ],
  },

  // -------------------------------------------------------------------------
  // ACT 4: THE PROBLEM WITH THE AGENT (28s total: 1:40 - 2:08)
  // -------------------------------------------------------------------------
  {
    id: 'act-4-agent-problem',
    beatIndex: 4,
    actLabel: 'ACT 4 OF 5',
    shortLabel: 'Agent Risk',
    category: 'agent_risk',
    title: 'WHY WOULD YOU TRUST THE AGENT WITH YOUR MONEY?',
    subtitle: 'Now an AI agent can book a stranger and try to spend your money. Who is it, what are its limits, and what did it do?',
    conceptStory:
      'Now an AI agent can book a stranger and try to spend your money. Why would you trust the agent either? How do you know it is who it claims to be, what it is allowed to spend, and what it actually did?',
    conceptLesson:
      'Autonomy without cryptographic identity, server-side spending caps, and human consent gates creates an unacceptable blank check.',
    conceptDurationMs: 6000,
    illustrationComponent: Scene8AgentConsentGuards,
    steps: [
      {
        id: 'act-4-step-1',
        route: '/agent',
        waitFor: '[data-tour="tour-agent-identity"]',
        target: '[data-tour="tour-consent"]',
        fallbackTarget: '[data-tour="tour-agent-identity"]',
        scrollIntoView: true,
        duration: 8000,
        narration: [
          'Every payment request and destructive delete halts before execution until an explicit human consent gate approves it.',
          'Server-enforced guardrails apply first: 5,000 CCD per-payment cap, 20,000 CCD daily cap, and a deny-by-default recipient allowlist.',
        ],
      },
      {
        id: 'act-4-step-2',
        route: '/agent',
        waitFor: '[data-tour="tour-mic"]',
        target: '[data-tour="tour-mic"]',
        scrollIntoView: true,
        duration: 7000,
        narration: [
          'Ask proxidAI to delete open jobs or settle a bill, and it names exact affected records and waits for confirmation.',
        ],
      },
      {
        id: 'act-4-step-3',
        route: '/jobs',
        waitFor: '[data-tour="nav-jobs"]',
        target: '[data-tour="nav-jobs"]',
        scrollIntoView: false,
        duration: 7000,
        narration: [
          'Still, UI warnings alone are just software promises. You need cryptographic proof of the human, the agent, the payment, and the log.',
        ],
      },
    ],
  },

  // -------------------------------------------------------------------------
  // ACT 5: THE FIX: CONCORDIUM + CLOSING HONESTY CARD (52s total: 2:08 - 3:00)
  // -------------------------------------------------------------------------
  {
    id: 'act-5-concordium-fix',
    beatIndex: 5,
    actLabel: 'ACT 5 OF 5',
    shortLabel: 'Concordium',
    category: 'concordium',
    title: 'CONCORDIUM GROUNDS HUMANS, AGENTS, PAYMENTS & LOGS',
    subtitle: 'ZK personhood, dual CIS-8004 tokens, three-account x402 settlement, Article 12 audit hashes, and an honest accounting.',
    conceptStory:
      'Concordium closes the accountability loop across all four layers: zero-knowledge human verification, public CIS-8004 agent NFTs, gas-sponsored x402 settlement across three distinct accounts, and immutable Article 12 audit anchoring.',
    conceptLesson:
      'Every claim in ProxID points to an inspectable on-chain record or states honestly where testnet boundaries remain.',
    conceptDurationMs: 6000,
    illustrationComponent: Scene6ConcordiumSettlement,
    steps: [
      {
        id: 'act-5-step-1',
        route: '/profile',
        waitFor: '[data-tour="tour-verification-card"]',
        target: '[data-tour="tour-verification-card"]',
        scrollIntoView: true,
        duration: 9000,
        narration: [
          'Client and provider verify as unique humans over age 18 using Concordium zero-knowledge proofs -- never exposing raw passports.',
        ],
      },
      {
        id: 'act-5-step-2',
        route: '/agent',
        waitFor: '[data-tour="tour-agent-identity"]',
        target: '[data-tour="tour-registry-bar"]',
        fallbackTarget: '[data-tour="tour-agent-identity"]',
        scrollIntoView: true,
        duration: 9000,
        narration: [
          'Both proxidAI (token #1421) and Apex Facility Services Agent (token #1600) are registered on CIS-8004 contract 12802,0.',
          'Each opens with a five-point live verification: official registry, Active status, card URL match, SHA-256 hash match, and NFT owner match.',
        ],
      },
      {
        id: 'act-5-step-3',
        route: '/jobs',
        waitFor: '[data-tour="nav-jobs"]',
        target: '[data-tour="tour-job-card"]',
        fallbackTarget: '[data-tour="nav-jobs"]',
        scrollIntoView: true,
        duration: 9000,
        narration: [
          'Inside the job room, x402 settles across three separate Concordium Testnet accounts: sponsor/agent, human client, and human provider -- yielding a real explorer hash.',
        ],
      },
      {
        id: 'act-5-step-4',
        route: '/activity',
        waitFor: '[data-tour="tour-activity-header"]',
        target: '[data-tour="tour-activity-header"]',
        scrollIntoView: true,
        duration: 9000,
        narration: [
          'Every agent action and settlement produces an EU AI Act Article 12 audit hash anchored to Concordium Testnet via RegisterData.',
        ],
      },
      {
        id: 'act-5-closing-honesty',
        route: '/services',
        waitFor: '[data-tour="nav-services"]',
        target: '[data-tour="nav-services"]',
        duration: 10000,
        isClosingCard: true,
        narration: [
          'Everything verified on Concordium Testnet today -- and what remains honest roadmap before Mainnet launch.',
        ],
        honestyChecklist: [
          {
            status: 'live',
            label: 'Working now: ZK Humanity & >18 Proof',
            detail: 'Real Concordium Identity Verification requests + wallet session binding.',
          },
          {
            status: 'live',
            label: 'Working now: Two CIS-8004 On-Chain Agents',
            detail: 'proxidAI (#1421) & Apex (#1600) on contract 12802,0 with 5-point live hash verification.',
          },
          {
            status: 'live',
            label: 'Working now: 3-Account x402 Settlement & Article 12 Audit',
            detail: 'Gas-sponsored Testnet transfers + salted SHA-256 RegisterData anchors.',
          },
          {
            status: 'live',
            label: 'Working now: Full Entity CRUD & Consent Gates',
            detail: 'Hand edit/delete with Undo + agent CRUD tools gated by server caps and confirmation.',
          },
          {
            status: 'roadmap',
            label: 'Honest roadmap: Concordium Mainnet & Key Vault',
            detail: 'Testnet sponsor key currently signs demo x402 anchoring; Mainnet moves to user-custodied hardware keys.',
          },
          {
            status: 'roadmap',
            label: 'Honest roadmap: Peer-to-Peer Vouching Smart Contract',
            detail: 'Community cryptographic vouching contract is designed for Mainnet migration.',
          },
        ],
      },
    ],
  },
]

export const TOTAL_TOUR_DURATION_MS = STORY_BEATS.reduce(
  (sum, beat) =>
    sum + beat.conceptDurationMs + beat.steps.reduce((stepSum, step) => stepSum + step.duration, 0),
  0,
)

export function getCueOffsetSeconds(actIndex: number, stepIndex: number): number {
  let elapsedMs = 0
  for (let i = 0; i < STORY_BEATS.length; i += 1) {
    const beat = STORY_BEATS[i]
    if (!beat) continue
    if (i < actIndex) {
      elapsedMs += beat.conceptDurationMs
      for (const s of beat.steps) elapsedMs += s.duration
    } else if (i === actIndex) {
      if (stepIndex >= 0) {
        elapsedMs += beat.conceptDurationMs
        for (let j = 0; j < stepIndex && j < beat.steps.length; j += 1) {
          elapsedMs += beat.steps[j]?.duration ?? 0
        }
      }
      break
    }
  }
  return Math.round(elapsedMs / 1000)
}

export function formatSecondsCue(seconds: number): string {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${String(s).padStart(2, '0')}`
}
