# ProxID

<p align="center">
  <img src="https://raw.githubusercontent.com/Ksschkw/ProxID/main/docs/screenshots/proxid-icon.svg" alt="ProxID" width="84">
</p>

<p align="center">
  <b>Local work from someone whose humanity is proven, coordinated by an accountable AI agent.</b><br>
  Built on Concordium. The agent never touches your personal wallet keys; it spends from an isolated
  low-balance account gated by a consent hash and per-payment limits.
</p>

<p align="center">
  <a href="https://proxid-psi.vercel.app"><img src="https://img.shields.io/badge/live-proxid--psi.vercel.app-FC75B4?style=for-the-badge" alt="Live"></a>
  <a href="https://youtu.be/UrRqYjkcP60"><img src="https://img.shields.io/badge/demo-3%20minute%20video-1C1B12?style=for-the-badge&logo=youtube" alt="Demo video"></a>
  <img src="https://img.shields.io/badge/concordium-testnet-474329?style=for-the-badge" alt="Concordium testnet">
  <img src="https://img.shields.io/badge/CIS--8004-12802%2C0-2DD4A3?style=for-the-badge" alt="CIS-8004">
</p>

<p align="center">
  <img src="https://img.shields.io/badge/agents%20verified-5%2F5-2DD4A3?style=flat-square" alt="5/5">
  <img src="https://img.shields.io/badge/pytest-133%20passed-2DD4A3?style=flat-square" alt="pytest">
  <img src="https://img.shields.io/badge/vitest-61%20passed-2DD4A3?style=flat-square" alt="vitest">
  <img src="https://img.shields.io/badge/routes-88-FC75B4?style=flat-square" alt="88 routes">
  <img src="https://img.shields.io/badge/emoji-0-474329?style=flat-square" alt="no emoji">
</p>

---

## Everything a judge needs

