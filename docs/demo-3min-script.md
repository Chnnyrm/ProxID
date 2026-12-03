# ProxID 3-Minute Demo Recording Script (`?demo=1`)

Open `/services?demo=1` in a clean desktop or mobile browser window. The tour auto-starts at `0:00`, steps cleanly through all 5 acts, displays live pages plus on-chain screenshots & proof hashes, and ends cleanly back on `/services` at `3:00`.

Follow the live `REC DEMO mm:ss / 3:00` timer in the tour header. Read at a steady, conversational pace (`~135 words/min`).

---

### `[0:00 - 0:22]` Act 1: The Problem (22s)

- **`0:00 - 0:06` (Act 1 Card - Local Trust)**
  "If a pipe bursts at home today, hiring someone local means letting a stranger through your door and paying upfront, with zero real proof of who they are."
- **`0:06 - 0:15` (`/map` Live - Real Coordinates & `YOU` Pin)**
  "Look at the map. Plumbers and trades exist across the city, plotted at their actual coordinates around your `YOU` pin -- not fake rings -- yet you still cannot verify reliability just by looking."
- **`0:15 - 0:22` (`/map` -> `/services`)**
  "So first, we built a structured proximity app to turn that chaos into verifiable listings."

---

### `[0:22 - 0:54]` Act 2: The App + Full CRUD + Honest Turn (32s)

- **`0:22 - 0:28` (Act 2 Card - Discovery Fixes Chaos)**
  "ProxID ranks local trades with real photos, transparent NGN pricing, PostGIS distance filters, and full edit and delete controls."
- **`0:28 - 0:35` (`/services` Ranked Cards)**
  "Every listing inside your radius displays verified distance and real portfolio images."
- **`0:35 - 0:42` (`/services` Verified Badges & Full CRUD)**
  "That Concordium badge proves zero-knowledge adulthood, and owners can edit, pause, or soft-delete with confirmation and Undo while keeping past payment receipts intact."
- **`0:42 - 0:48` (`/services` Honest Turn on Category Filter)**
  "Here is the catch though: when water is flooding your kitchen, you do not want to fiddle with category tabs and sliders."
- **`0:48 - 0:54` (`/services` Offer Service form)**
  "And a plumber driving across Lagos does not want multi-field forms either. One conversation should do the work."

---

### `[0:54 - 1:38]` Act 3: `proxidAI` + Voice + Background Web Push (44s)

- **`0:54 - 1:00` (Act 3 Card - `Scene3VoiceScout`)**
  "So we built `proxidAI`: voice and chat handling symptom search, 26 real tools, memory, and background mobile push."
- **`1:00 - 1:08` (`/agent` - `"my back hurts"`)**
  "Watch: I never name a trade category. I say, 'my back hurts', and it maps straight to local physios and massage specialists -- even if the LLM drops and local fallback runs."
- **`1:08 - 1:16` (`/agent` - `"find me a plumber"`)**
  "Next, 'find me a plumber' pulls nearby verified pros alongside create, update, close, and delete tools."
- **`1:16 - 1:23` (`/agent` - `"what did I just ask?"`)**
  "Thread memory persists in Postgres across navigation and page reloads."
- **`1:23 - 1:30` (`/services` - Agent Listing)**
  "Listings or jobs created through the agent show up live right here immediately."
- **`1:30 - 1:38` (Proof Card - Rich-Media Web Push + `IndexedDB`)**
  "Even when the browser is closed, our `sw.js` Service Worker reads bearer auth from `IndexedDB` so Android push alerts execute `Apply`, `Approve`, or inline `proxidAI` replies straight from the notification shade."

---

### `[1:38 - 2:02]` Act 4: Why Trust an Unchecked Agent? (24s)

- **`1:38 - 1:44` (Act 4 Card - `Scene8AgentConsentGuards`)**
  "Now pause: if an AI agent can book strangers and trigger spending, why trust it with your money?"
- **`1:44 - 1:51` (`/agent` - Consent & Spend Caps)**
  "Server guardrails enforce a 5,000 CCD per-payment cap, a 20,000 CCD daily cap, deny-by-default recipient allowlists, and strict self-pay refusal."
- **`1:51 - 1:57` (`/agent` - Destructive Confirmation)**
  "Even asking `proxidAI` to delete open jobs forces it to name exact titles and wait for confirmation."
- **`1:57 - 2:02` (`/jobs` - Software Limits Need On-Chain Proof)**
  "Still, app limits are just software promises unless identity, agents, money, and logs live on Concordium."

---

### `[2:02 - 3:00]` Act 5: Every Concordium Solution + Honest Close (58s)

- **`2:02 - 2:07` (Act 5 Card - `Scene6ConcordiumSettlement`)**
  "Concordium anchors every layer end-to-end."
- **`2:07 - 2:15` (Proof Card + `/profile` - ZK Proof)**
  "Both clients and providers verify unique human personhood and 18+ age using Concordium ZK proofs -- domain-bound with 300-second single-use nonces, deep links, and zero raw ID storage."
- **`2:15 - 2:22` (`/agent` - Dual CIS-8004 Overview)**
  "In `/agent`, our consumer agent `proxidAI` (#1421) and Apex Facility Services Agent (#1600) run a live 5-point check including SHA-256 tamper detection."
- **`2:22 - 2:31` (Proof Card - Official Concordium Registry)**
  "Here are the official CIS-8004 Testnet registry pages on contract `12802,0`, showing both agents minted under owner `3LGn...tLgXW` via our Node `POST /register-agent` service."
- **`2:31 - 2:41` (Proof Card - Three-Account x402 Settlement)**
  "In Job Rooms, HTTP 402 payments settle over `@x402/concordium` across three separate accounts: sponsor pays gas, payer sends 1 CCD, and provider receives funds -- verifiable on CCDExplorer."
- **`2:41 - 2:50` (Proof Card + `/activity` - Article 12 & GDPR Art. 17)**
  "Every consequential action strips PII, salts the payload digest, and anchors Article 12 proofs on-chain with `RegisterData` (`60+` rows anchored in Testnet batches)."
- **`2:50 - 3:00` (Closing Honesty Card -> `/services`)**
  "Everything green here runs live on Concordium Testnet right now; hardware key custody and peer-to-peer vouching contracts are our honest Mainnet roadmap. Thanks for watching ProxID."
