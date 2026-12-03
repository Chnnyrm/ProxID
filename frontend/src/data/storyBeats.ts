/**
 * storyBeats.ts - Two-Act Concordium & Trusted Agents Hackathon Demo (3:00 / 180s).
 *
 * Time budget:
 * - Act 1 (Setup, 0:00 - 0:45 = 45,000 ms):
 *   - 0:00 - 0:10 (10s): The problem: a stranger at your door
 *   - 0:10 - 0:18 ( 8s): The app, minimal: /map real pins (4s) + /services badges (4s), no CRUD tour
 *   - 0:18 - 0:32 (14s): The agent (/agent): "my back hurts" tool/shortlist/chip (8s) + memory beat (6s)
 *   - 0:32 - 0:45 (13s): The agent problem: stops at consent (7s) + accountability hinge (6s)
 * - Act 2 (Concordium, 0:45 - 3:00 = 135,000 ms):
 *   - 0:45 - 0:50 ( 5s): Act 2 intro card
 *   - 0:50 - 1:22 (32s): 2.1 Identity (SDK/7-states/nonce/deep-link + live /profile + ZK proven vs hidden)
 *   - 1:22 - 2:00 (38s): 2.2 Agent identity (CIS-8004 #1421 & #1600, Agent Card, 5-point check, MCP, badge)
 *   - 2:00 - 2:30 (30s): 2.3 Payments (x402 402->payload->settle, Sponsored 3-account tx + Apex exchange, PLT honest disclosure)
 *   - 2.4 Accountability (20s): 2.4 EU AI Act Art. 12 RegisterData + GDPR Art. 17 + Agent IDP DevNet honest boundary
 *   - 2:50 - 3:00 (10s): 2.5 Closing statement + Testnet verification summary -> /services
 *
 * Total = 45,000 + 135,000 = 180,000 ms (3:00 exact).
 * Zero marketplace features after 0:45. Pure ASCII only.
 */