| | |
|---|---|
| **Live app** | [proxid-psi.vercel.app](https://proxid-psi.vercel.app) |
| **Judge guide, one page** | [proxid-psi.vercel.app/judges](https://proxid-psi.vercel.app/judges) |
| **Three minutes, narrated** | [youtu.be/UrRqYjkcP60](https://youtu.be/UrRqYjkcP60) |
| **Guided tour** | [proxid-psi.vercel.app/services?demo=1](https://proxid-psi.vercel.app/services?demo=1), hands-free, no clicks |
| **Judge account** | Sign in, then **Continue as demo**. `@ada`, Yaba, Lagos, already onboarded |
| **Consumer agent** | [token 1421 card](https://proxid-psi.vercel.app/agent-card.json) |
| **Provider agent** | [token 1600 card](https://proxid-psi.vercel.app/apex-agent-card.json) |
| **Registry** | [Concordium testnet, contract 12802,0](https://agent-registry.concordium.com/dashboard?network=testnet) |
| **Facilitator** | [proxid.onrender.com/health](https://proxid.onrender.com/health) |
| **Both agents pass** | [5/5 on-chain checks](https://proxid-psi.vercel.app/api/v1/agent/verify-card?agent_key=proxidai) |

---

## Contents

- [Problem and Product](#problem-and-product)
- [Hackathon Brief and Workshop Coverage](#hackathon-brief--concordium-workshop-coverage)
- [It Works, Here Is the Proof](#it-works-here-is-the-proof)
- [One check failed, and it is fixed now](#one-check-failed-and-it-is-fixed-now)
- [Live Screenshots](#live-screenshots)
- [Guided Story Tour](#guided-story-tour-demo1-recording-mode)
- [Concordium, Specifically](#concordium-specifically)
- [Path to Production](#path-to-production)
- [Limitations](#limitations)
- [Architecture](#architecture)
- [How to Run It](#how-to-run-it)
- [Repository Map](#repository-map)
- [Team and Licence](#team--licence)

---

![ProxID landing page above the fold](https://raw.githubusercontent.com/Ksschkw/ProxID/main/docs/screenshots/01-landing.png)

---

## Problem and Product

Informal local services suffer from two structural trust failures: clients cannot tell whether an online listing belongs to a real human being in their neighbourhood, and emerging agentic platforms ask users either to custody crypto private keys or to give an autonomous bot unguarded access to funds.

**ProxID** resolves both without forcing web3 UX on everyday users:

1. **Zero-knowledge human verification (`Verify & Access`):** Service providers and clients prove verified human identity using the Concordium ID mobile wallet. Concordium proofs are unlinkable, so this establishes that a real adult stands behind an account; it does not claim one person cannot hold several accounts via `@concordium/verification-web-ui`. Only a single-use, domain-bound cryptographic challenge and verifier reference are kept; no passport scans, national IDs, or raw biometric documents are ever collected or stored.
2. **Accountable Dual-Agent Commerce (`Know Your Agent`):** Two agents carry distinct on-chain identities under the **CIS-8004** standard (Concordium Testnet contract `12802,0`), each with a hash-anchored metadata card (`agent-card.json` and `apex-agent-card.json`). Token `1421` is `proxidAI`, the consumer-side coordinator. Token `1600` is `Apex Facility Services`, the provider-side coordinator.

   **Both tokens are owned by the same verified testnet account.** The B2B and B2C labels describe the role each agent plays in a transaction, not two separate legal entities. A production deployment would register the company agent under a business identity provider so the split is organisational rather than a label. This is stated plainly here because the five-point verification shows the owner on screen, and a reader should not have to discover the overlap themselves.
3. **Hyper-local PostGIS Discovery:** Users discover trades by real haversine/PostGIS radius in metres/kilometres (`500m` to `20km`) across Lagos rather than coarse city strings.
4. **Human-Gated Payments over x402 (`Verify & Pay`):** Every spending action enforces explicit human consent bound to a deterministic SHA-256 request hash, per-transaction/daily spend caps, self-payment prohibition, and stateless HTTP `402` micropayment settlement sponsored by a separate fee payer so end users never buy gas.
5. **EU AI Act Article 12 & GDPR Article 17 Auditability:** Every consequential action is salted (`record_nonce`), stripped of forbidden PII (`safe_detail`), hashed (`payload_hash`), and anchored on Concordium with `RegisterData`. Anchoring is live: the batch transaction `a122fabc` carried 50 records in one submission. Each batch concatenates the record hashes into one payload, so fifty rows cost one transaction rather than fifty. Off-chain personal records stay erasable without erasing cryptographic integrity.

---

## Hackathon Brief & Concordium Workshop Coverage

| Requirement Area | Implementation in ProxID | Verification Surface |
| --- | --- | --- |
| **ZK Proof of Personhood** | `@concordium/verification-web-ui` (`initConcordiumModal`) subscribes to live wallet SDK events (`landing`, `scan`, `processing`, `success`, `error`, `close`, `verification-completed`, `verification-failed`, `qr-code-expired`) across 7 tracked states (`not started`, `awaiting wallet`, `proof received`, `verified`, `refused`, `expired`, `failed`), plus Android Chrome Intent / iOS `concordiumwallet://` deep links. | `/profile`, `frontend/src/components/ConcordiumVerifyButton.tsx` |
| **Domain Binding & Replay Protection** | Verification challenges bind a random single-use `nonce`, expiry TTL (`300s`), and `CONCORDIUM_BOUND_DOMAIN` (`proxid-psi.vercel.app`). | `backend/app/services/concordium/identity_service.py` |
| **CIS-8004 Dual-Agent Identity** | Live MCP queries resolve both consumer-side (`proxidAI`, token `1421`) and provider-side (`Apex Facility Services`, token `1600`) identities, plus a five-point verification card. Both tokens share one owner, disclosed above. | `/agent`, `backend/app/services/concordium/registry_service.py` |
| **x402 Sponsored Settlement (3 Roles)** | `@x402/concordium` `2.32.0` + `@x402/core` settle CCD payments with separated Sponsor, Payer, and Recipient Counterparty accounts, plus `payTo` validation preventing self-payment loops. | `x402/src/server.mjs`, `backend/app/services/payment_service.py` |
| **Unified Verify & Pay Flow** | Single Job Room flow combining ZK verification attribution, canonical `consent_hash`, x402 transfer, and audit record creation. | `/jobs/:jobId/room`, `frontend/src/components/PaymentPanel.tsx` |
| **EU AI Act Art. 12 / GDPR Art. 17** | Salted SHA-256 `payload_hash` and PII scrubbing (`FORBIDDEN_FIELDS`) in PostgreSQL, wired to Node `/anchor` (`RegisterData`). | `/activity`, `backend/app/services/concordium/audit_service.py` |
| **Background Web Push & Inline Reply** | VAPID Service Worker (`sw.js`) reads session JWT from `IndexedDB` (`proxid_auth`), renders banner art and badge icons, executes server-side actions (`apply`, `approve`, `decline`, `dismiss`, `remind`) without opening a tab, and routes inline replies to `/api/v1/agent/run`. | `frontend/public/sw.js`, `frontend/src/lib/push.ts` |

---

## It Works, Here Is the Proof

### One check failed, and it is fixed now

The five-point verification compares the SHA-256 of the agent card served at its URL against the
hash the registry stored at mint time. For two weeks that check failed on both tokens, because
registration had anchored a digest of different bytes than the deployed URL returns.

Reproducing the registry's serialisation by hand got nowhere across twelve attempts. The answer
was to stop guessing: `GET https://agent-registry-mcp.concordium.com/v1/build-set-agent-uri/{badge}`
builds a sign-ready payload and documents the token encoding (`[0x08][8 little-endian bytes]`).
`POST /set-agent-uri` on the facilitator fetches the card, hashes the bytes it actually receives,
asks the MCP for the payload, and submits it as the owning account.

Both tokens were corrected on 4 December and now pass all five checks:

| Token | Stored before | Stored now | Transaction |
|---|---|---|---|
| `1421` | `abe25d51...` | `3a8e94cc...` | `a8c0930ae53c2a8d0ce6168dfc8f854786342bcbfe486beb877cfe5c3f3590f7` |
| `1600` | `9e59571c...` | `89ed2200...` | `16787db169c8dd5e88a0710ecb3cbb1006a277e7ae9fb46a9206f474956f978d` |

Verify it yourself: `GET /api/v1/agent/verify-card?agent_key=proxidai` returns
`"5/5 on-chain verification checks passed"`, and the same with `agent_key=apex`. The verifier
still detects a bad hash if you pass `tamper=true`, so the check is not decorative.

### On-Chain Concordium Testnet Evidence

All transactions and CIS-8004 tokens below were queried and verified against `ccdexplorer.io` and `agent-registry-mcp.concordium.com` from the live deployment:

| Artefact | Identifier / Hash | Explorer or Verifier Link |
| --- | --- | --- |
| **3-Role x402 Settlement (1.000000 CCD to Provider)** | `82e636699870a911cf73826123c78d9664f017a40b0d5a3bce0c65e8f726fa12` | [View on CCDExplorer](https://ccdexplorer.io/testnet/transaction/82e636699870a911cf73826123c78d9664f017a40b0d5a3bce0c65e8f726fa12) |
| **Job Room Settlement (`Emergency plumbing call-out`)** | `cf44be15d99adc9d8427a2962ec208b4a548e90c432942bbc78e82544730b9ff` | [View on CCDExplorer](https://ccdexplorer.io/testnet/transaction/cf44be15d99adc9d8427a2962ec208b4a548e90c432942bbc78e82544730b9ff) |
| **Sponsored x402 Transfer (Sponsor + Payer)** | `d01bedd0f347f4d07b5a3954db122786e4019b372cf76494fb68bb394abd5d09` | [View on CCDExplorer](https://ccdexplorer.io/testnet/transaction/d01bedd0f347f4d07b5a3954db122786e4019b372cf76494fb68bb394abd5d09) |
| Agent card hash re-anchored, token 1421 | `a8c0930ae53c2a8d0ce6168dfc8f854786342bcbfe486beb877cfe5c3f3590f7` |
| Agent card hash re-anchored, token 1600 | `16787db169c8dd5e88a0710ecb3cbb1006a277e7ae9fb46a9206f474956f978d` |
| **Sponsored x402 Transfer #2** | `69aabcd04aad2d137b499ed614d55b796e60dd845e81a8166692c8dedd5e2479` | [View on CCDExplorer](https://ccdexplorer.io/testnet/transaction/69aabcd04aad2d137b499ed614d55b796e60dd845e81a8166692c8dedd5e2479) |
| **CIS-8004 Registration (`Apex Facility`, Token `1600`)** | `2385d5b4cc6774b40614d3bee779892c0237b8c78a3219074609921c91c683a0` | [View on CCDExplorer](https://ccdexplorer.io/testnet/transaction/2385d5b4cc6774b40614d3bee779892c0237b8c78a3219074609921c91c683a0) |
| **Consumer Agent (`proxidAI` Token `1421`, dup `1422`)** | `ccd:4221332d34e1694168c2a0c0b3fd0f27/cis-2:JyP9WYkLHrvgpW1rXAAG9` | [Verify via MCP](https://agent-registry-mcp.concordium.com/v1/verify-agent-card/JyP9WYkLHrvgpW1rXAAG9) / [Dashboard](https://agent-registry.concordium.com/dashboard?network=testnet) |
| **Business Agent (`Apex Facility` Token `1600`)** | `ccd:4221332d34e1694168c2a0c0b3fd0f27/cis-2:JyP9V6UVx4QK8BWmozu8q` | [Verify via MCP](https://agent-registry-mcp.concordium.com/v1/verify-agent-card/JyP9V6UVx4QK8BWmozu8q) / [Dashboard](https://agent-registry.concordium.com/dashboard?network=testnet) |
| **Article 12 Audit Trail Anchoring** | `60` anchored records observed in live audit sample (including batch tx `a122fabcd007af64b270c8edc66acb87a2a47ac218e788a33a4cab7331e2e6bf` anchoring `50` records) | [View Batch on CCDExplorer](https://ccdexplorer.io/testnet/transaction/a122fabcd007af64b270c8edc66acb87a2a47ac218e788a33a4cab7331e2e6bf) |

**Three-Role Settlement Accounts (CCD Testnet):**
- **Sponsor (covers gas):** `3LGnFKnaQpMCsTUd3LhefNJ1Fain5d4A31i3ZTzuRhzE9tLgXW` (also registered NFT owner of tokens `1421` and `1600`)
- **Payer (agent spend balance):** `4EuBPU3CKVWkWxHxUtq9fhazzuCx9dWFkdL5TjUTwkAwZ3bj98` (0 CCD fee cost when sponsored)
- **Recipient Counterparty (seeded providers):** `4nk2Ko3JT5MTxxxHiZo87pdMmRXqvTn8KjRUQV75BLbkb8UWPy`

---

## Live Screenshots

Every image below was captured directly from [https://proxid-psi.vercel.app](https://proxid-psi.vercel.app) (1440x900 desktop and 390x844 mobile), `ccdexplorer.io`, and live Android Chrome push delivery.

| Proximity Map (`/map`) | Local Services (`/services`) |
| --- | --- |
| ![Lagos proximity map with 15km radius](https://raw.githubusercontent.com/Ksschkw/ProxID/main/docs/screenshots/02-map.png) | ![Ranked local services within radius](https://raw.githubusercontent.com/Ksschkw/ProxID/main/docs/screenshots/03-services.png) |

| `proxidAI` Tool Call & Chips (`/agent`) | CIS-8004 Dual Agents & 5-Point Check |
| --- | --- |
| ![Agent shortlisting provider for back pain](https://raw.githubusercontent.com/Ksschkw/ProxID/main/docs/screenshots/04-agent-shortlist.png) | ![Both CIS-8004 agents and 5-point verification](https://raw.githubusercontent.com/Ksschkw/ProxID/main/docs/screenshots/05-agent-identity.png) |

| Concordium ZK Identity (`/profile`) | Unified Verify & Pay (`/jobs/:id/room`) |
| --- | --- |
| ![Concordium zero-knowledge verification state](https://raw.githubusercontent.com/Ksschkw/ProxID/main/docs/screenshots/06-verification.png) | ![Job room Verify and Pay receipt and hash](https://raw.githubusercontent.com/Ksschkw/ProxID/main/docs/screenshots/07-payment.png) |

| Article 12 Audit Log (`/activity`) | Explorer Settlement Proof (`ccdexplorer.io`) |
| --- | --- |
| ![Audit trail with salted record hashes and pending anchor state](https://raw.githubusercontent.com/Ksschkw/ProxID/main/docs/screenshots/08-activity.png) | ![Sponsored account transaction success on CCDExplorer](https://raw.githubusercontent.com/Ksschkw/ProxID/main/docs/screenshots/09-explorer.png) |

| Mobile Map (`390x844`) | Mobile Agent (`390x844`) | Interactive Story Tour (5 Acts) |
| --- | --- | --- |
| ![Mobile map viewport](https://raw.githubusercontent.com/Ksschkw/ProxID/main/docs/screenshots/10-mobile-map.png) | ![Mobile agent shortlist viewport](https://raw.githubusercontent.com/Ksschkw/ProxID/main/docs/screenshots/11-mobile-agent.png) | ![Story Tour mid-scene spotlight](https://raw.githubusercontent.com/Ksschkw/ProxID/main/docs/screenshots/12-tour.png) |

---

## Rich-Media Web Push

Notifications carry their own actions, so a shortlist can be approved or an offer declined from
the lockscreen without opening the app. The service worker reads the bearer token from IndexedDB
rather than localStorage, which the worker cannot reach, and performs the request itself. Full
implementation in `frontend/public/sw.js`.

---

## Guided Story Tour (`?demo=1` Recording Mode)

The tour is the demo. Opening `/services?demo=1` while signed in starts it with no clicks, keeps
it hands-free, and exits cleanly to `/services` at the end, so a three-minute screen recording
needs no editing.

It runs 180 seconds in two acts. The split is deliberate: forty-five seconds establishes the
problem and the agent, then two minutes fifteen is spent entirely on Concordium. No marketplace
feature appears after 0:45, because the hackathon is judging agent accountability rather than
listing filters.

| Time | Act | What it establishes |
|---|---|---|
| 0:00 - 0:45 | Setup | A stranger at your door, the map, the agent acting on "my back hurts", and the moment it asks before spending |
| 0:45 - 1:22 | Identity | Verify & Access SDK, the ZK proof of a real adult, and what is never revealed |
| 1:22 - 2:00 | Agent identity | CIS-8004 tokens `1421` and `1600`, both cards, the live five-point check, and the MCP registration path |
| 2:00 - 2:30 | Payments | x402, the three sponsored accounts, and an honest card on Protocol-Level Tokens |
| 2:30 - 2:50 | Accountability | Article 12 anchoring, erasure, and the Agent IDP boundary |
| 2:50 - 3:00 | Closing | What runs on testnet today |

Thirteen scenes alternate between animated illustration and the live app. Narration is capped at
sixteen words per card, asserted in `StoryTour.test.ts`, and `TOTAL_TOUR_DURATION_MS` is asserted
at `180000` with a `45000` and `135000` act split.

Recording mode suppresses `LocationPromptModal`, `OnboardingOverlay` and `PwaInstallPrompt`, and
falls back to a reachable target on a fresh account so the tour never stalls on an empty list.

---

## Full Entity CRUD (`By Hand` & `proxidAI`)

Every primary marketplace entity supports full Create, Read, Update, and Delete/Close operations both through inline UI controls and through authenticated `proxidAI` agent tools (`backend/app/services/agent_tools.py`), enforcing server-side ownership checks, destructive confirmation dialogs naming affected items, and Undo toast reversibility:

- **UI controls:** Edit and delete/close actions on own `ServiceCard`, `ServiceDetailPage`, `JobCard`, `JobDetailPage`, `JobRoomPage` messages (within `15` minute edit window), `CategorySelect` custom category rename/unused delete, `NotificationBell` read/delete, `ProfilePage` all fields, and `AgentPage` agent card metadata + CIS-8004 re-registration.
- **Soft-delete integrity:** Deleted service listings set `deleted_at` and leave public nearby search/maps while preserving historical job room and x402 payment receipt references cleanly.
- **Agent CRUD tools (in addition to discovery, messaging, verification, and x402 settlement):** `update_job`, `delete_job`, `close_job`, `update_service_listing`, `delete_service_listing`, `withdraw_application`, `delete_message`, `rename_category`, and `delete_category`. Destructive requests (`"delete my open jobs"`) inspect matching targets, refuse silent deletion without confirmation, name exact titles/counts, and execute only on explicit user confirmation.

---

## Concordium, Specifically

| Layer | What Runs on Chain / Testnet | Package, Contract, or Endpoint |
| --- | --- | --- |
| **ZK Personhood Modal** | Requests and receives Concordium ID zero-knowledge proof presentation | `@concordium/verification-web-ui` (`0.2.1`), `qrcode` |
| **Challenge Anchoring & Verification** | Single-use domain-bound challenge (`CONCORDIUM_BOUND_DOMAIN`, TTL `300s`) | `backend/app/services/concordium/identity_service.py` |
| **CIS-8004 Agent Registry & Registration** | Resolves tokens (`1421`, `1600`), signs & submits `build_register` transactions | Contract `12802,0`, `https://agent-registry-mcp.concordium.com/mcp`, `x402` `POST /register-agent` |
| **Stateless x402 Payments** | Signed CCD transfer from Payer `4EuB...` to Provider `4nk2...`, fee sponsored by `3LGn...` | `@x402/concordium` `2.32.0`, `@x402/core`, `https://proxid.onrender.com` |
| **Audit Hash Anchoring** | Writes salted 32-byte SHA-256 `RegisterData` transactions on Testnet | `x402` `POST /anchor`, `backend/app/services/concordium/audit_service.py` |
| **On-Chain Explorer Verification** | Independent transaction & event inspection | `https://ccdexplorer.io/testnet/transaction/<hash>` |

---

## Path to Production

What is Testnet-bound, and what replaces it.

**Protocol-Level account locks.** Today the agent spends from an isolated low-balance account
(`4EuB...`) with a consent hash and per-payment and daily caps enforced server-side. Concordium's
protocol-level locks move that guarantee into the account itself, so a cap cannot be bypassed by
our own code. The consent-hash interface is already the shape a lock expects; the swap is in
`payment_service.py` and `x402/src/server.mjs`, not in the product surface.

**Payment asset.** Settlements use CCD because Testnet PLT stablecoin availability and allowlists
were a moving target during the build. Production should settle in a MiCA-regulated stablecoin
issued as a PLT, so a plumber in Yaba is paid in something that does not move against the naira
overnight. The x402 facilitator already takes the asset as configuration.

**Delegated agent identity.** `CONCORDIUM_AGENT_IDP_URL` is DevNet-only, so it is disclosed as a
gap rather than faked. Once it reaches Testnet the payer account stops being a shared sponsor and
becomes a per-user delegated credential.

**Key custody.** The sponsor and payer keys currently live in environment variables. Production
moves them to a managed signer so no key material is readable by the application process.

**Business identities.** Both agent tokens are owned by one verified testnet account. Production
registers the company agent under a business identity provider so the B2B and B2C split reflects
two real entities rather than one owner with two role labels.

## Limitations

1. **Client-Side Spend Isolation Instead of Protocol Account Locks:** Concordium's delegated Agent IDP (`CONCORDIUM_AGENT_IDP_URL`) and protocol-level account lock credentials are currently DevNet-only. On Testnet, `proxidAI` operates with a separate low-balance payer account (`4EuB...`), client-side per-payment (`5000.0`) and daily (`20000.0`) caps, a deny-by-default recipient allowlist (`AGENT_RECIPIENT_ALLOWLIST`), and server-enforced self-payment rejection rather than on-chain smart-account spending locks.
2. **CIS-8004 Agent Card Metadata Hash (resolved 4 December):** Both tokens were minted with `metadata_hash` digests that did not match the bytes the card URLs served, so the five-point verification failed on the hash comparison (`proxidAI` `1421`: `abe25d51...` on chain against `3a8e94cc...` served; `Apex` `1600`: `9e59571c...` against `89ed2200...`). This is corrected now. The registry's MCP service exposes `GET /v1/build-set-agent-uri/{badge}`, which builds a sign-ready `setAgentURI` payload; `POST /set-agent-uri` on the facilitator hashes the bytes the URL actually returns, asks the MCP for the payload, and submits it as the sponsor account, which owns both tokens. Transactions `a8c0930a` (1421) and `16787db1` (1600) are on chain, and both agents now pass 5/5. The verifier still works if it ever fails again by setting `tamper=true`.
3. **Audit Anchoring & Facilitator Wiring (`X402_FACILITATOR_URL`):** `POST /api/v1/audit/anchor-pending` delegates `RegisterData` anchoring to the Node x402 service configured via `X402_FACILITATOR_URL` (for example `https://proxid.onrender.com`). When `X402_FACILITATOR_URL` is unset, `anchor_pending` raises `NotConfiguredError` (HTTP `503` with `reason`) rather than returning silent `anchored: 0`. Once configured in production, `60` anchored records were observed in live PostgreSQL (including `batch_reference: a122fabcd007af64b270c8edc66acb87a2a47ac218e788a33a4cab7331e2e6bf`). Additionally, when no external LLM key is attached to the deployment, `proxidAI` runs deterministic routing rules and flags `Model is not connected; answering via deterministic fallback rules` in the conversation thread.

---

## Architecture

```
Browser / PWA (React 19, Vite, Tailwind, Leaflet, @concordium/verification-web-ui, sw.js)
        |
        +--> HTTPS /api/v1/* (Vercel Rewrite) ---> FastAPI Backend (PostGIS, SQLAlchemy Async, Alembic)
        |                                                |
        |                                                +--> PostgreSQL + PostGIS (Neon 18.7)
        |                                                +--> Cloudinary Media + VAPID Web Push
        |                                                +--> CIS-8004 MCP (agent-registry-mcp.concordium.com)
        |
        +--> x402 Settlement / RegisterData / CIS-8004 Mint ---> Node x402 Facilitator (Render)
                                                                       |
                                                                       +--> Concordium Testnet gRPC (grpc.testnet.concordium.com:20000)
```

---

## How to Run It

### Prerequisites
- Python `3.12+` with PostgreSQL + PostGIS (or Neon database URL)
- Node.js `>=22` (for both `frontend/` and `x402/`)

### 1. Backend verification & API server
```bash
cd backend
cp .env.example .env   # Fill DATABASE_URL, SECRET_KEY (>=32 chars), CONCORDIUM_BOUND_DOMAIN, X402_FACILITATOR_URL
./check_deployable.sh
/tmp/proxid-deployable/bin/python arch_check.py
/tmp/proxid-deployable/bin/pytest
/tmp/proxid-deployable/bin/uvicorn app.main:app --host 0.0.0.0 --port 8000
```

See [check_deployable.sh](backend/check_deployable.sh) and [arch_check.py](backend/arch_check.py) for the full import, dependency, ASCII, and layering enforcement suite.

### 2. Concordium x402 Node Facilitator (`x402/`)
```bash
cd x402
npm install
npm run check          # Runs selftest against x402 routes and build config
npm start              # Listens on $PORT (default 4020)
```

### 3. Frontend Web App (`frontend/`)
```bash
cd frontend
npm install
npm run typecheck
npx vitest run
npm run build
npm run dev            # Local Vite dev server
```

---

## Repository Map

```
ProxID/
|-- api/
|   +-- index.py                     # Vercel serverless ASGI entrypoint forwarding to backend FastAPI app
|-- backend/
|   |-- alembic/                     # Database migrations (PostGIS geometry, concordium fields, audit_events)
|   |-- app/
|   |   |-- api/v1/endpoints/        # 15 FastAPI route modules (agent, audit, auth, jobs, payments, push, services, verification)
|   |   |-- core/                    # Config, async Postgres engine, auth, logging, resilience guards
|   |   |-- crud/                    # Async repository queries (spatial queries, audit list/anchor updates)
|   |   |-- models/                  # SQLAlchemy models
|   |   |-- schemas/                 # Pydantic request/response contracts
|   |   +-- services/
|   |       |-- agent_service.py     # proxidAI runtime, fallback rules, memory persistence
|   |       |-- agent_tools.py       # 17 autonomous tools + B2B agent coordination
|   |       |-- payment_service.py   # Verify & Pay unified flow, caps, self-payment blocks
|   |       +-- concordium/          # identity_service.py, registry_service.py, audit_service.py, x402_service.py
|   |-- tests/                       # 20 pytest test suites (agent tools, consent, ZK states, x402 rules, audit trail)
|   |-- arch_check.py                # Enforces layer boundaries, pure ASCII, banned identifiers
|   +-- check_deployable.sh          # Verifies clean venv install and imports matching production runtime
|-- docs/
|   |-- reference/                   # Palette & poster design specification
|   |-- agent/                       # CIS-8004 registration payloads & hash verification notes
|   |-- screenshots/                 # 14 live PNG captures + Story Tour GIF & WebM recording
|   +-- landing-copy.md              # Approved landing copy
|-- frontend/
|   |-- public/
|   |   |-- agent-card.json          # proxidAI CIS-8004 metadata card
|   |   |-- apex-agent-card.json     # Apex Facility Services Agent CIS-8004 metadata card
|   |   |-- banners/                 # Push notification rich banner image
|   |   |-- brands/                  # Official Concordium SVG wordmarks and icons
|   |   +-- sw.js                    # Service Worker (IndexedDB JWT, EXECUTE vs OPEN push actions, inline reply)
|   +-- src/
|       |-- components/              # AuthDialog, PaymentPanel, AgentCardVerification, ConcordiumVerifyButton, StoryTourOperator
|       |-- pages/                   # LandingPage, MapPage, ServicesPage, JobsPage, JobRoomPage, AgentPage, ProfilePage, ActivityPage
|       +-- store/                   # authStore, locationStore, tourStore
|-- x402/
|   |-- Dockerfile                   # Container image for Concordium x402 facilitator
|   +-- src/
|       |-- server.mjs               # Node service wrapping @x402/concordium (/verify, /settle, /anchor, /register-agent)
|       +-- selftest.mjs             # Automated facilitator self-test
|-- docker-compose.yml               # Local multi-container setup
+-- vercel.json                      # Vercel SPA + Python backend rewrite config
```

---

## Registry payloads

`docs/agent/` holds the CIS-8004 payloads this project submitted, with the transaction each
produced. `fix-metadata-hash-1421.json` and `-1600.json` document the setAgentURI correction
described above, including the token encoding the registry expects. They are evidence rather than
scratch files, and every hash in them resolves on testnet.

---

## Team & Licence

- **Team:** Kosisochukwu & Chinoyerem
- **Licence:** MIT.
