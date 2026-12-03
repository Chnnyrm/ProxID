# ProxID 3-Minute Demo Recording Script

Open `/services?demo=1` in a clean browser window. The tour starts automatically at `0:00`, advances on its own across all 5 acts, and displays a live `REC DEMO mm:ss / 3:00` timer so you can follow along without touching the mouse.

Keep your delivery calm and conversational (`~135 words per minute`, natural male founder tone). Leave brief half-second pauses whenever a route switches.

---

### `[0:00 - 0:24]` Act 1: The Problem (24 seconds)

- **`0:00 - 0:06` (Act 1 Card - Local Trust)**
  "If a pipe bursts in your house today, finding someone local means inviting a stranger into your home and sending them money upfront, with zero real proof of who they are."
- **`0:06 - 0:15` (Live `/map` zoomed out)**
  "Look at this map. The plumbers, electricians, and physiotherapists exist across the city, plotted at their real locations -- not random guesses -- but at a glance you still cannot tell who is actually near you or who you can trust."
- **`0:15 - 0:24` (Radius & Services handoff)**
  "First, we built a proper proximity app to bring structure to that chaos."

---

### `[0:24 - 0:56]` Act 2: The App + Honest Turn (32 seconds)

- **`0:24 - 0:30` (Act 2 Card - The App Fixes Discovery)**
  "ProxID turns local search into ranked listings with real photos, clear pricing, PostGIS distance filters, and identity badges."
- **`0:30 - 0:37` (Live `/services` - Ranked List)**
  "Here on Services, every provider inside your chosen radius shows their actual rate, portfolio photos, and distance from you."
- **`0:37 - 0:43` (Live `/services` - Verified Badge)**
  "That Concordium badge means they have proven they are a real adult human without uploading their passport to our database."
- **`0:43 - 0:50` (Live `/services` - Honest Turn on Category Filter)**
  "Now here is the honest catch: if your bathroom is flooding or your back is locked up, you do not want to click through categories and radius sliders."
- **`0:50 - 0:56` (Live `/services` - Offer Service form)**
  "And a plumber driving across Lagos does not want to fill out five-field forms either. One conversation should do all of this."

---

### `[0:56 - 1:40]` Act 3: The Agent (44 seconds)

- **`0:56 - 1:02` (Act 3 Card - Conversation Replaces Forms)**
  "So we built proxidAI -- one thread that understands symptoms, runs tools, remembers context, and edits real records."
- **`1:02 - 1:12` (Live `/agent` - "my back hurts")**
  "Notice I do not even type a category name. I just say, 'my back hurts.' proxidAI maps the symptom straight to local physiotherapists and massage specialists -- even if the external LLM drops out and local routing takes over."
- **`1:12 - 1:22` (Live `/agent` - "find me a plumber" + CRUD)**
  "Next I ask for a plumber. It searches nearby verified pros, gives me one-tap shortlist chips, and exposes full create, update, close, and delete tools for jobs and listings."
- **`1:22 - 1:31` (Live `/agent` - "what did I just ask?")**
  "If I ask 'what did I just ask?', memory persists cleanly across turns and reloads."
- **`1:31 - 1:40` (Live `/services` - Agent Listing)**
  "A tradesperson can also tell the agent to list a service, and it shows up live right here -- alongside manual edit, pause, and soft-delete controls with Undo."

---

### `[1:40 - 2:08]` Act 4: The Problem With the Agent (28 seconds)

- **`1:40 - 1:46` (Act 4 Card - Why Trust the Agent?)**
  "Wait -- now an AI agent can book a stranger and trigger payments. Why on earth would you trust an agent with your money?"
- **`1:46 - 1:54` (Live `/agent` - Consent & Caps)**
  "At the software layer, every payment stops at an explicit human consent gate, bounded by 5,000 CCD per-transaction caps, 20,000 CCD daily limits, and a strict allowlist."
- **`1:54 - 2:01` (Live `/agent` - Destructive Confirmation)**
  "Ask proxidAI to delete open jobs and it names exact listings and waits for your explicit confirmation before touching anything."
- **`2:01 - 2:08` (Live `/jobs` - Software Promises vs On-Chain Proof)**
  "Still, app-level guardrails are just software promises unless identity, money, and logs are grounded on-chain."

---

### `[2:08 - 3:00]` Act 5: Concordium + Closing Honesty Card (52 seconds)

- **`2:08 - 2:14` (Act 5 Card - Concordium Grounds Every Layer)**
  "That is where Concordium closes the loop across all four actors."
- **`2:14 - 2:23` (Live `/profile` - ZK Proof)**
  "On Profile, both client and provider prove unique personhood and 18+ age using Concordium zero-knowledge proofs -- nothing personal touches our database."
- **`2:23 - 2:32` (Live `/agent` - CIS-8004 `#1421` & `#1600`)**
  "Here in proxidAI, both our consumer agent number 1421 and Apex Facility Services Agent number 1600 are registered on CIS-8004 contract 12802,0, verified live by five checks including exact SHA-256 card hash matching."
- **`2:32 - 2:41` (Live `/jobs` - Three-Account x402 Settlement)**
  "Inside a Job Room, payments settle over x402 across three separate Concordium Testnet accounts -- sponsor, payer, and recipient -- producing a real explorer hash."
- **`2:41 - 2:50` (Live `/activity` - Article 12 Audit Log)**
  "And every consequential action generates a salted EU AI Act Article 12 hash anchored directly to Concordium Testnet via RegisterData."
- **`2:50 - 3:00` (Closing Honesty Card -> `/services`)**
  "Everything green here runs live on Concordium Testnet today; Mainnet hardware key custody and peer-to-peer vouching contracts remain our transparent Mainnet roadmap. Thanks for watching ProxID."
