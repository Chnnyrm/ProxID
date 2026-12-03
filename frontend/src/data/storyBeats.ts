/**
 * storyBeats.ts - Five-Act Complete Hackathon Demo & Tour (3:00 / 180s).
 *
 * Designed so hitting Play on ?demo=1 walks judges through the full narrative AND
 * showcases every Concordium solution, YouTube workshop deliverable, brief requirement,
 * and live proof screenshot/tx hash without leaving the tour:
 * - Act 1 (0:00 - 0:22): The Problem (chaotic local map & stranger trust)
 * - Act 2 (0:22 - 0:54): The App + Full CRUD + Honest Turn on manual forms
 * - Act 3 (0:54 - 1:38): proxidAI (symptoms, memory, CRUD tools, Background Web Push via IndexedDB)
 * - Act 4 (1:38 - 2:02): The Problem with an Unchecked Agent (caps, allowlist, consent gates)
 * - Act 5 (2:02 - 3:00): Concordium End-to-End (ZK 18+, CIS-8004 #1421 & #1600, x402 3-account tx,
 *                        Article 12 RegisterData anchor) + Honest Closing Card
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

export interface EvidenceImage {
  src: string
  caption: string
  alt: string
}

export interface EvidenceSpec {
  headline: string
  badges: string[]
  summary: string
  images: EvidenceImage[]
  facts: Array<{ label: string; value: string }>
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
  isEvidenceCard?: boolean
  evidence?: EvidenceSpec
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
  // ACT 1: THE PROBLEM (22s total: 0:00 - 0:22)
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
      'Finding someone local means trusting a stranger with your home and your money. Open classifieds and chat groups leave you guessing who actually lives nearby, who is vetted, and who stands behind the payment.',
    conceptLesson:
      'Before payments or AI enter the picture, neighborhood discovery has a physical proximity and accountability gap.',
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
          'Every pin is plotted at its actual GPS coordinate -- centered on your YOU profile pin.',
          'Zooming out reveals providers and jobs across the city, yet trust remains invisible at a glance.',
        ],
      },
      {
        id: 'act-1-step-2',
        route: '/map',
        waitFor: '[data-tour="nav-services"]',
        target: '[data-tour="nav-services"]',
        scrollIntoView: false,
        duration: 7000,
        narration: [
          'Who is inside your radius, at what rate, and verified on-chain? Structured local discovery tackles that first.',
        ],
      },
    ],
  },

  // -------------------------------------------------------------------------
  // ACT 2: THE APP + FULL CRUD + HONEST TURN (32s total: 0:22 - 0:54)
  // -------------------------------------------------------------------------
  {
    id: 'act-2-app-fix',
    beatIndex: 2,
    actLabel: 'ACT 2 OF 5',
    shortLabel: 'The App',
    category: 'app',
    title: 'THE APP FIXES DISCOVERY - UNTIL FORMS BECOME FRICTION',
    subtitle: 'Verified radius search, upfront pricing, and full manual CRUD replace blind guessing -- yet forms still slow emergencies.',
    conceptStory:
      'ProxID organizes nearby workers into ranked listings with real photos, PostGIS distance filtering, verified human badges, and complete edit, pause, soft-delete, and Undo controls on every entity.',
    conceptLesson:
      'Even well-structured directories still force people in emergencies through filters, sliders, and multi-field forms.',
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
        noteOnSkip: 'Directory ready. Empty accounts populate as local providers publish listings.',
        narration: [
          'Ranked local services display real Cloudinary photos, upfront NGN pricing, and exact distance.',
        ],
      },
      {
        id: 'act-2-step-2',
        route: '/services',
        waitFor: '[data-tour="nav-services"]',
        target: '[data-tour="tour-verified-badge"]',
        fallbackTarget: '[data-tour="nav-services"]',
        scrollIntoView: true,
        duration: 7000,
        narration: [
          'Verified badges prove ZK adulthood, and owners have full hand Edit, Pause, Soft-Delete, and Undo controls.',
        ],
      },
      {
        id: 'act-2-step-3',
        route: '/services',
        waitFor: '[data-tour="tour-category-filter"]',
        target: '[data-tour="tour-category-filter"]',
        scrollIntoView: true,
        duration: 6000,
        narration: [
          'Honest turn: A person with a bursting pipe or sore back does not want to hunt through category tabs and radius sliders.',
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
          'Tradespeople on the road do not want five-field forms either. One conversation should replace the friction.',
        ],
      },
    ],
  },

  // -------------------------------------------------------------------------
  // ACT 3: THE AGENT + BACKGROUND WEB PUSH (44s total: 0:54 - 1:38)
  // -------------------------------------------------------------------------
  {
    id: 'act-3-agent-fix',
    beatIndex: 3,
    actLabel: 'ACT 3 OF 5',
    shortLabel: 'The Agent',
    category: 'agent',
    title: 'PROXIDAI + VOICE + BACKGROUND WEB PUSH',
    subtitle: 'Symptoms, 26 tools (search + full CRUD), persistent memory, and Android background Web Push via IndexedDB.',
    conceptStory:
      'proxidAI maps plain symptoms directly to trades, runs 17 discovery/payment tools + 9 CRUD tools, retains conversation memory across reloads even under LLM fallback, and handles Web Push replies with zero open tabs.',
    conceptLesson:
      'Conversational intelligence covers discovery, editing/deleting records, and offline background mobile notifications.',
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
        duration: 8000,
        narration: [
          'Typing "my back hurts" routes directly to local physiotherapists and massage therapists -- even in deterministic fallback mode.',
        ],
      },
      {
        id: 'act-3-step-2',
        route: '/agent',
        waitFor: '[data-tour="tour-agent-input"]',
        target: '[data-tour="tour-agent-input"]',
        action: { type: 'fill', value: 'find me a plumber' },
        scrollIntoView: true,
        duration: 8000,
        narration: [
          'Asking "find me a plumber" runs PostGIS tools + surfaces shortlist chips alongside full CRUD tools.',
        ],
      },
      {
        id: 'act-3-step-3',
        route: '/agent',
        waitFor: '[data-tour="tour-agent-input"]',
        target: '[data-tour="tour-agent-input"]',
        action: { type: 'fill', value: 'what did I just ask?' },
        scrollIntoView: true,
        duration: 7000,
        narration: [
          'Thread memory persists in PostgreSQL across page navigation and reloads.',
        ],
      },
      {
        id: 'act-3-step-4',
        route: '/services',
        waitFor: '[data-tour="nav-services"]',
        target: '[data-tour="tour-service-card"]',
        fallbackTarget: '[data-tour="tour-offer-service"]',
        scrollIntoView: true,
        duration: 7000,
        narration: [
          'Listings and jobs created via proxidAI land live here immediately -- and owners can edit, close, or delete them anytime.',
        ],
      },
      {
        id: 'act-3-step-5-web-push',
        route: '/agent',
        waitFor: '[data-tour="nav-agent"]',
        target: '[data-tour="nav-agent"]',
        duration: 8000,
        isEvidenceCard: true,
        narration: [
          'Background Service Worker execution with IndexedDB authentication and inline replies.',
        ],
        evidence: {
          headline: 'Background Web Push + IndexedDB + Inline Agent Reply',
          badges: ['VAPID Service Worker (sw.js)', 'IndexedDB proxid_auth', 'EXECUTE Push Actions'],
          summary:
            'Because localStorage is blocked inside Service Workers, sw.js reads the bearer token from IndexedDB to run Apply/Dismiss actions and inline proxidAI replies on Android even when all browser tabs are closed.',
          images: [
            {
              src: '/tour-evidence/13-notification.png',
              caption: 'Rich banner alert with Apply, Dismiss, and inline reply input',
              alt: 'Android rich-media Web Push notification with banner, Apply, Dismiss, and inline reply',
            },
            {
              src: '/tour-evidence/14-notification-followup.png',
              caption: 'Follow-up proxidAI shortlist notification delivered in background',
              alt: 'Follow-up Android Chrome push notification returned by proxidAI after inline reply',
            },
          ],
          facts: [
            { label: 'EXECUTE Actions', value: 'apply, approve, decline, dismiss, remind' },
            { label: 'Inline Reply', value: 'Routes directly to POST /api/v1/agent/run' },
          ],
        },
      },
    ],
  },

  // -------------------------------------------------------------------------
  // ACT 4: THE PROBLEM WITH THE AGENT (24s total: 1:38 - 2:02)
  // -------------------------------------------------------------------------
  {
    id: 'act-4-agent-problem',
    beatIndex: 4,
    actLabel: 'ACT 4 OF 5',
    shortLabel: 'Agent Risk',
    category: 'agent_risk',
    title: 'WHY WOULD YOU TRUST AN UNCHECKED AGENT?',
    subtitle: 'Now an AI can book strangers and spend money. Without strict guardrails, autonomy becomes a blank check.',
    conceptStory:
      'Now an AI agent can book a stranger and try to spend your money. Why trust the agent? Without explicit confirmation, server caps, recipient allowlists, and cryptographic proof, an agent is just software risk.',
    conceptLesson:
      'Spend guards, ownership checks, and confirmation gates stop silent errors -- then Concordium anchors every layer on-chain.',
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
        duration: 7000,
        narration: [
          'Every spend halts at the human consent gate: 5,000 CCD/tx cap, 20,000 CCD daily cap, deny-by-default allowlist, self-pay block.',
        ],
      },
      {
        id: 'act-4-step-2',
        route: '/agent',
        waitFor: '[data-tour="tour-mic"]',
        target: '[data-tour="tour-mic"]',
        scrollIntoView: true,
        duration: 6000,
        narration: [
          'Destructive CRUD prompts like "delete my open jobs" inspect targets and require explicit user confirmation.',
        ],
      },
      {
        id: 'act-4-step-3',
        route: '/jobs',
        waitFor: '[data-tour="nav-jobs"]',
        target: '[data-tour="nav-jobs"]',
        scrollIntoView: false,
        duration: 5000,
        narration: [
          'UI guardrails alone are software promises. Next: every actor, token, payment, and log verified on Concordium.',
        ],
      },
    ],
  },

  // -------------------------------------------------------------------------
  // ACT 5: EVERY CONCORDIUM SOLUTION + HONEST CLOSE (58s total: 2:02 - 3:00)
  // -------------------------------------------------------------------------
  {
    id: 'act-5-concordium-fix',
    beatIndex: 5,
    actLabel: 'ACT 5 OF 5',
    shortLabel: 'Concordium',
    category: 'concordium',
    title: 'CONCORDIUM GROUNDS HUMANS, AGENTS, X402 & AUDIT LOGS',
    subtitle: 'ZK personhood, dual CIS-8004 tokens (#1421 & #1600), 3-account x402 settlement, and Article 12 RegisterData.',
    conceptStory:
      'Concordium ties all four layers together: domain-bound ZK personhood (>18), two CIS-8004 agent NFTs on contract 12802,0, sponsored 3-account x402 payments, and salted EU AI Act Article 12 RegisterData anchors.',
    conceptLesson:
      'Every claim points directly to verifiable Concordium Testnet state -- alongside an honest Testnet-vs-Mainnet ledger.',
    conceptDurationMs: 5000,
    illustrationComponent: Scene6ConcordiumSettlement,
    steps: [
      {
        id: 'act-5-step-1-zk',
        route: '/profile',
        waitFor: '[data-tour="tour-verification-card"]',
        target: '[data-tour="tour-verification-card"]',
        duration: 8000,
        isEvidenceCard: true,
        narration: [
          'Concordium ID zero-knowledge proof of unique personhood and 18+ age -- zero PII stored.',
        ],
        evidence: {
          headline: 'Concordium ZK Personhood & Domain-Bound Nonce Guard',
          badges: ['@concordium/verification-web-ui 0.2.1', 'TTL 300s Single-Use Nonce', 'Android + iOS Deep Links'],
          summary:
            'Tracks 7 live wallet SDK states across desktop QR and mobile wallet deep links, bound strictly to CONCORDIUM_BOUND_DOMAIN with single-use replay protection.',
          images: [
            {
              src: '/tour-evidence/06-verification.png',
              caption: 'Live Concordium identity verification card & ZK proof state',
              alt: 'Profile page Concordium ZK verification card and proof status',
            },
          ],
          facts: [
            { label: 'Bound Domain', value: 'proxid-psi.vercel.app (replay-protected)' },
            { label: 'PII Stored', value: '0 bytes (only verifier reference + boolean)' },
          ],
        },
      },
      {
        id: 'act-5-step-2-live-agents',
        route: '/agent',
        waitFor: '[data-tour="tour-agent-identity"]',
        target: '[data-tour="tour-registry-bar"]',
        fallbackTarget: '[data-tour="tour-agent-identity"]',
        scrollIntoView: true,
        duration: 7000,
        narration: [
          'Live in /agent: B2C proxidAI (#1421) and B2B Apex (#1600) run a 5-point check (registry, active status, URL, SHA-256 hash, owner).',
        ],
      },
      {
        id: 'act-5-step-3-registry-proof',
        route: '/agent',
        waitFor: '[data-tour="nav-agent"]',
        target: '[data-tour="nav-agent"]',
        duration: 9000,
        isEvidenceCard: true,
        narration: [
          'Independent verification on Concordium Testnet CIS-8004 Registry contract 12802,0.',
        ],
        evidence: {
          headline: 'CIS-8004 Official Registry: Both Agents Minted Under 3LGn...tLgXW',
          badges: ['Contract 12802,0', 'proxidAI #1421 (B2C)', 'Apex #1600 (B2B)'],
          summary:
            'Independent Concordium Agent Registry captures showing both agents deployed under owner 3LGnFKnaQpMCsTUd3LhefNJ1Fain5d4A31i3ZTzuRhzE9tLgXW out of 1,647 Testnet agents (mint tx 2385d5b4...c683a0).',
          images: [
            {
              src: '/tour-evidence/16-registry-dashboard.png',
              caption: 'Registry Dashboard: Owner 3LGn... (#1600, #1421, #1422)',
              alt: 'Concordium Agent Registry dashboard showing owner tokens 1600, 1421, 1422',
            },
            {
              src: '/tour-evidence/17-registry-apex.png',
              caption: 'Token #1600: Apex Facility Services Agent',
              alt: 'Concordium Agent Registry detail page for Apex Facility Services Agent #1600',
            },
            {
              src: '/tour-evidence/19-registry-1421.png',
              caption: 'Token #1421: proxidAI Consumer Agent',
              alt: 'Concordium Agent Registry detail page for proxidAI #1421',
            },
          ],
          facts: [
            { label: '5-Point Tamper Check', value: 'Detects hash drift side-by-side in UI' },
            { label: 'Mint Endpoint', value: 'Node POST /register-agent + CIS-8004 MCP' },
          ],
        },
      },
      {
        id: 'act-5-step-4-x402',
        route: '/jobs',
        waitFor: '[data-tour="nav-jobs"]',
        target: '[data-tour="nav-jobs"]',
        duration: 10000,
        isEvidenceCard: true,
        narration: [
          'Gas-sponsored x402 settlement across 3 distinct Concordium Testnet accounts.',
        ],
        evidence: {
          headline: 'Three-Role Gas-Sponsored x402 Settlement on Concordium Testnet',
          badges: ['@x402/concordium 2.32.0', 'Canonical SHA-256 Consent', '0 Fee for User'],
          summary:
            'HTTP 402 payment requirements are gated by human consent and settled on-chain across 3 separate Testnet accounts: Sponsor (3LGn...) pays gas, Payer (4EuB...) sends 1.000000 CCD, Provider (4nk2...) receives.',
          images: [
            {
              src: '/tour-evidence/07-payment.png',
              caption: 'Job Room Verify & Pay settled receipt & explorer link',
              alt: 'Job Room Verify and Pay panel showing settled payment and transaction hash',
            },
            {
              src: '/tour-evidence/09-explorer.png',
              caption: 'CCDExplorer: Sponsored Transfer (Sender 19901 -> Sponsor 19688)',
              alt: 'CCDExplorer sponsored transaction d01b showing 1.000000 CCD transfer',
            },
          ],
          facts: [
            { label: '3-Role Settlement Hash', value: '82e63669...f726fa12 (and cf44be15...)' },
            { label: 'Safety Checks', value: 'Self-pay blocked; 5k/tx & 20k/day caps' },
          ],
        },
      },
      {
        id: 'act-5-step-5-audit',
        route: '/activity',
        waitFor: '[data-tour="tour-activity-header"]',
        target: '[data-tour="tour-activity-header"]',
        duration: 9000,
        isEvidenceCard: true,
        narration: [
          'EU AI Act Article 12 continuous logging + GDPR Article 17 RegisterData anchor.',
        ],
        evidence: {
          headline: 'EU AI Act Article 12 & GDPR Article 17: On-Chain RegisterData Anchors',
          badges: ['Salted SHA-256 payload_hash', 'FORBIDDEN_FIELDS scrubbed', '60+ Anchored Rows'],
          summary:
            'Every consequential action strips PII, hashes payload with a unique nonce, and anchors 32-byte digests via RegisterData (batch tx a122fabc...e2e6bf anchored 50 records; erasing PostgreSQL leaves un-invertible on-chain proof).',
          images: [
            {
              src: '/tour-evidence/08-activity.png',
              caption: '/activity immutable salted audit log & Concordium batch anchor',
              alt: 'Activity audit trail showing salted record hashes and Testnet anchor state',
            },
          ],
          facts: [
            { label: 'Live Anchored Batch', value: 'a122fabcd007af64b270...331e2e6bf (50 rows)' },
            { label: 'Facilitator Guard', value: 'POST /audit/anchor-pending raises 503 if unconfigured' },
          ],
        },
      },
      {
        id: 'act-5-closing-honesty',
        route: '/services',
        waitFor: '[data-tour="nav-services"]',
        target: '[data-tour="nav-services"]',
        duration: 10000,
        isClosingCard: true,
        narration: [
          'Everything verified on Concordium Testnet today -- and transparent Mainnet roadmap.',
        ],
        honestyChecklist: [
          {
            status: 'live',
            label: 'Working now: ZK Humanity & >18 Proof',
            detail: 'Domain-bound Concordium ID requests + 7-state SDK + mobile deep links.',
          },
          {
            status: 'live',
            label: 'Working now: Two CIS-8004 Agents (#1421 & #1600)',
            detail: 'Registered on contract 12802,0 with 5-point live SHA-256 tamper verification.',
          },
          {
            status: 'live',
            label: 'Working now: 3-Role x402 + Art. 12 RegisterData',
            detail: 'Sponsored Testnet transfers (82e63669...) & batch anchors (a122fabc...).',
          },
          {
            status: 'live',
            label: 'Working now: Full CRUD, Real Map & Background Push',
            detail: '26 agent tools + hand Undo CRUD, exact GPS pins, IndexedDB inline reply push.',
          },
          {
            status: 'roadmap',
            label: 'Honest roadmap: Concordium Mainnet & Key Vault',
            detail: 'Testnet sponsor key currently signs demo anchoring; Mainnet moves to hardware custody.',
          },
          {
            status: 'roadmap',
            label: 'Honest roadmap: Vouching & Hash Sync',
            detail: 'Peer-to-peer vouching contracts & re-minting updated CIS-8004 card hashes on Mainnet.',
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
