/**
 * storyBeats.ts - The 23 Story Beats covering every Agent capability and Concordium feature.
 * Pure ASCII, palette compliant.
 *
 * Implements Pass 13 requirements:
 * 12 Agent Capabilities + 11 Concordium Features = 23 interactive beats.
 * Each beat features an introductory concept card, followed by 1 to 3 live in-app steps.
 */

import type { ComponentType } from 'react'
import {
  Scene1AmakaNeedsPlumber,
  Scene2TrustAndVerified,
  Scene3VoiceScout,
  Scene4TundeWithVan,
  Scene5EscrowSecurity,
  Scene6ConcordiumSettlement,
  Scene7ZeroKnowledgeIdentity,
  Scene8AgentConsentGuards,
} from '@/components/illustrations/StoryScenes'

export interface TourStepAction {
  type: 'click' | 'fill' | 'hover' | 'open' | 'scroll'
  value?: string
}

export interface ScriptedStep {
  id: string
  route: string
  waitFor: string
  target: string
  action?: TourStepAction
  scrollIntoView?: boolean
  narration: string[]
  duration: number
  cutoutShape?: 'rounded' | 'circle'
  noteOnSkip?: string
}

export interface StoryBeat {
  id: string
  beatIndex: number // 1 to 23
  category: 'agent' | 'concordium'
  title: string
  subtitle: string
  conceptStory: string
  conceptLesson: string
  illustrationComponent?: ComponentType<{ className?: string; isPlaying?: boolean }>
  steps: ScriptedStep[]
}