import type { ComponentType } from 'react'
import {
  Scene1AmakaNeedsPlumber,
  Scene6ConcordiumSettlement,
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

export interface EvidenceCodeBlock {
  label: string
  content: string
}

export interface EvidenceSpec {
  headline: string
  sectionLabel: string
  badges: string[]
  summary: string
  images: EvidenceImage[]
  facts: Array<{ label: string; value: string }>
  artefactBanner?: EvidenceBanner
  comparison?: EvidenceComparison
  codeBlock?: EvidenceCodeBlock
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
  // ACT 1: SETUP (45s total: 0:00 - 0:45)
  // -------------------------------------------------------------------------
  {
    id: 'act-1-setup',
    beatIndex: 1,
    actLabel: 'ACT 1 OF 2',
    shortLabel: 'Setup (0:45)',
    category: 'setup',
    title: 'A STRANGER AT YOUR DOOR',
    subtitle: 'Local trust, an AI agent that acts in one sentence, and the moment it tries to spend your money.',
    conceptStory:
      'Hiring someone locally means letting a stranger into your home and sending money upfront without real identity proof.',
    conceptLesson:
      'Before payments or AI enter the picture, neighborhood help has a trust problem.',
    conceptDurationMs: 10000,
    illustrationComponent: Scene1AmakaNeedsPlumber,
    steps: [
      {
        id: 'act-1-step-1-map',
        route: '/map',
        waitFor: '[data-tour="tour-map"]',
        target: '[data-tour="tour-map"]',
        scrollIntoView: true,
        duration: 4000,
        narration: [
          'The app exists at real coordinates around your YOU pin on /map.',
        ],
      },
      {
        id: 'act-1-step-2-services',
        route: '/services',
        waitFor: '[data-tour="nav-services"]',
        target: '[data-tour="tour-verified-badge"]',
        fallbackTarget: '[data-tour="nav-services"]',
        scrollIntoView: true,
        duration: 4000,
        narration: [
          'Listed workers on /services already carry Verified Human badges.',
        ],
      },
      {
        id: 'act-1-step-3-agent-shortlist',
        route: '/agent',
        waitFor: '[data-tour="nav-agent"]',
        target: '[data-tour="tour-agent-input"]',
        duration: 8000,
        isEvidenceCard: true,
        narration: [
          'On /agent, "my back hurts" triggers search_providers, builds a shortlist, and returns one-tap action chips.',
        ],
        evidence: {
          sectionLabel: 'ACT 1 // AGENT IN ONE SENTENCE',
          headline: '"MY BACK HURTS" -> TOOL CALL, SHORTLIST & ACTION CHIP',
          badges: ['Tools: search_providers', '0.17 km away', 'Hire Kosi Adeyemi ->'],
          summary:
            'Saying "my back hurts" routes straight to verified local physiotherapists and massage therapists without manual filters, returning an instant Hire chip.',
          images: [
            {
              src: '/tour-evidence/04-agent-shortlist.png',
              caption: '/agent executing search_providers and surfacing the Hire Kosi Adeyemi action chip',
              alt: 'proxidAI chat responding to my back hurts with search_providers tool output and action chips',
            },
          ],
          facts: [
            { label: 'Tool Executed', value: 'search_providers (PostGIS + Concordium verified)' },
            { label: 'Action Chip', value: 'Hire Kosi Adeyemi // NGN 15,000 ->' },
          ],
        },
      },
      {
        id: 'act-1-step-4-agent-memory',
        route: '/agent',
        waitFor: '[data-tour="tour-agent-input"]',
        target: '[data-tour="tour-agent-input"]',
        action: { type: 'fill', value: 'what did I just ask?' },
        scrollIntoView: true,
        duration: 6000,
        narration: [
          'Conversation memory persists in PostgreSQL across navigation and page reloads.',
        ],
      },
      {
        id: 'act-1-step-5-consent-gate',
        route: '/agent',
        waitFor: '[data-tour="tour-agent-identity"]',
        target: '[data-tour="tour-consent"]',
        fallbackTarget: '[data-tour="tour-agent-identity"]',
        scrollIntoView: false,
        duration: 7000,
        narration: [
          'A payment initiates and stops here: human consent plus a 5,000 CCD/tx cap gate every transfer.',
        ],
      },
      {
        id: 'act-1-step-6-agent-hinge',
        route: '/agent',
        waitFor: '[data-tour="nav-agent"]',
        target: '[data-tour="nav-agent"]',
        duration: 6000,
        isEvidenceCard: true,
        narration: [
          'An AI that can move your money cannot be trusted on our word alone.',
        ],
        evidence: {
          sectionLabel: 'ACT 1 // THE ACCOUNTABILITY HINGE',
          headline: 'AN AI THAT CAN MOVE YOUR MONEY CANNOT BE TRUSTED ON OUR WORD ALONE',
          badges: ['Spending Initiates -> Consent Halts', 'Next: 2m15s Concordium Proof'],
          summary:
            'Software buttons and prose guardrails only hold while you trust our server. Every actor, agent card, payment, and log in Act 2 is verified on Concordium Testnet.',
          images: [],
          artefactBanner: {
            badgeLabel: 'THE HINGE INTO CONCORDIUM',
            tone: 'warning',
            statement:
              '0:00 - 0:45 showed the problem and the agent. From 0:45 to 3:00: every Concordium identity, CIS-8004 registry entry, x402 transaction, and audit anchor with live artefacts.',
          },
          facts: [
            { label: 'Layers Verified Next', value: '2.1 Identity | 2.2 CIS-8004 Agents | 2.3 x402 | 2.4 Art. 12' },
          ],
        },
      },
    ],
  },

  // -------------------------------------------------------------------------
  // ACT 2: CONCORDIUM (135s total: 0:45 - 3:00)
  // -------------------------------------------------------------------------
  {
    id: 'act-2-concordium',
    beatIndex: 2,
    actLabel: 'ACT 2 OF 2',
    shortLabel: 'Concordium (2:15)',
    category: 'concordium',
    title: 'CONCORDIUM ACCOUNTABILITY END-TO-END',
    subtitle: 'Identity, CIS-8004 agent registry, sponsored x402 settlement, and EU AI Act Article 12 proofs.',
    conceptStory:
      'Concordium grounds humans with zero-knowledge proofs, registers both autonomous agents under CIS-8004, sponsors gasless x402 transfers, and anchors Article 12 audit hashes.',
    conceptLesson:
      'Every component required by the brief and workshops appears below with its real on-chain artefact -- or an honest one-sentence disclosure where DevNet-only or unused.',
    conceptDurationMs: 5000,
    illustrationComponent: Scene6ConcordiumSettlement,
    steps: [
      // 2.1 Identity (32s: 0:50 - 1:22)
      {
        id: 'act-2-1a-sdk-modal',
        route: '/profile',
        waitFor: '[data-tour="tour-verification-card"]',
        target: '[data-tour="tour-verification-card"]',
        duration: 12000,
        isEvidenceCard: true,
        narration: [
          'Concordium ID + Verify & Access SDK track 7 wallet states using domain-bound single-use 300s nonces and mobile deep links.',
        ],
        evidence: {
          sectionLabel: '2.1 IDENTITY // VERIFY & ACCESS',
          headline: 'CONCORDIUM ID SDK, 7 STATES, NONCE & MOBILE DEEP LINK',
          badges: [
            '@concordium/verification-web-ui 0.2.1',
            '300s Single-Use Nonce',
            'Android + iOS Deep Link',
          ],
          summary:
            'On /profile, Verify & Access requests a domain-bound challenge (CONCORDIUM_BOUND_DOMAIN, TTL 300s, single-use replay guard), drives QR or wallet deep links, and tracks 7 live SDK states.',
          images: [
            {
              src: '/tour-evidence/06-verification.png',
              caption: '/profile Concordium Zero-Knowledge Verification card in VERIFIED state',
              alt: 'Profile page showing verified Concordium ID ZK proof state',
            },
          ],
          facts: [
            { label: '7 SDK States', value: 'idle -> creating -> awaiting_wallet -> verifying -> verified / expired / error' },
            { label: 'Domain Binding', value: 'CONCORDIUM_BOUND_DOMAIN = proxid-psi.vercel.app (TTL 300s)' },
          ],
        },
      },
      {
        id: 'act-2-1b-profile-live',
        route: '/profile',
        waitFor: '[data-tour="tour-verification-card"]',
        target: '[data-tour="tour-verification-card"]',
        scrollIntoView: true,
        duration: 12000,
        narration: [
          'Live on /profile: users prove unique humanity and age >= 18 without exposing a name, birth date, or street address.',
        ],
      },
      {
        id: 'act-2-1c-zk-proofs',
        route: '/profile',
        waitFor: '[data-tour="tour-verification-card"]',
        target: '[data-tour="tour-verification-card"]',
        duration: 8000,
        isEvidenceCard: true,
        narration: [
          'Zero-knowledge proof statement: unique human + 18+ proven mathematically, zero raw PII revealed or stored.',
        ],
        evidence: {
          sectionLabel: '2.1 IDENTITY // ZERO-KNOWLEDGE PROOFS',
          headline: 'PROVEN IN ZERO KNOWLEDGE VS NEVER REVEALED',
          badges: ['ZK Humanity Proof', 'Age >= 18 Attestation', '0 Bytes PII Stored'],
          summary:
            'Concordium ID verifies the ZK statement cryptographically inside the wallet. ProxID receives only the proof verdict and verifier reference.',
          images: [],
          comparison: {
            leftTitle: 'PROVEN CRYPTOGRAPHICALLY',
            leftItems: [
              'Unique real human personhood',
              'Age >= 18 threshold met',
              'Bound domain + single-use 300s challenge',
            ],
            rightTitle: 'NEVER REVEALED OR STORED',
            rightItems: [
              'Legal name or government ID number',
              'Date of birth',
              'Home street address',
            ],
          },
          facts: [
            { label: 'Database Columns Saved', value: 'concordium_verified + verifier_reference (zero PII)' },
          ],
        },
      },

      // 2.2 Agent Identity (38s: 1:22 - 2:00)
      {
        id: 'act-2-2a-registry',
        route: '/agent',
        waitFor: '[data-tour="nav-agent"]',
        target: '[data-tour="nav-agent"]',
        duration: 10000,
        isEvidenceCard: true,
        narration: [
          'Official Concordium Agent Registry (12802,0): both proxidAI (#1421) and Apex Facility Services Agent (#1600) registered under 3LGn...tLgXW.',
        ],
        evidence: {
          sectionLabel: '2.2 AGENT IDENTITY // CIS-8004 REGISTRY',
          headline: 'CIS-8004 REGISTRY: TOKENS #1421 (PROXIDAI) & #1600 (APEX)',
          badges: ['Contract 12802,0', 'proxidAI #1421 (dup #1422)', 'Apex #1600'],
          summary:
            'Official testnet-agent-registry.concordium.com/dashboard showing both ProxID agents deployed under owner 3LGnFKnaQpMCsTUd3LhefNJ1Fain5d4A31i3ZTzuRhzE9tLgXW out of 1,647 Testnet agents.',
          images: [
            {
              src: '/tour-evidence/16-registry-dashboard.png',
              caption: 'Official Concordium Agent Registry Dashboard: #1600, #1421, #1422 under 3LGn...tLgXW',
              alt: 'Concordium official CIS-8004 dashboard listing tokens 1600, 1421, and 1422',
            },
          ],
          facts: [
            { label: 'Apex #1600 Mint TX', value: '2385d5b4cc6774b40614d3bee779892c0237b8c78a3219074609921c91c683a0' },
          ],
        },
      },
      {
        id: 'act-2-2b-agent-card',
        route: '/agent',
        waitFor: '[data-tour="nav-agent"]',
        target: '[data-tour="nav-agent"]',
        duration: 9000,
        isEvidenceCard: true,
        narration: [
          'Agent Card JSON endpoints advertise verified skills, CIS-8004 contract metadata, and Concordium badge verification.',
        ],
        evidence: {
          sectionLabel: '2.2 AGENT IDENTITY // AGENT CARD & REGISTRY PAGE',
          headline: 'AGENT CARD URL, SCHEMA & REGISTRY DETAIL PAGE (#1600)',
          badges: ['/agent-card.json', '/apex-agent-card.json', 'cis-2:JyP9V6UVx4QK8BWmozu8q'],
          summary:
            'Each token points to a public JSON card with owner account, MCP tool URL, skills (match-providers, run-job-room, pay-per-action), and concordium-badge/v1 extension.',
          images: [
            {
              src: '/tour-evidence/17-registry-apex.png',
              caption: 'Official Registry page for Token #1600 displaying stored metadata_hash and card URL',
              alt: 'Concordium official agent registry page for token 1600 Apex Facility Services Agent',
            },
          ],
          codeBlock: {
            label: 'SERVED AGENT CARDS (VERCEL)',
            content:
              'https://proxid-psi.vercel.app/agent-card.json\nhttps://proxid-psi.vercel.app/apex-agent-card.json\nextensions: concordium-badge/v1 -> cis8004: 12802.0',
          },
          facts: [],
        },
      },
      {
        id: 'act-2-2c-five-point',
        route: '/agent',
        waitFor: '[data-tour="nav-agent"]',
        target: '[data-tour="nav-agent"]',
        duration: 10000,
        isEvidenceCard: true,
        narration: [
          'Live 5-point verification checks registry address, Active status, card URL, byte SHA-256 vs on-chain hash, and owner -- and reports real hash drift honestly.',
        ],
        evidence: {
          sectionLabel: '2.2 AGENT IDENTITY // LIVE 5-POINT CHECK',
          headline: 'FIVE-POINT LIVE CHECK: REGISTRY, STATUS, URL, HASH DRIFT & OWNER',
          badges: ['1. Registry 12802,0', '2. Active', '3. Card URL', '4. SHA-256 Mismatch Shown', '5. Owner'],
          summary:
            'AgentCardVerification queries CIS-8004 live and compares the SHA-256 of currently served Vercel card bytes against the on-chain metadata_hash -- flagging legacy hash mismatch (4/5 passed) openly.',
          images: [
            {
              src: '/tour-evidence/05-agent-identity.png',
              caption: 'Live /agent 5-point verifier showing 4/5 passed and HASH MISMATCH DETECTED side-by-side',
              alt: 'Agent page showing both agents and 5-point verification with hash mismatch banner',
            },
          ],
          facts: [
            { label: 'Token #1600 SHA-256 Check', value: 'On-chain 9e59571c... vs Vercel 89ed2200... (HASH MISMATCH DETECTED)' },
          ],
        },
      },
      {
        id: 'act-2-2d-mcp-badge',
        route: '/agent',
        waitFor: '[data-tour="nav-agent"]',
        target: '[data-tour="nav-agent"]',
        duration: 9000,
        isEvidenceCard: true,
        narration: [
          'Hosted Agent Registry MCP builds unsigned transactions via build_register; Node POST /register-agent signs and submits; Verified by Concordium marks verified actors app-wide.',
        ],
        evidence: {
          sectionLabel: '2.2 AGENT IDENTITY // MCP + VERIFIED BADGE',
          headline: 'AGENT REGISTRY MCP + /REGISTER-AGENT + VERIFIED BY CONCORDIUM',
          badges: ['agent-registry-mcp.concordium.com/mcp', 'POST /register-agent', 'Token #1421'],
          summary:
            'MCP build_register constructs the unsigned transaction (it cannot sign); Node /register-agent computes exact card bytes SHA-256 and submits via buildBasicAccountSigner + sendAccountTransaction.',
          images: [
            {
              src: '/tour-evidence/19-registry-1421.png',
              caption: 'Official Registry detail page for consumer agent proxidAI Token #1421',
              alt: 'Concordium Agent Registry detail page for token 1421 proxidAI',
            },
          ],
          artefactBanner: {
            badgeLabel: 'VERIFIED BY CONCORDIUM BADGE',
            tone: 'live',
            showConcordiumBadge: true,
            statement:
              'Appears on /profile ZK card, /services & /map provider badges, /agent identity strip, and /jobs/:id/room client & provider panels.',
          },
          facts: [],
        },
      },

      // 2.3 Payments (30s: 2:00 - 2:30)
      {
        id: 'act-2-3a-x402-flow',
        route: '/jobs',
        waitFor: '[data-tour="nav-jobs"]',
        target: '[data-tour="nav-jobs"]',
        duration: 10000,
        isEvidenceCard: true,
        narration: [
          'x402 flow: Job Room receives HTTP 402 requirements, captures canonical SHA-256 human consent, signs the payload, and settles on Testnet.',
        ],
        evidence: {
          sectionLabel: '2.3 PAYMENTS // X402 PROTOCOL',
          headline: 'HTTP 402 RESPONSE -> SIGNED PAYLOAD -> ON-CHAIN SETTLEMENT',
          badges: ['@x402/concordium 2.32.0', 'Canonical SHA-256 Consent', 'Job Room Verify & Pay'],
          summary:
            'POST /api/v1/payments/x402/settle parses HTTP 402 terms, binds canonical human consent hash, and delegates signing & settlement to the Node x402 service.',
          images: [
            {
              src: '/tour-evidence/07-payment.png',
              caption: 'Job Room Verify & Pay settled receipt (tx cf44be15...730b9ff) & CCDScan explorer link',
              alt: 'Job Room payment panel showing settled transaction hash and receipt details',
            },
          ],
          codeBlock: {
            label: 'X402 SETTLEMENT TRACE',
            content:
              '1. HTTP 402 { scheme: "exact", network: "concordium:testnet", asset: "CCD" }\n2. Client approves consent hash -> Facilitator POST /settle -> TX cf44be15...730b9ff',
          },
          facts: [],
        },
      },
      {
        id: 'act-2-3b-sponsored-exchange',
        route: '/jobs',
        waitFor: '[data-tour="nav-jobs"]',
        target: '[data-tour="nav-jobs"]',
        duration: 11000,
        isEvidenceCard: true,
        narration: [
          'On CCDExplorer, one sponsored transaction proves all three accounts: Sponsor 19688 pays gas, Payer 19901 sends 1 CCD, Provider receives. Apex <-> proxidAI exchange settles through the same x402 Job Room flow.',
        ],
        evidence: {
          sectionLabel: '2.3 PAYMENTS // SPONSORED TX & AGENT EXCHANGE',
          headline: '3 DISTINCT ACCOUNTS ON CCDEXPLORER + APEX <-> PROXIDAI EXCHANGE',
          badges: ['Sponsor 3LGn... Pays Gas', 'Payer 4EuB... Sends', 'Provider 4nk2... Receives'],
          summary:
            'CCDExplorer confirms Sender 19901 (4EuB...3bj98) transfer funded by Sponsor 19688 (3LGn...tLgXW). Apex B2B diagnostic offer & proxidAI work order settle via this same Job Room flow.',
          images: [
            {
              src: '/tour-evidence/09-explorer.png',
              caption: 'CCDExplorer Sponsored Account Transaction d01bedd0... (Sender 19901, Sponsor 19688)',
              alt: 'CCDExplorer transaction page showing Sponsored Account Transaction with distinct sender and sponsor',
            },
          ],
          facts: [
            { label: '3-Role Settlement TX', value: '82e636699870a911cf73826123c78d9664f017a40b0d5a3bce0c65e8f726fa12' },
            { label: 'Apex <-> proxidAI Exchange', value: 'Creates 1.00 CCD offer + work order -> settles via x402 Job Room (cf44be15...)' },
          ],
        },
      },
      {
        id: 'act-2-3c-plt-honest',
        route: '/agent',
        waitFor: '[data-tour="nav-agent"]',
        target: '[data-tour="nav-agent"]',
        duration: 9000,
        isEvidenceCard: true,
        narration: [
          'Protocol-Level Tokens were not used on Testnet; instead we implemented the workshop workaround with spend caps and deny-by-default allowlists.',
        ],
        evidence: {
          sectionLabel: '2.3 PAYMENTS // PROTOCOL-LEVEL TOKENS',
          headline: 'PROTOCOL-LEVEL TOKENS (PLT): NOT USED -- WORKSHOP WORKAROUND',
          badges: ['PLT Not Used on Testnet', '5,000 CCD/tx Cap', 'Deny-by-Default Allowlist'],
          summary:
            'ProxID settles in native Testnet CCD via @x402/concordium rather than Protocol-Level Tokens (USDR/PLT), using the workshop spend-isolation controls instead.',
          images: [],
          artefactBanner: {
            badgeLabel: 'COMPONENT NOT USED ON TESTNET',
            tone: 'not_used',
            statement:
              'Protocol-Level Tokens (PLT) were not used because Testnet payments run in native CCD with client/server spend caps and allowlists replacing DevNet protocol account locks.',
          },
          comparison: {
            leftTitle: 'NOT USED',
            leftItems: ['Custom PLT / USDR token contracts'],
            rightTitle: 'WORKSHOP WORKAROUND BUILT',
            rightItems: [
              'Dedicated low-balance payer account (4EuB...)',
              '5,000 CCD per-tx & 20,000 CCD daily caps',
              'AGENT_RECIPIENT_ALLOWLIST + self-pay block',
            ],
          },
          facts: [],
        },
      },

      // 2.4 Accountability (20s: 2:30 - 2:50)
      {
        id: 'act-2-4a-article12-gdpr',
        route: '/activity',
        waitFor: '[data-tour="tour-activity-header"]',
        target: '[data-tour="tour-activity-header"]',
        duration: 11000,
        isEvidenceCard: true,
        narration: [
          'EU AI Act Article 12 & GDPR Article 17: records strip PII, add random salt, and anchor hashes via RegisterData; deleting the off-chain row makes the hash unrecoverable.',
        ],
        evidence: {
          sectionLabel: '2.4 ACCOUNTABILITY // ART. 12 + GDPR ART. 17',
          headline: 'EU AI ACT ARTICLE 12 REGISTERDATA & GDPR ARTICLE 17 ERASURE',
          badges: ['Random Salted SHA-256', 'FORBIDDEN_FIELDS Scrubbed', 'Batch TX: 50 Anchored Rows'],
          summary:
            'Consequential actions write off-chain with a random nonce while anchoring 32-byte hashes via RegisterData (60 anchored rows verified live). Deleting the off-chain record makes the hash unrecoverable.',
          images: [
            {
              src: '/tour-evidence/08-activity.png',
              caption: '/activity Audit Trail showing Article 12 + GDPR architecture and anchored records',
              alt: 'Activity page displaying Article 12 audit log and RegisterData anchor state',
            },
          ],
          facts: [
            { label: 'Batch RegisterData TX (50 rows)', value: 'a122fabcd007af64b270c8edc66acb87a2a47ac218e788a33a4cab7331e2e6bf' },
          ],
        },
      },
      {
        id: 'act-2-4b-agent-idp',
        route: '/activity',
        waitFor: '[data-tour="tour-activity-header"]',
        target: '[data-tour="tour-activity-header"]',
        duration: 9000,
        isEvidenceCard: true,
        narration: [
          'Concordium Agent IDP is DevNet-only and was not available on Testnet.',
        ],
        evidence: {
          sectionLabel: '2.4 ACCOUNTABILITY // AGENT IDP',
          headline: 'AGENT IDP: DEVNET-ONLY & NOT AVAILABLE ON TESTNET',
          badges: ['Delegated Identity Boundary', 'Honest Scope Disclosure'],
          summary:
            'Delegated agent identity credentials live on DevNet rather than public Testnet.',
          images: [],
          artefactBanner: {
            badgeLabel: 'DEVNET ONLY // NOT AVAILABLE ON TESTNET',
            tone: 'not_used',
            statement:
              'Concordium Agent IDP (delegated agent identity) is DevNet-only and was not available on Testnet, so agents run with explicit CIS-8004 ownership and server spend caps.',
          },
          facts: [
            { label: 'Config Boundary', value: 'CONCORDIUM_AGENT_IDP_URL guarded until Testnet support' },
          ],
        },
      },

      // 2.5 Closing (10s: 2:50 - 3:00) -> exits to /services
      {
        id: 'act-2-5-closing',
        route: '/services',
        waitFor: '[data-tour="nav-services"]',
        target: '[data-tour="nav-services"]',
        duration: 10000,
        isClosingCard: true,
        narration: [
          'Everything green here runs on Concordium testnet today. These are the transactions. This is the registry. This is the identity. Nothing here is a mockup.',
        ],
        closingQuote:
          'Everything green here runs on Concordium testnet today. These are the transactions. This is the registry. This is the identity. Nothing here is a mockup.',
        honestyChecklist: [
          {
            status: 'live',
            label: 'Identity: ZK Humanity & 18+',
            detail: '@concordium/verification-web-ui + 300s bound nonce + 0 bytes PII.',
          },
          {
            status: 'live',
            label: 'CIS-8004: proxidAI #1421 & Apex #1600',
            detail: 'Contract 12802,0 + 5-point live SHA-256 check + MCP POST /register-agent.',
          },
          {
            status: 'live',
            label: 'Payments: Sponsored 3-Role x402',
            detail: 'Sponsor 3LGn..., Payer 4EuB..., Provider 4nk2... (82e63669..., d01bedd0...).',
          },
          {
            status: 'live',
            label: 'Accountability: Art. 12 & GDPR Art. 17',
            detail: 'Salted RegisterData batch a122fabc... + unrecoverable hash upon row deletion.',
          },
          {
            status: 'roadmap',
            label: 'Not Used on Testnet: PLT',
            detail: 'Native CCD + spend caps & deny-by-default allowlist implemented instead.',
          },
          {
            status: 'roadmap',
            label: 'DevNet Only: Agent IDP',
            detail: 'Unavailable on Testnet; explicit CIS-8004 ownership used until live.',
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
