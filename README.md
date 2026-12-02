# ProxID

Local work from someone whose humanity is proven, coordinated by an accountable AI agent that never holds your private keys.

- **Live deployment:** [https://proxid-psi.vercel.app](https://proxid-psi.vercel.app)
- **Facilitator node service:** [https://proxid.onrender.com/health](https://proxid.onrender.com/health)
- **Judge demo sign-in:** Open **Sign in** and select **Continue as demo** (`@ada`, Yaba, Lagos, onboarded)
- **Consumer agent card:** [https://proxid-psi.vercel.app/agent-card.json](https://proxid-psi.vercel.app/agent-card.json)
- **Business provider agent card:** [https://proxid-psi.vercel.app/apex-agent-card.json](https://proxid-psi.vercel.app/apex-agent-card.json)
- **Story tour recording:** [Animated preview](docs/screenshots/story-tour.gif) | [Full WebM recording](docs/screenshots/story-tour.webm)
- **Walkthrough video:** Forthcoming (to be added after the owner uploads the narrated YouTube demo)

![ProxID landing page above the fold](docs/screenshots/01-landing.png)

---

## Problem and Product

Informal local services suffer from two structural trust failures: clients cannot tell whether an online listing belongs to a real human being in their neighbourhood, and emerging agentic platforms ask users either to custody crypto private keys or to give an autonomous bot unguarded access to funds.

**ProxID** resolves both without forcing web3 UX on everyday users:

1. **Zero-knowledge human verification (`Verify & Access`):** Service providers and clients prove unique personhood using the Concordium ID mobile wallet via `@concordium/verification-web-ui`. Only a single-use, domain-bound cryptographic challenge and verifier reference are kept; no passport scans, national IDs, or raw biometric documents are ever collected or stored.
2. **Accountable Dual-Agent Commerce (`Know Your Agent`):** The consumer assistant (`proxidAI`, B2C) and provider company agent (`Apex Facility Services Agent`, B2B) each carry distinct on-chain identities under the **CIS-8004** standard (Concordium Testnet contract `12802,0`) and expose signed metadata cards (`agent-card.json` and `apex-agent-card.json`).
3. **Hyper-local PostGIS Discovery:** Users discover trades by real haversine/PostGIS radius in metres/kilometres (`500m` to `20km`) across Lagos rather than coarse city strings.
4. **Human-Gated Payments over x402 (`Verify & Pay`):** Every spending action enforces explicit human consent bound to a deterministic SHA-256 request hash, per-transaction/daily spend caps, self-payment prohibition, and stateless HTTP `402` micropayment settlement sponsored by a separate fee payer so end users never buy gas.
5. **EU AI Act Article 12 & GDPR Article 17 Auditability:** Every consequential action is salted (`record_nonce`), stripped of forbidden PII (`safe_detail`), hashed (`payload_hash`), and prepared for immutable Concordium `RegisterData` anchoring so off-chain personal records remain erasable without erasing cryptographic integrity.

---

## Hackathon Brief & Concordium Workshop Coverage

| Requirement Area | Implementation in ProxID | Verification Surface |
| --- | --- | --- |
| **ZK Proof of Personhood** | `@concordium/verification-web-ui` (`initConcordiumModal`) subscribes to live wallet SDK events (`landing`, `scan`, `processing`, `success`, `error`, `close`, `verification-completed`, `verification-failed`, `qr-code-expired`) across 7 tracked states (`not started`, `awaiting wallet`, `proof received`, `verified`, `refused`, `expired`, `failed`), plus Android Chrome Intent / iOS `concordiumwallet://` deep links. | `/profile`, `frontend/src/components/ConcordiumVerifyButton.tsx` |
| **Domain Binding & Replay Protection** | Verification challenges bind a random single-use `nonce`, expiry TTL (`300s`), and `CONCORDIUM_BOUND_DOMAIN` (`proxid-psi.vercel.app`). | `backend/app/services/concordium/identity_service.py` |
| **CIS-8004 Dual-Agent Identity** | Live MCP queries (`https://agent-registry-mcp.concordium.com/mcp`) resolve both Consumer (`proxidAI`, token `1421`) and B2B Company (`Apex Facility Services Agent`, token `1600`) identities plus a 5-point verification card (`AgentCardVerification`). | `/agent`, `backend/app/services/concordium/registry_service.py` |
| **x402 Sponsored Settlement (3 Roles)** | `@x402/concordium` `2.32.0` + `@x402/core` settle CCD payments with separated Sponsor, Payer, and Recipient Counterparty accounts, plus `payTo` validation preventing self-payment loops. | `x402/src/server.mjs`, `backend/app/services/payment_service.py` |
| **Unified Verify & Pay Flow** | Single Job Room flow combining ZK verification attribution, canonical `consent_hash`, x402 transfer, and audit record creation. | `/jobs/:jobId/room`, `frontend/src/components/PaymentPanel.tsx` |
| **EU AI Act Art. 12 / GDPR Art. 17** | Salted SHA-256 `payload_hash` and PII scrubbing (`FORBIDDEN_FIELDS`) in PostgreSQL, wired to Node `/anchor` (`RegisterData`). | `/activity`, `backend/app/services/concordium/audit_service.py` |
| **Background Web Push & Inline Reply** | VAPID Service Worker (`sw.js`) reads session JWT from `IndexedDB` (`proxid_auth`), renders banner art and badge icons, executes server-side actions (`apply`, `approve`, `decline`, `dismiss`, `remind`) without opening a tab, and routes inline replies to `/api/v1/agent/run`. | `frontend/public/sw.js`, `frontend/src/lib/push.ts` |

---

## It Works, Here Is the Proof

### On-Chain Concordium Testnet Evidence

All transactions and CIS-8004 tokens below were queried and verified against `ccdexplorer.io` and `agent-registry-mcp.concordium.com` from the live deployment:

| Artefact | Identifier / Hash | Explorer or Verifier Link |
| --- | --- | --- |
| **3-Role x402 Settlement (1.000000 CCD to Provider)** | `82e636699870a911cf73826123c78d9664f017a40b0d5a3bce0c65e8f726fa12` | [View on CCDExplorer](https://ccdexplorer.io/testnet/transaction/82e636699870a911cf73826123c78d9664f017a40b0d5a3bce0c65e8f726fa12) |
| **Job Room Settlement (`Emergency plumbing call-out`)** | `cf44be15d99adc9d8427a2962ec208b4a548e90c432942bbc78e82544730b9ff` | [View on CCDExplorer](https://ccdexplorer.io/testnet/transaction/cf44be15d99adc9d8427a2962ec208b4a548e90c432942bbc78e82544730b9ff) |
| **Sponsored x402 Transfer (Sponsor + Payer)** | `d01bedd0f347f4d07b5a3954db122786e4019b372cf76494fb68bb394abd5d09` | [View on CCDExplorer](https://ccdexplorer.io/testnet/transaction/d01bedd0f347f4d07b5a3954db122786e4019b372cf76494fb68bb394abd5d09) |
| **Sponsored x402 Transfer #2** | `69aabcd04aad2d137b499ed614d55b796e60dd845e81a8166692c8dedd5e2479` | [View on CCDExplorer](https://ccdexplorer.io/testnet/transaction/69aabcd04aad2d137b499ed614d55b796e60dd845e81a8166692c8dedd5e2479) |
| **CIS-8004 Registration (`Apex Facility`, Token `1600`)** | `2385d5b4cc6774b40614d3bee779892c0237b8c78a3219074609921c91c683a0` | [View on CCDExplorer](https://ccdexplorer.io/testnet/transaction/2385d5b4cc6774b40614d3bee779892c0237b8c78a3219074609921c91c683a0) |
| **Consumer Agent (`proxidAI` Token `1421`, dup `1422`)** | `ccd:4221332d34e1694168c2a0c0b3fd0f27/cis-2:JyP9WYkLHrvgpW1rXAAG9` | [Verify via MCP](https://agent-registry-mcp.concordium.com/v1/verify-agent-card/JyP9WYkLHrvgpW1rXAAG9) |
| **Business Agent (`Apex Facility` Token `1600`)** | `ccd:4221332d34e1694168c2a0c0b3fd0f27/cis-2:JyP9V6UVx4QK8BWmozu8q` | [Verify via MCP](https://agent-registry-mcp.concordium.com/v1/verify-agent-card/JyP9V6UVx4QK8BWmozu8q) |
| **Article 12 Audit Trail Anchoring** | Live PostgreSQL holds `283` salted records (`0` anchored on chain today) | `/activity` + `https://proxid.onrender.com/anchor` |

**Three-Role Settlement Accounts (CCD Testnet):**
- **Sponsor (covers gas):** `3LGnFKnaQpMCsTUd3LhefNJ1Fain5d4A31i3ZTzuRhzE9tLgXW` (also registered NFT owner of tokens `1421` and `1600`)
- **Payer (agent spend balance):** `4EuBPU3CKVWkWxHxUtq9fhazzuCx9dWFkdL5TjUTwkAwZ3bj98` (0 CCD fee cost when sponsored)
- **Recipient Counterparty (seeded providers):** `4nk2Ko3JT5MTxxxHiZo87pdMmRXqvTn8KjRUQV75BLbkb8UWPy`

---

## Live Screenshots

Every image below was captured directly from [https://proxid-psi.vercel.app](https://proxid-psi.vercel.app) (1440x900 desktop and 390x844 mobile), `ccdexplorer.io`, and live Android Chrome push delivery.

| Proximity Map (`/map`) | Local Services (`/services`) |
| --- | --- |
| ![Lagos proximity map with 15km radius](docs/screenshots/02-map.png) | ![Ranked local services within radius](docs/screenshots/03-services.png) |

| `proxidAI` Tool Call & Chips (`/agent`) | CIS-8004 Dual Agents & 5-Point Check |
| --- | --- |
| ![Agent shortlisting provider for back pain](docs/screenshots/04-agent-shortlist.png) | ![Both CIS-8004 agents and 5-point verification](docs/screenshots/05-agent-identity.png) |

| Concordium ZK Identity (`/profile`) | Unified Verify & Pay (`/jobs/:id/room`) |
| --- | --- |
| ![Concordium zero-knowledge verification state](docs/screenshots/06-verification.png) | ![Job room Verify and Pay receipt and hash](docs/screenshots/07-payment.png) |

| Article 12 Audit Log (`/activity`) | Explorer Settlement Proof (`ccdexplorer.io`) |
| --- | --- |
| ![Audit trail with salted record hashes and pending anchor state](docs/screenshots/08-activity.png) | ![Sponsored account transaction success on CCDExplorer](docs/screenshots/09-explorer.png) |

| Mobile Map (`390x844`) | Mobile Agent (`390x844`) | Interactive Story Tour (23 Beats) |
| --- | --- | --- |
| ![Mobile map viewport](docs/screenshots/10-mobile-map.png) | ![Mobile agent shortlist viewport](docs/screenshots/11-mobile-agent.png) | ![Story Tour mid-scene spotlight](docs/screenshots/12-tour.png) |

---

## Rich-Media Web Push & Service Worker Execution

Unlike web apps that force users to open a browser tab for every button press, ProxID classifies push actions in `frontend/public/sw.js` into background **`EXECUTE`** actions and **`OPEN`** navigation actions:

- **Why `IndexedDB` instead of `localStorage`:** Web Storage (`localStorage`/`sessionStorage`) is synchronous and prohibited inside `ServiceWorkerGlobalScope`. On sign-in, the frontend persists the bearer token to `IndexedDB` (`proxid_auth` store) so `sw.js` can authenticate background requests even when all tabs are closed.
- **`EXECUTE` actions (`apply`, `approve`, `decline`, `dismiss`, `remind`):** The worker runs `fetch()` with `event.waitUntil()` directly against FastAPI (`/api/v1/jobs/{id}/apply`, `/api/v1/payments/x402/settle`, `/api/v1/notifications/{id}/read`), closes the alert, and posts a confirmation notification (or failure alert with a **Retry** action) without opening any window.
- **Inline reply -> `proxidAI` round trip:** Typing directly into the notification's inline reply field (`event.reply`) posts to `/api/v1/agent/run` in the background and delivers a second follow-up notification carrying a **View** button.
- **Rich media:** Payloads include badge icons (`/badge-96x96.png`), PWA icons (`/pwa-192x192.png`), and the hero banner image (`/banners/proxid-notification-banner.png`).

| Rich-Media Job Match Alert (Inline Reply & Actions) | Follow-Up Agent Recommendation Notification |
| --- | --- |
| ![Rich-media Web Push notification with banner image, Apply/Dismiss buttons, and inline reply](docs/screenshots/13-notification.png) | ![Follow-up notification returned by proxidAI after inline reply](docs/screenshots/14-notification-followup.png) |

---

## Interactive 23-Beat Story Tour

Inside `/profile` -> **Tours & Walkthroughs**, users and judges can launch the scripted **Story Demo (`23` Beats)**: `12` agent capability beats and `11` Concordium trust beats. The operator navigates across real routes, highlights DOM targets (`tour-mic`, consent cards, CIS-8004 badges, Verify & Pay) with SVG spotlight cutouts and `1.0x Normal` / `1.5x Slow` playback controls.

![Live recording preview of the ProxID Story Tour](docs/screenshots/story-tour.gif)

---

## What `proxidAI` Can Do

All `17` backend tools declared in `backend/app/services/agent_tools.py` are executed inside a policy/consent boundary (`agent_policy.py` and `spending_policy.py`):

| Tool | Purpose | Auth & Guardrails |
| --- | --- | --- |
| `search_providers` | Query nearby service listings via PostGIS distance | Respects active user coordinates and radius (`km`) |
| `search_jobs` | Filter open community jobs nearby | Proximity ranked |
| `get_provider_reputation` | Inspect completed jobs, ratings, and ZK badge status | Public read |
| `post_job` | Turn natural language request into a structured job | Authenticated user; Article 12 logged |
| `create_service_listing` | Publish a provider trade offering with pricing | Authenticated provider |
| `update_service_listing` | Modify listing description, price, or photos | Owner check |
| `create_category` | Dynamically create emerging local trade categories | Schema validated |
| `hire_provider` | Assign a job to a chosen provider and open Job Room | Client ownership + consent logged |
| `apply_job` / `apply_to_job` | Submit provider application onto an open job | Verified provider preference |
| `accept_job` | Accept an application and lock agreement terms | Client ownership check |
| `request_identity_verification` | Issue a single-use domain-bound Concordium ZK request | `CONCORDIUM_BOUND_DOMAIN` bound |
| `send_message` | Post coordinated messages in a job room thread | Participant check + Article 12 logged |
| `my_jobs` | Summarise open, assigned, and pending-payment jobs | Scoped to active user |
| `set_my_location` | Update active neighbourhood coordinates | User profile / location store |
| `initiate_x402_payment` | Request quote + payment requirements from facilitator | Cap + allowlist checked |
| `settle_x402_payment` / `pay_for_service` | Settle agreed amount to provider counterparty via x402 | Human consent required; self-payment refused; daily/per-tx caps |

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

## Limitations

1. **Client-Side Spend Isolation Instead of Protocol Account Locks:** Concordium's delegated Agent IDP (`CONCORDIUM_AGENT_IDP_URL`) and protocol-level account lock credentials are currently DevNet-only. On Testnet, `proxidAI` operates with a separate low-balance payer account (`4EuB...`), client-side per-payment (`5000.0`) and daily (`20000.0`) caps, a deny-by-default recipient allowlist (`AGENT_RECIPIENT_ALLOWLIST`), and server-enforced self-payment rejection rather than on-chain smart-account spending locks.
2. **CIS-8004 Agent Card Metadata Hash Mismatch:** Both on-chain CIS-8004 tokens store legacy `metadata_hash` digests that do not match the exact bytes currently served on Vercel (`proxidAI` token `1421`: `abe25d51...` on-chain vs `3a8e94cc...` live; `Apex Facility` token `1600`: `9e59571c...` on-chain vs `89ed2200...` live). Rather than hiding this check, the UI's 5-point verifier (`AgentCardVerification.tsx`) highlights `HASH MISMATCH DETECTED` and displays both hashes side by side.
3. **Live Audit Batch Anchoring & Deterministic LLM Fallback:** In the live production database today, `283` EU AI Act Article 12 rows carry valid salted `payload_hash` digests, while `POST /api/v1/audit/anchor-pending` returns `anchored: 0` (`X402_FACILITATOR_URL` is not wired on the Vercel backend instance, even though `https://proxid.onrender.com/anchor` is ready). Additionally, when no external LLM key is attached to the deployment, `proxidAI` runs deterministic routing rules and flags `Model is not connected; answering via deterministic fallback rules` in the conversation thread.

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
cp .env.example .env   # Fill DATABASE_URL, SECRET_KEY (>=32 chars), CONCORDIUM_BOUND_DOMAIN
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

## Team & Licence

- **Team:** Kosisochukwu & Chinoyerem
- **Licence:** Stated as MIT in earlier documentation (formal `LICENSE` file pending owner confirmation).