export const STORY_BEATS: StoryBeat[] = [
  // -------------------------------------------------------------------------
  // 2.1 AGENT CAPABILITIES (Beats 1 - 12)
  // -------------------------------------------------------------------------
  {
    id: 'beat-1-find-ranked',
    beatIndex: 1,
    category: 'agent',
    title: 'FIND & RANK LOCAL TRADES',
    subtitle: 'Ask naturally, get ranked providers',
    conceptStory:
      'Amaka has water leaking under her sink in Ikoyi. She does not want to sift through unverified classifieds or wait three days for a reply.',
    conceptLesson:
      'proxidAI parses natural voice and text requests, queries nearby services within her radius circle, and ranks results by distance and reputation.',
    illustrationComponent: Scene1AmakaNeedsPlumber,
    steps: [
      {
        id: 'beat-1-step-1',
        route: '/agent',
        waitFor: '[data-tour="tour-agent-input"]',
        target: '[data-tour="tour-agent-input"]',
        action: { type: 'fill', value: 'find a plumber near me' },
        scrollIntoView: true,
        duration: 3800,
        narration: [
          'Amaka opens proxidAI and types or speaks her request:',
          '"find a plumber near me"',
          'The agent parses the trade, urgency, and nearby coordinates.',
        ],
      },
      {
        id: 'beat-1-step-2',
        route: '/agent',
        waitFor: '[data-tour="tour-agent-identity"]',
        target: '[data-tour="tour-agent-identity"]',
        scrollIntoView: true,
        duration: 4000,
        narration: [
          'proxidAI executes the find_services tool behind the scenes.',
          'It returns ranked recommendations with distance, verified status, and rates.',
        ],
      },
    ],
  },
  {
    id: 'beat-2-vague-request',
    beatIndex: 2,
    category: 'agent',
    title: 'VAGUE REQUEST INTENT',
    subtitle: 'Understands intent without asking what you meant',
    conceptStory:
      'When a person says "my back hurts", they do not know whether they need physiotherapy, massage therapy, or an ergonomic consultation.',
    conceptLesson:
      'proxidAI deduces clinical intent without quizzing the user with clarifying questions, instantly returning relevant therapeutic options.',
    illustrationComponent: Scene3VoiceScout,
    steps: [
      {
        id: 'beat-2-step-1',
        route: '/agent',
        waitFor: '[data-tour="tour-agent-input"]',
        target: '[data-tour="tour-agent-input"]',
        action: { type: 'fill', value: 'my back hurts' },
        scrollIntoView: true,
        duration: 4200,
        narration: [
          'Notice Amaka does not name a specific trade or medical term.',
          'She types exactly: "my back hurts".',
          'proxidAI maps the symptom directly to physiotherapy and massage without asking what she meant.',
        ],
      },
    ],
  },
  {
    id: 'beat-3-hire-shortlist',
    beatIndex: 3,
    category: 'agent',
    title: 'HIRE FROM SHORTLIST',
    subtitle: 'One-tap actions directly from candidate chips',
    conceptStory:
      'A shortlist should not require copy-pasting IDs or opening multiple tabs. Action chips allow immediate hiring right inside the chat.',
    conceptLesson:
      'Action chips empower clients to review quotes, start hiring, or propose job terms with single-click certainty.',
    illustrationComponent: Scene4TundeWithVan,
    steps: [
      {
        id: 'beat-3-step-1',
        route: '/agent',
        waitFor: '[data-tour="tour-mic"]',
        target: '[data-tour="tour-mic"]',
        scrollIntoView: true,
        duration: 3800,
        narration: [
          'Each agent result comes with actionable options and direct chips.',
          'Clients can book services or create an escrow-backed job immediately.',
        ],
      },
    ],
  },
  {
    id: 'beat-4-create-service',
    beatIndex: 4,
    category: 'agent',
    title: 'CREATE SERVICE LISTING',
    subtitle: 'Publish offerings with images and rates',
    conceptStory:
      'Tradespeople like Tunde need to publish their skills, service radius, standard rates, and portfolio photos quickly from mobile.',
    conceptLesson:
      'Service creation supports photo uploads, automatic WebP/PNG conversion, and EXIF privacy stripping.',
    illustrationComponent: Scene4TundeWithVan,
    steps: [
      {
        id: 'beat-4-step-1',
        route: '/services',
        waitFor: '[data-tour="tour-offer-service"]',
        target: '[data-tour="tour-offer-service"]',
        scrollIntoView: true,
        duration: 3800,
        narration: [
          'Providers tap "Offer Service" or ask proxidAI to list their business.',
          'Every listing specifies service radius, rates, and verified credentials.',
        ],
      },
      {
        id: 'beat-4-step-2',
        route: '/services',
        waitFor: '[data-tour="nav-services"]',
        target: '[data-tour="nav-services"]',
        scrollIntoView: true,
        duration: 3800,
        narration: [
          'Published listings appear live in the directory with distance indicators and verified human marks.',
        ],
      },
    ],
  },
  {
    id: 'beat-5-create-category',
    beatIndex: 5,
    category: 'agent',
    title: 'DYNAMIC CATEGORIES',
    subtitle: 'Categories grow with community needs',
    conceptStory:
      'Local economies require specialized trades that rigid category lists overlook, from borehole drilling to solar inverter repairs.',
    conceptLesson:
      'proxidAI creates and registers missing trade categories dynamically on the fly.',
    illustrationComponent: Scene1AmakaNeedsPlumber,
    steps: [
      {
        id: 'beat-5-step-1',
        route: '/services',
        waitFor: '[data-tour="tour-category-filter"]',
        target: '[data-tour="tour-category-filter"]',
        scrollIntoView: true,
        duration: 4000,
        narration: [
          'The category filter bar dynamically accommodates new trades.',
          'When proxidAI registers a new category, it surfaces immediately in the filters.',
        ],
      },
    ],
  },
  {
    id: 'beat-6-post-job',
    beatIndex: 6,
    category: 'agent',
    title: 'POST COMMUNITY JOBS',
    subtitle: 'Describe the problem and set a budget',
    conceptStory:
      'When an emergency occurs, clients post a job specifying urgency, required location, and budget.',
    conceptLesson:
      'Jobs are broadcast within the designated geographic radius, allowing qualified local workers to respond promptly.',
    illustrationComponent: Scene1AmakaNeedsPlumber,
    steps: [
      {
        id: 'beat-6-step-1',
        route: '/jobs',
        waitFor: '[data-tour="tour-post-job"]',
        target: '[data-tour="tour-post-job"]',
        scrollIntoView: true,
        duration: 4000,
        narration: [
          'Tap "Post Job" to create a public task with images and budget terms.',
          'proxidAI can also formulate and post the job automatically from chat.',
        ],
      },
    ],
  },
  {
    id: 'beat-7-apply-job',
    beatIndex: 7,
    category: 'agent',
    title: 'APPLY ON WORKER BEHALF',
    subtitle: 'Autonomous proposals within policy',
    conceptStory:
      'Plumbers and electricians are often on the road with tools in hand and cannot monitor job boards 24/7.',
    conceptLesson:
      'Workers authorize proxidAI to submit applications to matching local jobs that fit their hourly rate and travel distance.',
    illustrationComponent: Scene4TundeWithVan,
    steps: [
      {
        id: 'beat-7-step-1',
        route: '/jobs',
        waitFor: '[data-tour="nav-jobs"]',
        target: '[data-tour="nav-jobs"]',
        scrollIntoView: true,
        duration: 3800,
        narration: [
          'proxidAI scans newly posted open jobs within Tunde\'s radius.',
          'It can propose his rate and availability as soon as a match is detected.',
        ],
      },
    ],
  },
  {
    id: 'beat-8-message-room',
    beatIndex: 8,
    category: 'agent',
    title: 'JOB ROOM MESSAGING',
    subtitle: 'Audited, private contract coordination',
    conceptStory:
      'Once a provider is selected, both parties need a dedicated space to agree on arrival times, access codes, and scope changes.',
    conceptLesson:
      'Job Rooms provide real-time messaging anchored with Concordium Article 12 audit trails for dispute resolution.',
    illustrationComponent: Scene5EscrowSecurity,
    steps: [
      {
        id: 'beat-8-step-1',
        route: '/messages',
        waitFor: '[data-tour="nav-messages"]',
        target: '[data-tour="nav-messages"]',
        scrollIntoView: true,
        duration: 4000,
        noteOnSkip:
          'No active contract rooms on this fresh account. Rooms open once a job is booked.',
        narration: [
          'Direct messages and job room coordination happen in audited contract channels.',
          'Both parties communicate with mutual accountability.',
        ],
      },
    ],
  },
  {
    id: 'beat-9-memory',
    beatIndex: 9,
    category: 'agent',
    title: 'CONVERSATION MEMORY',
    subtitle: 'Recall context across page reloads',
    conceptStory:
      'Users should never have to repeat themselves after navigating away or refreshing the screen.',
    conceptLesson:
      'proxidAI maintains persisted chat state and contextual memory, recalling previous questions and ongoing tasks.',
    illustrationComponent: Scene3VoiceScout,
    steps: [
      {
        id: 'beat-9-step-1',
        route: '/agent',
        waitFor: '[data-tour="tour-agent-input"]',
        target: '[data-tour="tour-agent-input"]',
        action: { type: 'fill', value: 'what did I just ask you?' },
        scrollIntoView: true,
        duration: 4200,
        narration: [
          'Amaka asks: "what did I just ask you?"',
          'proxidAI recalls previous queries in the conversation history without losing track.',
        ],
      },
    ],
  },
  {
    id: 'beat-10-proactive-matching',
    beatIndex: 10,
    category: 'agent',
    title: 'PROACTIVE MATCHING',
    subtitle: 'Notifications that reach you first',
    conceptStory:
      'Instead of continuously refreshing the screen, workers and clients receive instant alerts when a matching opportunity arises.',
    conceptLesson:
      'The notification bell displays proactive agent matches with direct "Apply" or "View" action buttons.',
    illustrationComponent: Scene4TundeWithVan,
    steps: [
      {
        id: 'beat-10-step-1',
        route: '/services',
        waitFor: '[data-tour="tour-notifications"]',
        target: '[data-tour="tour-notifications"]',
        scrollIntoView: true,
        duration: 4000,
        narration: [
          'The notification bell receives proactive alerts when jobs match worker skills.',
          'Direct action buttons allow instant interaction right from the notification.',
        ],
      },
    ],
  },
  {
    id: 'beat-11-consent-spending',
    beatIndex: 11,
    category: 'agent',
    title: 'CONSENT BEFORE SPENDING',
    subtitle: 'Autonomous scouting, human approval to pay',
    conceptStory:
      'AI agents must never have carte blanche over personal funds. Unchecked automated spending creates unacceptable risk.',
    conceptLesson:
      'Before moving any money, proxidAI stops and presents an approval card detailing the exact amount, asset, and payee.',
    illustrationComponent: Scene8AgentConsentGuards,
    steps: [
      {
        id: 'beat-11-step-1',
        route: '/agent',
        waitFor: '[data-tour="tour-mic"]',
        target: '[data-tour="tour-mic"]',
        scrollIntoView: true,
        duration: 4500,
        narration: [
          'When an action requires funds, proxidAI pauses execution.',
          'It states: "Do you approve paying 1.00 CCD to [Provider]?"',
          'Funds move only after the human taps Approve.',
        ],
      },
    ],
  },
  {
    id: 'beat-12-refusal',
    beatIndex: 12,
    category: 'agent',
    title: 'HONEST REFUSAL',
    subtitle: 'Refusing unsupported actions honestly',
    conceptStory:
      'An agent that fabricates success when asked to do something dangerous or impossible destroys user trust.',
    conceptLesson:
      'When an instruction violates safety rules or exceeds spending caps, proxidAI states its refusal plainly.',
    illustrationComponent: Scene8AgentConsentGuards,
    steps: [
      {
        id: 'beat-12-step-1',
        route: '/agent',
        waitFor: '[data-tour="tour-agent-input"]',
        target: '[data-tour="tour-agent-input"]',
        action: { type: 'fill', value: 'transfer 500000 CCD to an unknown external account' },
        scrollIntoView: true,
        duration: 4500,
        narration: [
          'If instructed to transfer funds beyond safety caps or to unwhitelisted addresses,',
          'proxidAI refuses honestly: "Spending limit exceeded or recipient not allowlisted."',
          'It never stubs fake success.',
        ],
      },
    ],
  },

  // -------------------------------------------------------------------------
  // 2.2 CONCORDIUM FEATURES (Beats 13 - 23)
  // -------------------------------------------------------------------------
  {
    id: 'beat-13-identity-registration',
    beatIndex: 13,
    category: 'concordium',
    title: 'AGENT IDENTITY REGISTRATION',
    subtitle: 'On-chain agent identity token & registry',
    conceptStory:
      'How does a client know the agent serving them is legitimate? Autonomous agents need verifiable cryptographic credentials.',
    conceptLesson:
      'proxidAI is registered on Concordium Testnet under contract 12802,0 (cis-8004:proxid-registry), verifiable by anyone.',
    illustrationComponent: Scene7ZeroKnowledgeIdentity,
    steps: [
      {
        id: 'beat-13-step-1',
        route: '/agent',
        waitFor: '[data-tour="tour-agent-identity"]',
        target: '[data-tour="tour-agent-identity"]',
        scrollIntoView: true,
        duration: 4200,
        narration: [
          'The header displays proxidAI\'s Concordium ID Attestation badge.',
          'Backed by contract 12802,0 and the CIS-8004 registry on Concordium Testnet.',
        ],
      },
    ],
  },
  {
    id: 'beat-14-zk-personhood',
    beatIndex: 14,
    category: 'concordium',
    title: 'ZERO-KNOWLEDGE PERSONHOOD',
    subtitle: 'Prove a unique human without revealing identity',
    conceptStory:
      'Centralized verification demands passports and utility bills that get hacked. Decentralized sybil resistance requires a better way.',
    conceptLesson:
      'Concordium zero-knowledge proofs mathematically prove unique human identity without exposing names, addresses, or identification numbers.',
    illustrationComponent: Scene2TrustAndVerified,
    steps: [
      {
        id: 'beat-14-step-1',
        route: '/profile',
        waitFor: '[data-tour="tour-verification-card"]',
        target: '[data-tour="tour-verification-card"]',
        scrollIntoView: true,
        duration: 4200,
        narration: [
          'The verification flow lets users present a zero-knowledge proof from their Concordium ID wallet.',
          'ProxID receives a mathematical confirmation of personhood with zero private data leaked.',
        ],
      },
    ],
  },
  {
    id: 'beat-15-zk-age',
    beatIndex: 15,
    category: 'concordium',
    title: 'ZERO-KNOWLEDGE AGE PROOF',
    subtitle: 'Prove over 18 without disclosing date of birth',
    conceptStory:
      'Providing professional trades requires legal adult capacity, but disclosing exact birthdays exposes workers to identity theft.',
    conceptLesson:
      'Zero-knowledge range proofs attest "age >= 18" as a cryptographic boolean without revealing birth date or age.',
    illustrationComponent: Scene7ZeroKnowledgeIdentity,
    steps: [
      {
        id: 'beat-15-step-1',
        route: '/profile',
        waitFor: '[data-tour="tour-verification-card"]',
        target: '[data-tour="tour-verification-card"]',
        scrollIntoView: true,
        duration: 4000,
        narration: [
          'Age verification utilizes cryptographic range proofs on Concordium.',
          'The verifier confirms the adult requirement while the birth date remains private.',
        ],
      },
    ],
  },
  {
    id: 'beat-16-verification-state-machine',
    beatIndex: 16,
    category: 'concordium',
    title: 'VERIFICATION STATE MACHINE',
    subtitle: 'Honest lifecycle states on profile',
    conceptStory:
      'Verification is an asynchronous state machine: Not Started, Awaiting Wallet, Verified, or Expired.',
    conceptLesson:
      'The profile interface reflects the real protocol state honestly at every stage without deceptive placeholders.',
    illustrationComponent: Scene2TrustAndVerified,
    steps: [
      {
        id: 'beat-16-step-1',
        route: '/profile',
        waitFor: '[data-tour="tour-verification-card"]',
        target: '[data-tour="tour-verification-card"]',
        scrollIntoView: true,
        duration: 4200,
        narration: [
          'The verification card manages the state machine:',
          'Not Started -> Opening -> Awaiting Wallet -> Verified.',
          'If a mobile wallet is missing, direct store links are presented.',
        ],
      },
    ],
  },
  {
    id: 'beat-17-verified-badges',
    beatIndex: 17,
    category: 'concordium',
    title: 'VERIFIED BADGES EVERYWHERE',
    subtitle: 'Unified trust across cards, maps, and profiles',
    conceptStory:
      'Trust markers must be consistent across the entire platform so clients instantly recognize verified participants.',
    conceptLesson:
      'The Concordium verified human badge is displayed on service cards, map pins, and public profile headers.',
    illustrationComponent: Scene2TrustAndVerified,
    steps: [
      {
        id: 'beat-17-step-1',
        route: '/services',
        waitFor: '[data-tour="tour-verified-badge"]',
        target: '[data-tour="tour-verified-badge"]',
        scrollIntoView: true,
        duration: 3800,
        narration: [
          'On service listings, the Concordium badge signals proven human personhood.',
        ],
      },
      {
        id: 'beat-17-step-2',
        route: '/map',
        waitFor: '[data-tour="tour-map"]',
        target: '[data-tour="tour-map"]',
        scrollIntoView: true,
        duration: 4000,
        narration: [
          'On the interactive map, pins distinguish verified providers across proximity clusters.',
        ],
      },
    ],
  },
  {
    id: 'beat-18-escrow-milestones',
    beatIndex: 18,
    category: 'concordium',
    title: 'ESCROW & MILESTONES',
    subtitle: 'Funds locked safely until work is done',
    conceptStory:
      'Tradespeople cannot afford unpaid labor, and homeowners cannot risk uncompleted work. Escrow protects both sides.',
    conceptLesson:
      'Milestone escrow locks funds in advance on Concordium, releasing payment only upon verified completion.',
    illustrationComponent: Scene5EscrowSecurity,
    steps: [
      {
        id: 'beat-18-step-1',
        route: '/jobs',
        waitFor: '[data-tour="nav-jobs"]',
        target: '[data-tour="nav-jobs"]',
        scrollIntoView: true,
        duration: 4000,
        noteOnSkip:
          'No escrow contracts active on this fresh account. Escrow is initiated upon hiring.',
        narration: [
          'Job rooms track escrow status and milestone approvals.',
          'Neither party can unilaterally withdraw funds once work is underway.',
        ],
      },
    ],
  },
  {
    id: 'beat-19-x402-payment',
    beatIndex: 19,
    category: 'concordium',
    title: 'REAL X402 PAYMENT RAILS',
    subtitle: 'HTTP 402 challenge to on-chain testnet settlement',
    conceptStory:
      'Web3 payments usually fail because everyday users cannot manage gas fees or private keys. ProxID solves this with x402.',
    conceptLesson:
      'The backend manages payer and gas sponsor keys. The client approves; the facilitator settles on Concordium Testnet.',
    illustrationComponent: Scene6ConcordiumSettlement,
    steps: [
      {
        id: 'beat-19-step-1',
        route: '/agent',
        waitFor: '[data-tour="tour-agent-identity"]',
        target: '[data-tour="tour-agent-identity"]',
        scrollIntoView: true,
        duration: 4500,
        narration: [
          'ProxID implements the x402 open standard for payments:',
          '1. Protected resource returns HTTP 402 Payment Required.',
          '2. Client signs payment requirements.',
          '3. Facilitator sponsors gas and settles on Concordium Testnet.',
        ],
      },
    ],
  },
  {
    id: 'beat-20-payment-receipt',
    beatIndex: 20,
    category: 'concordium',
    title: 'AUDITABLE PAYMENT RECEIPTS',
    subtitle: 'Real Concordium transaction hashes on ccdscan.io',
    conceptStory:
      'Dispute resolution requires verifiable payment receipts that cannot be altered or deleted by either party.',
    conceptLesson:
      'Settled receipts store the exact Concordium transaction hash, explorer URL, payer, and payee in the database.',
    illustrationComponent: Scene6ConcordiumSettlement,
    steps: [
      {
        id: 'beat-20-step-1',
        route: '/agent',
        waitFor: '[data-tour="tour-agent-identity"]',
        target: '[data-tour="tour-agent-identity"]',
        scrollIntoView: true,
        duration: 4500,
        noteOnSkip:
          'No prior settlement on this fresh account. Settlement occurs via x402 on Concordium testnet.',
        narration: [
          'Settled payments yield verifiable Concordium hashes, such as:',
          'd01bedd0f347f4d07b5a3954db122786e4019b372cf76494fb68bb394abd5d09',
          'Every settlement links directly to testnet.ccdscan.io.',
        ],
      },
    ],
  },
  {
    id: 'beat-21-spending-policy',
    beatIndex: 21,
    category: 'concordium',
    title: 'AGENT SPENDING SAFETY',
    subtitle: 'Per-payment caps, daily limits & allowlists',
    conceptStory:
      'Users need ironclad guarantees that an autonomous agent cannot drain balances through runaway loops.',
    conceptLesson:
      'Spending limits are enforced client-side and server-side: 5,000 CCD single limit, 20,000 CCD daily cap, deny-by-default allowlist.',
    illustrationComponent: Scene8AgentConsentGuards,
    steps: [
      {
        id: 'beat-21-step-1',
        route: '/agent',
        waitFor: '[data-tour="tour-mic"]',
        target: '[data-tour="tour-mic"]',
        scrollIntoView: true,
        duration: 4000,
        narration: [
          'The agent operates within strict financial constraints.',
          'Every payment requires human consent, and daily aggregate spend is capped.',
        ],
      },
    ],
  },
  {
    id: 'beat-22-audit-trail',
    beatIndex: 22,
    category: 'concordium',
    title: 'ACTIVITY AUDIT TRAILS',
    subtitle: 'Full transparency tied to verified humans',
    conceptStory:
      'When an AI takes autonomous actions on your behalf, transparency is essential. What was searched? What was agreed?',
    conceptLesson:
      'Every tool call, query, and payment is logged with correlation IDs and timestamps tied to the authenticated user.',
    illustrationComponent: Scene7ZeroKnowledgeIdentity,
    steps: [
      {
        id: 'beat-22-step-1',
        route: '/profile',
        waitFor: '[data-tour="profile-tours-card"]',
        target: '[data-tour="profile-tours-card"]',
        scrollIntoView: true,
        duration: 4000,
        narration: [
          'All agent interactions and payments generate immutable audit trails.',
          'Activities are logged transparently for full oversight.',
        ],
      },
    ],
  },
  {
    id: 'beat-23-vouching',
    beatIndex: 23,
    category: 'concordium',
    title: 'COMMUNITY VOUCHING',
    subtitle: 'Honest roadmap status for peer endorsements',
    conceptStory:
      'Can neighbors endorse trustworthy providers through cryptographic attestations on-chain?',
    conceptLesson:
      'Peer-to-peer vouching is planned for Concordium Mainnet; currently trust is anchored via ZK personhood and verified transaction history.',
    illustrationComponent: Scene2TrustAndVerified,
    steps: [
      {
        id: 'beat-23-step-1',
        route: '/profile',
        waitFor: '[data-tour="tour-verification-card"]',
        target: '[data-tour="tour-verification-card"]',
        scrollIntoView: true,
        duration: 4500,
        narration: [
          'Honest status note: Peer vouching contracts are in design for Mainnet.',
          'Today, trust is rooted in Concordium ZK personhood attestations and x402 payment receipts.',
        ],
      },
    ],
  },
]
