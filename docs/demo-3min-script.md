# ProxID 3-Minute Concordium & Trusted Agents Demo Script (`?demo=1`)

Open `/services?demo=1`. Every beat plays automatically (`3:00` total: `0:45` Setup + `2:15` Concordium proofs) with visual cartoon scenes, live app spotlights, real artefacts, and direct Explorer links.

---

## ACT 1 - SETUP (`0:00 - 0:45`, 45s)

- **`0:00 - 0:10` (Scene 1 Card):**
  "Hiring locally still means letting an unverified stranger into your home and paying upfront with zero real proof."
- **`0:10 - 0:14` (`/map` Live):**
  "So we built ProxID mapping real verified local pros right around your YOU pin."
- **`0:14 - 0:18` (`/services` Live):**
  "Workers already carry verified human badges here, yet filters still slow people down in an emergency."
- **`0:18 - 0:26` (AI Takes Over Card + `04-agent-shortlist.png`):**
  "Give the entire app to `proxidAI`: one sentence -- 'my back hurts' -- runs tool search and returns an instant Hire button."
- **`0:26 - 0:32` (`/agent` Memory Live):**
  "Thread memory stays intact across routes -- yet trusting an AI raises urgent accountability questions."
- **`0:32 - 0:39` (`/agent` Consent Gate Live):**
  "Watch what happens when an agent moves money: execution stops dead at human consent and spend caps."
- **`0:39 - 0:45` (Accountability Hinge Card):**
  "Who owns this agent? Is a real human behind it? An AI that spends your money cannot be trusted on our word alone."

---

## ACT 2 - CONCORDIUM (`0:45 - 3:00`, 135s)

- **`0:45 - 0:50` (Act 2 Intro Card):**
  "Concordium answers every concern on Testnet: human identity, registered agent ownership, sponsored x402 payments, and Article 12 trails."

### `2.1` Identity (`0:50 - 1:22`, 32s)
- **`0:50 - 1:02` (Verify & Access Card):**
  "First: Concordium ID and Verify and Access track all 7 wallet SDK states with domain-bound 300-second nonces and mobile deep links."
- **`1:02 - 1:14` (`/profile` Live):**
  "Right here on `/profile`, users verify unique 18+ humanity inside their Concordium wallet."
- **`1:14 - 1:22` (ZK Statement Visual):**
  "Zero-knowledge proofs prove adulthood cryptographically while revealing zero names, birth dates, or addresses."

### `2.2` Agent Identity (`1:22 - 2:00`, 38s)
- **`1:22 - 1:32` (CIS-8004 Registry Dashboard):**
  "Next: who owns the AI? On CIS-8004 contract `12802,0`, Concordium's own registry lists `proxidAI` token `#1421` and Apex token `#1600` under one owner."
- **`1:32 - 1:41` (Agent Card & Official Registry Page):**
  "Each token binds directly to its public Agent Card JSON URL and skills."
- **`1:41 - 1:51` (Live 5-Point Verification):**
  "Our live 5-point verifier checks registry, status, URL, SHA-256 bytes, and owner -- honestly flagging a real legacy hash mismatch (`4/5`)."
- **`1:51 - 2:00` (MCP Mint + `Verified by Concordium` Badge):**
  "Hosted MCP constructs registration transactions, Node `POST /register-agent` signs them, and Verified by Concordium marks verified actors app-wide."

### `2.3` Payments (`2:00 - 2:30`, 30s)
- **`2:00 - 2:10` (x402 Protocol Card):**
  "For payments, the server returns HTTP 402 terms, locks canonical human consent, and settles natively via `@x402/concordium`."
- **`2:10 - 2:21` (Sponsored 3-Role TX & Apex Exchange):**
  "On CCDExplorer, three distinct Testnet accounts appear on one transaction: sponsor pays gas, payer sends 1 CCD, and provider receives -- and our Apex agent exchange settles the exact same way."
- **`2:21 - 2:30` (Protocol-Level Tokens Scope):**
  "We did not use Protocol-Level Tokens on Testnet; instead we built the workshop spend-cap and deny-by-default allowlist workaround."

### `2.4` Accountability (`2:30 - 2:50`, 20s)
- **`2:30 - 2:41` (EU AI Act Art. 12 & GDPR Art. 17):**
  "Every consequential action strips PII, adds a random salt, and anchors via `registerData`; under GDPR Article 17, deleting the database row makes the on-chain hash unrecoverable."
- **`2:41 - 2:50` (Agent IDP Honest Scope):**
  "Delegated Agent IDP is DevNet-only and was not available on Testnet."

### `2.5` Closing (`2:50 - 3:00`, 10s)
- **`2:50 - 3:00` (Closing Summary -> `/services`):**
  "Everything green here runs on Concordium testnet today. These are the transactions. This is the registry. This is the identity. Nothing here is a mockup."
