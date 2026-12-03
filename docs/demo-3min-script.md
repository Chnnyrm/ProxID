# ProxID 3-Minute Concordium & Trusted Agents Script (`?demo=1`)

Open `/services?demo=1` in desktop or `390x844` mobile view. Act 1 runs `0:00 - 0:45` (`45s` setup), Act 2 runs `0:45 - 3:00` (`135s` Concordium proofs), and the tour exits cleanly to `/services`.

---

## ACT 1 - SETUP (`0:00 - 0:45`, 45s)

- **`0:00 - 0:10` (Problem Card - A Stranger at Your Door)**
  "When a pipe bursts at home, local marketplaces force you to let a stranger into your house and send money upfront with zero real proof of who they are."
- **`0:10 - 0:14` (`/map` - Minimal Discovery)**
  "So we built ProxID at real neighborhood coordinates around your `YOU` pin..."
- **`0:14 - 0:18` (`/services` - Verified Human Badges)**
  "...ranking nearby providers who already carry Verified Human badges."
- **`0:18 - 0:26` (`/agent` - `"my back hurts"` Tool Call & Action Chip)**
  "And instead of menus, a user tells `proxidAI` 'my back hurts' -- triggering `search_providers`, ranking nearby relief pros, and surfacing a one-tap Hire chip."
- **`0:26 - 0:32` (`/agent` - Conversation Memory)**
  "Asking 'what did I just ask?' proves thread memory stays persisted in Postgres across routes."
- **`0:32 - 0:39` (`/agent` - Consent & Spend Cap)**
  "Now watch the problem with the agent: as soon as it tries to move money, execution stops at the human consent gate and spend cap."
- **`0:39 - 0:45` (The Accountability Hinge)**
  "Because an AI that can spend your money cannot be trusted on our word alone. Everything for the next two minutes and fifteen seconds is verified on Concordium."

---

## ACT 2 - CONCORDIUM (`0:45 - 3:00`, 135s)

- **`0:45 - 0:50` (Act 2 Intro Card - Concordium End-to-End)**
  "Concordium anchors every single layer: human identity, autonomous agent ownership, sponsored x402 payments, and Article 12 auditability."

### `2.1` Identity (`0:50 - 1:22`, 32s)
- **`0:50 - 1:02` (Evidence Card - SDK Modal, 7 States, Nonce & Deep Link)**
  "Starting with Concordium ID and Verify and Access: `@concordium/verification-web-ui` tracks all seven wallet SDK states using a domain-bound, 300-second single-use nonce and Android/iOS mobile deep links."
- **`1:02 - 1:14` (Live `/profile` Verification Card)**
  "Right here on `/profile`, the live verification panel proves a unique real human who is 18 or older..."
- **`1:14 - 1:22` (Evidence Card - Zero-Knowledge Proof Boundary)**
  "...without revealing or storing a legal name, date of birth, or street address -- zero bytes of PII touch our database."

### `2.2` Agent Identity (`1:22 - 2:00`, 38s)
- **`1:22 - 1:32` (Evidence Card - Official CIS-8004 Registry `#1421` & `#1600`)**
  "Second: agent identity. On contract `12802,0` of Concordium's official Agent Registry, both our B2C consumer agent `proxidAI` (`#1421`) and B2B company agent `Apex Facility Services Agent` (`#1600`) are registered under owner `3LGn...tLgXW`."
- **`1:32 - 1:41` (Evidence Card - Agent Card & Official Detail Page)**
  "Each token points to its signed JSON Agent Card URL listing skills, owner wallet, MCP tools endpoint, and `concordium-badge/v1` metadata."
- **`1:41 - 1:51` (Evidence Card - Live 5-Point Verification + Hash Mismatch)**
  "In the UI, our live 5-point verifier checks contract `12802,0`, Active status, card URL, SHA-256 of served bytes against on-chain `metadata_hash`, and owner -- even flagging legacy hash drift honestly at `4/5` rather than faking a pass."
- **`1:51 - 2:00` (Evidence Card - MCP Server, `/register-agent` & Verified Badge)**
  "Registration was built through Concordium's hosted Agent Registry MCP (`build_register`), signed and submitted by our Node `POST /register-agent` service, and surfaced app-wide via the `Verified by Concordium` badge shown on token `#1421`."

### `2.3` Payments (`2:00 - 2:30`, 30s)
- **`2:00 - 2:10` (Evidence Card - x402 Protocol: HTTP 402 -> Payload -> Settlement)**
  "Third: payments. Job Rooms use `@x402/concordium` -- the server returns HTTP 402 requirements, binds the canonical SHA-256 human consent hash, and settles on-chain."
- **`2:10 - 2:21` (Evidence Card - Sponsored 3-Account Tx + Apex Exchange)**
  "On CCDExplorer you see all three distinct Testnet accounts in action: Sponsor (`3LGn...`) pays the fee, Payer (`4EuB...`) sends `1.000000 CCD`, and Provider (`4nk2...`) receives (`cf44be15...` / `82e63669...`). Our Apex and `proxidAI` exchange routes through this exact x402 Job Room flow."
- **`2:21 - 2:30` (Evidence Card - Protocol-Level Tokens Honest Scope)**
  "Protocol-Level Tokens (`USDR`/PLT) were not used on Testnet; instead we built the workshop spend-isolation workaround with a dedicated payer account, 5k/tx and 20k/day caps, and a deny-by-default allowlist."

### `2.4` Accountability (`2:30 - 2:50`, 20s)
- **`2:30 - 2:41` (Evidence Card - EU AI Act Article 12 + GDPR Article 17)**
  "Fourth: accountability. Every consequential action strips PII, adds a random salt, and anchors SHA-256 hashes with `registerData` -- including batch `a122fabc...` anchoring 50 records. Under GDPR Article 17, deleting the off-chain row makes the on-chain hash unrecoverable."
- **`2:41 - 2:50` (Evidence Card - Agent IDP Honest Boundary)**
  "Finally, Concordium Agent IDP is DevNet-only and was not available on Testnet, so our agents operate with explicit CIS-8004 ownership and server spend caps."

### `2.5` The Closing (`2:50 - 3:00`, 10s)
- **`2:50 - 3:00` (Closing Card -> `/services`)**
  "Everything green here runs on Concordium testnet today. These are the transactions. This is the registry. This is the identity. Nothing here is a mockup."
