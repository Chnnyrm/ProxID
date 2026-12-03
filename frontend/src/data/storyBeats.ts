/**
 * storyBeats.ts - Two-Act 2D Animated Concordium & Trusted Agents Demo (3:00 / 180s).
 *
 * Strictly visual-first: every concern and every Concordium solution pairs a dedicated
 * 2D animated character illustration or live UI spotlight with <= 15 words of copy,
 * official Concordium branding/badges, full-width proof screenshots, and Explorer links.
 *
 * Time split:
 * - Act 1 (Setup, 0:00 - 0:45 = 45,000 ms)
 * - Act 2 (Concordium, 0:45 - 3:00 = 135,000 ms)
 * Total = 180,000 ms (3:00 exact). Pure ASCII only.
 */

import type { ComponentType } from 'react'
import {
  Scene1AmakaNeedsPlumber,
  Scene6ConcordiumSettlement,
  Scene7ZeroKnowledgeIdentity,
  Scene8AgentConsentGuards,
  Scene9AgentToTheRescue,
  Scene10Cis8004AgentOwner,
  Scene11ThreeRoleRelay,
  Scene12AuditShredder,
  Scene13HonestBoundary,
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

export interface EvidenceComparison {
  leftTitle: string
  leftItems: string[]
  rightTitle: string
  rightItems: string[]
}

export interface EvidenceBanner {
  badgeLabel: string
  tone: 'live' | 'warning' | 'not_used'
  statement: string
  showConcordiumBadge?: boolean
}

export interface EvidenceLink {
  label: string
  url: string
}

export interface EvidenceSpec {
  headline: string
  sectionLabel: string
  summary: string
  illustrationComponent?: ComponentType<{ className?: string }>
  images: EvidenceImage[]
  artefactBanner?: EvidenceBanner
  comparison?: EvidenceComparison
  externalLink?: EvidenceLink
}

export interface ScriptedStep {
  id: string
  stepTitle: string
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
  showConcordiumBadge?: boolean
  illustrationComponent?: ComponentType<{ className?: string }>
  externalLink?: EvidenceLink
  isEvidenceCard?: boolean
  evidence?: EvidenceSpec
  isClosingCard?: boolean
  closingQuote?: string
  honestyChecklist?: HonestyItem[]
}

export type StoryActCategory = 'setup' | 'concordium'

export interface StoryBeat {
  id: string
  beatIndex: number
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
  // ACT 1: SETUP (45,000 ms: 0:00 - 0:45)
  // -------------------------------------------------------------------------
  {
    id: 'act-1-setup',
    beatIndex: 1,
    actLabel: 'ACT 1 OF 2',
    shortLabel: 'Setup (0:45)',
    category: 'setup',
    title: 'A STRANGER AT YOUR DOOR',
    subtitle: 'Stranger risk -> app discovery -> AI takes over -> consent stops.',
    conceptStory: 'Hiring locally means letting an unverified stranger into your home.',
    conceptLesson: 'Watch the problem unfold -- then how Concordium solves it.',
    conceptDurationMs: 10000,
    illustrationComponent: Scene1AmakaNeedsPlumber,
    steps: [
      {
        id: 'act-1-step-1-map',
        stepTitle: 'APP SOLVES MAP DISCOVERY',
        route: '/map',
        waitFor: '[data-tour="tour-map"]',
        target: '[data-tour="tour-map"]',
        scrollIntoView: true,
        duration: 4000,
        narration: ['Our app maps real local pros right around your YOU pin.'],
      },
      {
        id: 'act-1-step-2-services',
        stepTitle: 'BUT FILTERS SLOW EMERGENCIES',
        route: '/services',
        waitFor: '[data-tour="nav-services"]',
        target: '[data-tour="tour-verified-badge"]',
        fallbackTarget: '[data-tour="tour-service-card"]',
        scrollIntoView: true,
        duration: 4000,
        showConcordiumBadge: true,
        narration: ['Workers show verified badges, yet filters still add emergency friction.'],
      },
      {
        id: 'act-1-step-3-agent-shortlist',
        stepTitle: 'THE AGENT DOES IT IN ONE SENTENCE',
        route: '/agent',
        waitFor: '[data-tour="nav-agent"]',
        target: '[data-tour="tour-agent-input"]',
        duration: 8000,
        isEvidenceCard: true,
        narration: ['Say "my back hurts": proxidAI picks verified pros with one Hire tap.'],
        evidence: {
          sectionLabel: 'ACT 1 // AI TAKES OVER',
          headline: 'ONE SENTENCE: "MY BACK HURTS"',
          summary: 'proxidAI skips menus, queries PostGIS, and returns a one-tap Hire chip.',
          illustrationComponent: Scene9AgentToTheRescue,
          images: [
            {
              src: '/tour-evidence/04-agent-shortlist.png',
              caption: 'Live shortlist & search_providers action chip',
              alt: 'proxidAI shortlist with Hire Kosi Adeyemi action chip',
            },
          ],
        },
      },
      {
        id: 'act-1-step-4-agent-memory',
        stepTitle: 'REMEMBERS ACROSS ROUTES',
        route: '/agent',
        waitFor: '[data-tour="tour-agent-input"]',
        target: '[data-tour="tour-agent-input"]',
        action: { type: 'fill', value: 'what did I just ask?' },
        scrollIntoView: true,
        duration: 6000,
        narration: ['Conversation memory persists -- yet trusting an AI raises urgent questions.'],
      },
      {
        id: 'act-1-step-5-consent-gate',
        stepTitle: 'THE AGENT HALTS AT MONEY',
        route: '/agent',
        waitFor: '[data-tour="tour-agent-identity"]',
        target: '[data-tour="tour-consent"]',
        fallbackTarget: '[data-tour="tour-agent-identity"]',
        scrollIntoView: false,
        duration: 7000,
        narration: ['When an agent spends money, transfers stop right at human consent.'],
      },
      {
        id: 'act-1-step-6-agent-hinge',
        stepTitle: 'WHY TRUST AN AI WITH MONEY?',
        route: '/agent',
        waitFor: '[data-tour="nav-agent"]',
        target: '[data-tour="nav-agent"]',
        duration: 6000,
        isEvidenceCard: true,
        narration: ['An AI that moves your money needs cryptographic proof, not promises.'],
        evidence: {
          sectionLabel: 'ACT 1 // THE HINGE INTO CONCORDIUM',
          headline: 'WHO OWNS IT? IS A HUMAN REAL?',
          summary: 'An AI that moves money cannot be trusted on our word alone.',
          illustrationComponent: Scene8AgentConsentGuards,
          images: [],
          artefactBanner: {
            badgeLabel: 'NEXT: 2M 15S ON CONCORDIUM TESTNET',
            tone: 'warning',
            showConcordiumBadge: true,
            statement: 'Who owns the agent, ZK human ID, sponsored x402, and audit logs.',
          },
        },
      },
    ],
  },

  // -------------------------------------------------------------------------
  // ACT 2: CONCORDIUM (135,000 ms: 0:45 - 3:00)
  // -------------------------------------------------------------------------
  {
    id: 'act-2-concordium',
    beatIndex: 2,
    actLabel: 'ACT 2 OF 2',
    shortLabel: 'Concordium (2:15)',
    category: 'concordium',
    title: 'CONCORDIUM PROVES EVERY LAYER',
    subtitle: 'Identity -> Agent Registry -> Sponsored x402 -> Article 12 Trails.',
    conceptStory: 'Every question from Act 1 maps directly to live Concordium proofs.',
    conceptLesson: 'Real identities, real tokens, real hashes, zero mockups.',
    conceptDurationMs: 5000,
    illustrationComponent: Scene6ConcordiumSettlement,
    steps: [
      // 2.1 Identity (32s: 0:50 - 1:22)
      {
        id: 'act-2-1a-sdk-modal',
        stepTitle: 'VERIFY & ACCESS SDK',
        route: '/profile',
        waitFor: '[data-tour="tour-verification-card"]',
        target: '[data-tour="tour-verification-card"]',
        duration: 12000,
        isEvidenceCard: true,
        narration: ['Verify & Access tracks 7 wallet states, 300s bound nonces, and deep links.'],
        evidence: {
          sectionLabel: '2.1 IDENTITY // CONCORDIUM ID SDK',
          headline: '7 SDK STATES, 300S NONCE & DEEP LINKS',
          summary: 'Domain-bound QR and mobile wallet verification lives right on /profile.',
          illustrationComponent: Scene7ZeroKnowledgeIdentity,
          images: [
            {
              src: '/tour-evidence/06-verification.png',
              caption: '/profile ZK Verification panel in VERIFIED state',
              alt: 'Profile page Concordium ZK verification card',
            },
          ],
        },
      },
      {
        id: 'act-2-1b-profile-live',
        stepTitle: 'LIVE ZK IDENTITY ON /PROFILE',
        route: '/profile',
        waitFor: '[data-tour="tour-verification-card"]',
        target: '[data-tour="tour-verification-card"]',
        scrollIntoView: true,
        duration: 12000,
        showConcordiumBadge: true,
        narration: ['Right here on /profile, people prove 18+ humanity in seconds.'],
      },
      {
        id: 'act-2-1c-zk-proofs',
        stepTitle: 'PROVEN WITHOUT REVEALING PII',
        route: '/profile',
        waitFor: '[data-tour="tour-verification-card"]',
        target: '[data-tour="tour-verification-card"]',
        duration: 8000,
        isEvidenceCard: true,
        narration: ['Zero-knowledge proves unique 18+ personhood without exposing name, birthday, or address.'],
        evidence: {
          sectionLabel: '2.1 IDENTITY // ZERO-KNOWLEDGE PROOFS',
          headline: 'PROVEN IN ZK VS NEVER REVEALED',
          summary: 'Proves unique human and age 18+ while keeping 0 bytes of personal data.',
          illustrationComponent: Scene7ZeroKnowledgeIdentity,
          images: [],
          comparison: {
            leftTitle: 'PROVEN BY ZK STATEMENT',
            leftItems: ['Unique human personhood', 'Age >= 18 verified'],
            rightTitle: 'NEVER REVEALED (0 BYTES)',
            rightItems: ['Name, birth date & address', 'Government ID documents'],
          },
        },
      },

      // 2.2 Agent Identity (38s: 1:22 - 2:00)
      {
        id: 'act-2-2a-registry',
        stepTitle: 'WHO OWNS THE AGENTS? CIS-8004',
        route: '/agent',
        waitFor: '[data-tour="nav-agent"]',
        target: '[data-tour="nav-agent"]',
        duration: 10000,
        isEvidenceCard: true,
        narration: ['Concordium Registry (12802,0) owns both proxidAI #1421 and Apex #1600 on-chain.'],
        evidence: {
          sectionLabel: '2.2 AGENT IDENTITY // CIS-8004 REGISTRY',
          headline: 'TOKENS #1421 & #1600 ON 12802,0',
          summary: 'Concordium official registry shows owner 3LGn...tLgXW for both proxidAI and Apex.',
          illustrationComponent: Scene10Cis8004AgentOwner,
          images: [
            {
              src: '/tour-evidence/16-registry-dashboard.png',
              caption: 'Official Testnet Agent Registry Dashboard (#1600, #1421, #1422)',
              alt: 'Concordium Agent Registry dashboard showing owner 3LGn',
            },
          ],
          externalLink: {
            label: 'Open CIS-8004 Dashboard ->',
            url: 'https://agent-registry.concordium.com/dashboard?network=testnet',
          },
        },
      },
      {
        id: 'act-2-2b-agent-card',
        stepTitle: 'AGENT CARD & REGISTRY DETAIL',
        route: '/agent',
        waitFor: '[data-tour="nav-agent"]',
        target: '[data-tour="nav-agent"]',
        duration: 9000,
        isEvidenceCard: true,
        narration: ['Each token binds its public JSON Agent Card, skills, and owner wallet.'],
        evidence: {
          sectionLabel: '2.2 AGENT IDENTITY // AGENT CARD JSON',
          headline: 'AGENT #1600 METADATA HASH & CARD URL',
          summary: 'Links /apex-agent-card.json and /agent-card.json directly inside the registry record.',
          images: [
            {
              src: '/tour-evidence/17-registry-apex.png',
              caption: 'Registry Detail #1600 with on-chain hash & card URL',
              alt: 'Concordium Agent Registry detail page for token 1600',
            },
          ],
          externalLink: {
            label: 'View apex-agent-card.json ->',
            url: 'https://proxid-psi.vercel.app/apex-agent-card.json',
          },
        },
      },
      {
        id: 'act-2-2c-five-point',
        stepTitle: 'LIVE 5-POINT TAMPER CHECK',
        route: '/agent',
        waitFor: '[data-tour="nav-agent"]',
        target: '[data-tour="nav-agent"]',
        duration: 10000,
        isEvidenceCard: true,
        narration: ['Live 5-point check inspects registry, status, URL, SHA-256 bytes, and flags drift.'],
        evidence: {
          sectionLabel: '2.2 AGENT IDENTITY // 5-POINT VERIFICATION',
          headline: 'REAL 4/5 CHECK SHOWING HASH DRIFT',
          summary: 'Compares served card SHA-256 against chain bytes and flags real mismatches honestly.',
          images: [
            {
              src: '/tour-evidence/05-agent-identity.png',
              caption: 'Live /agent verifier showing HASH MISMATCH DETECTED side-by-side',
              alt: '5-point CIS-8004 verification card showing 4 of 5 passed and hash mismatch',
            },
          ],
        },
      },
      {
        id: 'act-2-2d-mcp-badge',
        stepTitle: 'MCP MINT + VERIFIED BADGE',
        route: '/agent',
        waitFor: '[data-tour="nav-agent"]',
        target: '[data-tour="nav-agent"]',
        duration: 9000,
        isEvidenceCard: true,
        narration: ['Agent Registry MCP builds unsigned txs, /register-agent signs, badge shows live.'],
        evidence: {
          sectionLabel: '2.2 AGENT IDENTITY // MCP & BADGE',
          headline: 'MCP + /REGISTER-AGENT + CONCORDIUM BADGE',
          summary: 'Hosted MCP builds the transaction; Node POST /register-agent signs for #1421 & #1600.',
          images: [
            {
              src: '/tour-evidence/19-registry-1421.png',
              caption: 'Token #1421 proxidAI official CIS-8004 detail page',
              alt: 'Concordium Agent Registry detail page for token 1421',
            },
          ],
          artefactBanner: {
            badgeLabel: 'BADGE SHOWN ACROSS PROFILE, SERVICES & JOBS',
            tone: 'live',
            showConcordiumBadge: true,
            statement: 'Agent Registry MCP (build_register) + Node /register-agent mint.',
          },
        },
      },

      // 2.3 Payments (30s: 2:00 - 2:30)
      {
        id: 'act-2-3a-x402-flow',
        stepTitle: 'X402 PAYMENT PROTOCOL',
        route: '/jobs',
        waitFor: '[data-tour="nav-jobs"]',
        target: '[data-tour="nav-jobs"]',
        duration: 10000,
        isEvidenceCard: true,
        narration: ['HTTP 402 request meets human consent signature, settling natively over @x402/concordium.'],
        evidence: {
          sectionLabel: '2.3 PAYMENTS // HTTP 402 SETTLEMENT',
          headline: '402 QUOTE -> CONSENT -> TESTNET SETTLEMENT',
          summary: 'Job Room Verify & Pay captures consent hash and settles TX cf44be15...730b9ff.',
          illustrationComponent: Scene6ConcordiumSettlement,
          images: [
            {
              src: '/tour-evidence/07-payment.png',
              caption: 'Job Room Verify & Pay settled receipt & explorer link',
              alt: 'Job Room payment panel with settled transaction hash',
            },
          ],
          externalLink: {
            label: 'View Settlement TX on CCDExplorer ->',
            url: 'https://ccdexplorer.io/testnet/transaction/cf44be15d99adc9d8427a2962ec208b4a548e90c432942bbc78e82544730b9ff',
          },
        },
      },
      {
        id: 'act-2-3b-sponsored-exchange',
        stepTitle: 'SPONSORED 3-ROLE TX & APEX',
        route: '/jobs',
        waitFor: '[data-tour="nav-jobs"]',
        target: '[data-tour="nav-jobs"]',
        duration: 11000,
        isEvidenceCard: true,
        narration: ['Sponsor 3LGn pays gas, 4EuB sends, 4nk2 receives -- Apex settles identically.'],
        evidence: {
          sectionLabel: '2.3 PAYMENTS // 3 ACCOUNTS + APEX EXCHANGE',
          headline: 'SPONSORED 3-ROLE SETTLEMENT ON CCDEXPLORER',
          summary: 'Sponsor 19688 covers gas for Payer 19901 -> Provider; Apex exchange uses this flow.',
          illustrationComponent: Scene11ThreeRoleRelay,
          images: [
            {
              src: '/tour-evidence/09-explorer.png',
              caption: 'CCDExplorer Sponsored Transfer (TX d01bedd0..., 3-Role TX 82e63669...)',
              alt: 'CCDExplorer sponsored account transaction page',
            },
          ],
          externalLink: {
            label: 'Inspect Sponsored TX on CCDExplorer ->',
            url: 'https://ccdexplorer.io/testnet/transaction/d01bedd0f347f4d07b5a3954db122786e4019b372cf76494fb68bb394abd5d09',
          },
        },
      },
      {
        id: 'act-2-3c-plt-honest',
        stepTitle: 'PROTOCOL-LEVEL TOKENS SCOPE',
        route: '/agent',
        waitFor: '[data-tour="nav-agent"]',
        target: '[data-tour="nav-agent"]',
        duration: 9000,
        isEvidenceCard: true,
        narration: ['PLTs were not used; we implemented workshop spend caps and allowlists instead.'],
        evidence: {
          sectionLabel: '2.3 PAYMENTS // PROTOCOL-LEVEL TOKENS',
          headline: 'PLT NOT USED -- WORKSHOP WORKAROUND',
          summary: 'Uses native Testnet CCD plus the workshop spend caps and allowlists instead.',
          illustrationComponent: Scene13HonestBoundary,
          images: [],
          artefactBanner: {
            badgeLabel: 'PLT: NOT USED ON TESTNET',
            tone: 'not_used',
            statement: 'Replaced by 5,000 CCD/tx cap, 20,000 daily cap, and deny-by-default allowlist.',
          },
        },
      },

      // 2.4 Accountability (20s: 2:30 - 2:50)
      {
        id: 'act-2-4a-article12-gdpr',
        stepTitle: 'ARTICLE 12 + GDPR ERASURE',
        route: '/activity',
        waitFor: '[data-tour="tour-activity-header"]',
        target: '[data-tour="tour-activity-header"]',
        duration: 11000,
        isEvidenceCard: true,
        narration: ['Salted hashes anchor via registerData; deleting the off-chain row makes hashes unrecoverable.'],
        evidence: {
          sectionLabel: '2.4 ACCOUNTABILITY // ART. 12 & GDPR ART. 17',
          headline: 'SALTED REGISTERDATA + GDPR ERASURE',
          summary: 'Batch a122fabc... anchors 50 rows; deleting Postgres rows makes hashes unrecoverable.',
          illustrationComponent: Scene12AuditShredder,
          images: [
            {
              src: '/tour-evidence/08-activity.png',
              caption: '/activity immutable salted audit log & RegisterData anchor',
              alt: 'Activity page displaying Article 12 audit trail',
            },
          ],
          externalLink: {
            label: 'Inspect Batch a122fabc... on CCDExplorer ->',
            url: 'https://ccdexplorer.io/testnet/transaction/a122fabcd007af64b270c8edc66acb87a2a47ac218e788a33a4cab7331e2e6bf',
          },
        },
      },
      {
        id: 'act-2-4b-agent-idp',
        stepTitle: 'AGENT IDP HONEST BOUNDARY',
        route: '/activity',
        waitFor: '[data-tour="tour-activity-header"]',
        target: '[data-tour="tour-activity-header"]',
        duration: 9000,
        isEvidenceCard: true,
        narration: ['Delegated Agent IDP is DevNet-only and was not available on Testnet.'],
        evidence: {
          sectionLabel: '2.4 ACCOUNTABILITY // AGENT IDP',
          headline: 'AGENT IDP: DEVNET-ONLY',
          summary: 'Delegated Agent IDP lives on DevNet and was unavailable on Testnet.',
          illustrationComponent: Scene13HonestBoundary,
          images: [],
          artefactBanner: {
            badgeLabel: 'AGENT IDP: DEVNET ONLY (NOT ON TESTNET)',
            tone: 'not_used',
            statement: 'Guarded cleanly in config until Concordium Agent IDP ships on Testnet.',
          },
        },
      },

      // 2.5 Closing (10s: 2:50 - 3:00) -> lands on /services
      {
        id: 'act-2-5-closing',
        stepTitle: 'CONCORDIUM TESTNET PROOF',
        route: '/services',
        waitFor: '[data-tour="nav-services"]',
        target: '[data-tour="nav-services"]',
        duration: 10000,
        isClosingCard: true,
        narration: [
          'Everything green here runs on Concordium testnet today. Nothing here is a mockup.',
        ],
        closingQuote:
          'Everything green here runs on Concordium testnet today. These are the transactions. This is the registry. This is the identity. Nothing here is a mockup.',
        honestyChecklist: [
          {
            status: 'live',
            label: 'Identity: ZK 18+ Proof',
            detail: 'Verify & Access 7 states, 300s nonce, 0 PII.',
          },
          {
            status: 'live',
            label: 'CIS-8004: #1421 & #1600',
            detail: 'Contract 12802,0 + 5-point live SHA-256 check.',
          },
          {
            status: 'live',
            label: 'Payments: Sponsored x402',
            detail: '3 accounts (d01bedd0..., 82e63669..., cf44be15...).',
          },
          {
            status: 'live',
            label: 'Art. 12: RegisterData',
            detail: 'Batch a122fabc... + GDPR row erasure.',
          },
          {
            status: 'roadmap',
            label: 'PLT: Not Used',
            detail: 'Native CCD + spend caps & allowlist instead.',
          },
          {
            status: 'roadmap',
            label: 'Agent IDP: DevNet Only',
            detail: 'Unavailable on public Testnet today.',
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
