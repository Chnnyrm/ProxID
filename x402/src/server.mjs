/**
 * x402 facilitator and client service for ProxID.
 *
 * A facilitator verifies a client's signed payment and, when it is valid, submits it to
 * the chain having agreed to pay the network fee. ProxID's agent needs this so it can pay
 * a provider without holding the provider's keys and without the user paying gas.
 *
 * DESIGN DECISION: Two funded accounts, and neither belongs to a user:
 *   sponsor: 3LGnFKnaQpMCsTUd3LhefNJ1Fain5d4A31i3ZTzuRhzE9tLgXW   pays the network fee
 *   payer:   4EuBPU3CKVWkWxHxUtq9fhazzuCx9dWFkdL5TjUTwkAwZ3bj98   sends the payment
 * Both are operated by ProxID's backend and are already set in the Render environment.
 * A user never holds a key. The agent spends on the person's behalf after they consent,
 * and the person sees a price, an approval, and a receipt.
 * This is the design decision that makes the product usable: if a person had to manage
 * a wallet, none of them would.
 *
 * The chain work is done by @x402/concordium. This file provides the HTTP surface:
 *   GET  /health      liveness, sponsor and payer presence
 *   GET  /supported   the schemes and networks this facilitator will serve
 *   POST /pay         client signs payment requirements and returns signed payload
 *   POST /verify         check a signed payment without submitting it
 *   POST /settle         submit a signed payment and return the transaction hash
 *   POST /anchor         submit a RegisterData transaction anchoring a 32-byte hash
 *   POST /register-agent register an agent card via CIS-8004 build_register + sign + submit
 *
 * Pure ASCII only.
 */

import crypto from 'node:crypto'
import http from 'node:http'
import { ExactConcordiumScheme } from '@x402/concordium/exact/facilitator'
import { ExactConcordiumScheme as ClientScheme } from '@x402/concordium/exact/client'
import {
  AccountAddress,
  AccountTransactionType,
  CcdAmount,
  ContractAddress,
  DataBlob,
  Energy,
  Parameter,
  ReceiveName,
  TransactionExpiry,
  buildBasicAccountSigner,
  signTransaction,
} from '@concordium/web-sdk'
import { ConcordiumGRPCNodeClient, credentials } from '@concordium/web-sdk/nodejs'
import {
  CONCORDIUM_TESTNET_CAIP2,
  CONCORDIUM_TESTNET_GRPC,
  toConcordiumFacilitatorSigner,
} from '@x402/concordium'

const PORT = Number(process.env.PORT || 8080)

const NETWORK = process.env.CONCORDIUM_NETWORK_CAIP2 || CONCORDIUM_TESTNET_CAIP2

const RPC = process.env.CONCORDIUM_GRPC || CONCORDIUM_TESTNET_GRPC
const [NODE_HOST, NODE_PORT_RAW] = RPC.split(':')
const NODE_PORT = Number(NODE_PORT_RAW || 20000)

const SPONSOR_ADDRESS = process.env.X402_SPONSOR_ADDRESS || ''
const SPONSOR_PRIVATE_KEY = process.env.X402_SPONSOR_PRIVATE_KEY || ''

const PAYER_ADDRESS = process.env.X402_PAYER_ADDRESS || ''
const PAYER_PRIVATE_KEY = process.env.X402_PAYER_PRIVATE_KEY || ''

const REGISTRY_MCP_URL =
  process.env.CONCORDIUM_AGENT_REGISTRY_MCP || 'https://agent-registry-mcp.concordium.com/mcp'

const DEFAULT_APEX_CARD_URL = 'https://proxid-psi.vercel.app/apex-agent-card.json'

let scheme = null
let initError = null

/**
 * Build the facilitator scheme at boot. If the sponsor key is absent the service still starts
 * and reports honestly in /health.
 */
function initialise() {
  if (!SPONSOR_ADDRESS || !SPONSOR_PRIVATE_KEY) {
    initError = 'no sponsor credentials: set X402_SPONSOR_ADDRESS and X402_SPONSOR_PRIVATE_KEY'
    return
  }
  try {
    const signer = toConcordiumFacilitatorSigner(SPONSOR_ADDRESS, SPONSOR_PRIVATE_KEY, {
      host: NODE_HOST,
      port: NODE_PORT,
      useTls: true,
      network: NETWORK,
    })
    scheme = new ExactConcordiumScheme({ signer, requireFinalization: true })
  } catch (error) {
    initError = `could not build the sponsor signer: ${error?.message || String(error)}`
  }
}

function send(res, status, body) {
  const payload = JSON.stringify(body, null, 2)
  res.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(payload),
    'cache-control': 'no-store',
  })
  res.end(payload)
}

function readJson(req, limitBytes = 262144) {
  return new Promise((resolve, reject) => {
    let size = 0
    const chunks = []
    req.on('data', (chunk) => {
      size += chunk.length
      if (size > limitBytes) {
        reject(new Error('request body too large'))
        req.destroy()
        return
      }
      chunks.push(chunk)
    })
    req.on('end', () => {
      if (chunks.length === 0) {
        reject(new Error('empty request body'))
        return
      }
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString('utf8')))
      } catch {
        reject(new Error('request body is not valid JSON'))
      }
    })
    req.on('error', reject)
  })
}

/** Both /verify and /settle take the same shape: { paymentPayload, paymentRequirements }. */
function parsePaymentRequest(body) {
  let payload = body?.paymentPayload ?? body?.payload
  const requirements = body?.paymentRequirements ?? body?.requirements
  if (!payload) throw new Error('missing paymentPayload')
  if (!requirements) throw new Error('missing paymentRequirements')
  if (!payload.accepted && requirements) {
    if (payload.signedTransaction || payload.sender) {
      payload = {
        x402Version: Number(requirements.x402Version || 2),
        accepted: requirements,
        payload,
      }
    } else {
      payload = {
        ...payload,
        accepted: requirements,
      }
    }
  }
  return { payload, requirements }
}

async function callRegistryMcp(toolName, args) {
  const mcpRes = await fetch(REGISTRY_MCP_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      jsonrpc: '2.0',
      id: Date.now(),
      method: 'tools/call',
      params: { name: toolName, arguments: args },
    }),
  })
  if (!mcpRes.ok) {
    throw new Error(`registry MCP HTTP ${mcpRes.status}`)
  }
  const rpc = await mcpRes.json()
  if (rpc.error) {
    throw new Error(`registry MCP error: ${rpc.error.message || JSON.stringify(rpc.error)}`)
  }
  const text = rpc?.result?.content?.[0]?.text
  if (!text) {
    throw new Error(`registry MCP returned empty content for ${toolName}`)
  }
  if (rpc?.result?.isError) {
    throw new Error(`registry MCP tool ${toolName} failed: ${text}`)
  }
  return JSON.parse(text)
}

async function signAndSubmitSponsorTx(txType, payload, waitFinalization = false) {
  const client = new ConcordiumGRPCNodeClient(NODE_HOST, NODE_PORT, credentials.createSsl())
  const sender = AccountAddress.fromBase58(SPONSOR_ADDRESS)
  const nonceInfo = await client.getNextAccountNonce(sender)

  const tx = {
    type: txType,
    header: {
      sender,
      nonce: nonceInfo.nonce,
      expiry: TransactionExpiry.fromDate(new Date(Date.now() + 300000)),
    },
    payload,
  }
  const signer = buildBasicAccountSigner(SPONSOR_PRIVATE_KEY)
  const signature = await signTransaction(tx, signer)
  const txHash = await client.sendAccountTransaction(tx, signature)
  const txHashStr = typeof txHash === 'string' ? txHash : txHash.toString()

  let summary = null
  if (waitFinalization) {
    summary = await client.waitForTransactionFinalization(txHash, 90000)
  }
  return { txHashStr, summary }
}

const routes = {
  'GET /health': async (_req, res) => {
    send(res, scheme ? 200 : 503, {
      status: scheme ? 'ready' : 'not_ready',
      network: NETWORK,
      node: `${NODE_HOST}:${NODE_PORT}`,
      sponsorAddress: SPONSOR_ADDRESS || null,
      sponsorKeyPresent: Boolean(SPONSOR_PRIVATE_KEY),
      payerAddress: PAYER_ADDRESS || null,
      payerKeyPresent: Boolean(PAYER_PRIVATE_KEY),
      detail: initError,
    })
  },

  'GET /supported': async (_req, res) => {
    send(res, 200, {
      kinds: scheme ? [{ scheme: 'exact', network: NETWORK, extra: scheme.getExtra(NETWORK) ?? {} }] : [],
      signers: scheme ? { [NETWORK]: scheme.getSigners(NETWORK) } : {},
    })
  },

  /**
   * POST /pay
   * Accepts { requirements, payerPrivateKeyEnv? } and returns a signed payment payload.
   * Uses @x402/concordium/exact/client to sign transactions on the payer's behalf.
   *
   * Never logs a private key, never returns a private key, never echoes a private key.
   * /pay returns the signed payload only; it does not settle.
   */
  'POST /pay': async (req, res) => {
    let body
    try {
      body = await readJson(req)
    } catch (error) {
      return send(res, 400, { error: error.message })
    }

    const payerAddress = body?.payerAddress || PAYER_ADDRESS
    const keyEnvName = body?.payerPrivateKeyEnv || 'X402_PAYER_PRIVATE_KEY'
    const payerPrivateKey = body?.payerPrivateKey || process.env[keyEnvName] || PAYER_PRIVATE_KEY

    if (!payerAddress || !payerPrivateKey) {
      const missing = []
      if (!payerAddress) missing.push('X402_PAYER_ADDRESS')
      if (!payerPrivateKey) missing.push(keyEnvName)
      return send(res, 503, {
        error: `missing payer credentials: set ${missing.join(' and ')}`,
      })
    }

    const requirements = body?.requirements ?? body?.paymentRequirements
    if (!requirements) {
      return send(res, 400, { error: 'missing requirements in request body' })
    }

    // Enrich requirements if feePayer or network was omitted
    if (!requirements.network) {
      requirements.network = NETWORK
    }
    if (!requirements.extra) {
      requirements.extra = {}
    }
    if (!requirements.extra.feePayer && SPONSOR_ADDRESS) {
      requirements.extra.feePayer = SPONSOR_ADDRESS
    }
    if (!requirements.maxTimeoutSeconds || requirements.maxTimeoutSeconds <= 5) {
      requirements.maxTimeoutSeconds = 60
    }

    try {
      const clientSigner = {
        accountAddress: AccountAddress.fromBase58(payerAddress),
        signer: buildBasicAccountSigner(payerPrivateKey),
      }
      const client = new ClientScheme(clientSigner, {
        grpcUrl: `${NODE_HOST}:${NODE_PORT}`,
        useTls: true,
      })
      const version = Number(requirements.x402Version || 2)
      const created = await client.createPaymentPayload(version, requirements)

      const paymentPayload = {
        x402Version: version,
        accepted: {
          scheme: requirements.scheme || 'exact',
          network: requirements.network,
        },
        payload: created.payload,
      }

      send(res, 200, {
        x402Version: version,
        accepted: paymentPayload.accepted,
        payload: paymentPayload.payload,
        paymentPayload,
      })
    } catch (error) {
      const safeMessage = error?.message?.replace(/[0-9a-fA-F]{64}/g, '[REDACTED]') || String(error)
      send(res, 500, { error: `payment signing failed: ${safeMessage}` })
    }
  },

  'POST /verify': async (req, res) => {
    if (!scheme) return send(res, 503, { isValid: false, invalidReason: initError })
    let parsed
    try {
      parsed = parsePaymentRequest(await readJson(req))
    } catch (error) {
      return send(res, 400, { isValid: false, invalidReason: error.message })
    }
    try {
      const result = await scheme.verify(parsed.payload, parsed.requirements)
      send(res, 200, result)
    } catch (error) {
      send(res, 200, { isValid: false, invalidReason: error?.message || String(error) })
    }
  },

  'POST /settle': async (req, res) => {
    if (!scheme) return send(res, 503, { success: false, errorReason: initError })
    let parsed
    try {
      parsed = parsePaymentRequest(await readJson(req))
    } catch (error) {
      return send(res, 400, { success: false, errorReason: error.message })
    }
    try {
      const result = await scheme.settle(parsed.payload, parsed.requirements)
      // A settle response carries success and the transaction hash. Never upgrade a
      // failure into a success here; the caller decides what to show.
      send(res, 200, result)
    } catch (error) {
      send(res, 200, { success: false, errorReason: error?.message || String(error) })
    }
  },

  'POST /anchor': async (req, res) => {
    let body
    try {
      body = await readJson(req)
    } catch (error) {
      return send(res, 400, { error: error.message })
    }

    const rawHash = body?.hash || body?.data || body?.payload_hash
    if (!rawHash || typeof rawHash !== 'string') {
      return send(res, 400, { error: 'missing 32-byte hex hash in request body' })
    }
    const cleanHash = rawHash.replace(/^0x/, '').trim()
    if (!/^[0-9a-fA-F]{64}$/.test(cleanHash)) {
      return send(res, 400, { error: 'invalid hash: expected 64-character hex string (32 bytes)' })
    }

    if (!SPONSOR_ADDRESS || !SPONSOR_PRIVATE_KEY) {
      return send(res, 503, {
        error: 'missing sponsor credentials: set X402_SPONSOR_ADDRESS and X402_SPONSOR_PRIVATE_KEY',
      })
    }

    try {
      const dataBlob = new DataBlob(Buffer.from(cleanHash, 'hex'))
      const { txHashStr } = await signAndSubmitSponsorTx(
        AccountTransactionType.RegisterData,
        { data: dataBlob },
        false
      )

      send(res, 200, {
        txHash: txHashStr,
        hash: cleanHash,
        explorerUrl: `https://ccdexplorer.io/testnet/transaction/${txHashStr}`,
        timestamp: new Date().toISOString(),
      })
    } catch (error) {
      const safeMessage = error?.message?.replace(/[0-9a-fA-F]{64}/g, '[REDACTED]') || String(error)
      send(res, 500, { error: `anchoring transaction failed: ${safeMessage}` })
    }
  },

  /**
   * POST /register-agent
   * Fetches the agent card bytes (or accepts cardBytesBase64/cardText), computes SHA-256
   * of those exact bytes, calls Concordium Agent Registry MCP `build_register` with
   * network='testnet' and sender=X402_SPONSOR_ADDRESS, signs and submits the CIS-8004
   * Update transaction, waits for finalization, and queries the assigned token id.
   */
  /**
   * POST /set-agent-uri
   *
   * Re-anchors an existing CIS-8004 token to the card we actually serve.
   *
   * The registry stores a metadata_hash at mint time. If the card file later changes, or was
   * minted from different bytes than the deployed URL returns, the on-chain hash stops matching
   * and the five-point verification fails on the hash comparison. This computes the hash of the
   * bytes currently behind the URL and submits setAgentURI, which is the only path the contract
   * offers for correcting a stored hash.
   *
   * Body: { badge | tokenId, agentUri?, metadataHashHex? }
   */
  'POST /set-agent-uri': async (req, res) => {
    let body = {}
    try {
      body = await readJson(req)
    } catch (error) {
      if (error.message !== 'empty request body') {
        return send(res, 400, { error: error.message })
      }
    }

    const badge = String(body?.badge || body?.agentId || '').trim()
    const tokenId = body?.tokenId != null ? String(body.tokenId).trim() : ''
    if (!badge && !tokenId) return send(res, 400, { error: 'provide badge or tokenId' })

    const agentUri = String(body?.agentUri || body?.agent_uri || DEFAULT_APEX_CARD_URL).trim()
    if (!/^https?:\/\//.test(agentUri)) {
      return send(res, 400, { error: 'invalid agentUri: expected http(s) URL' })
    }
    if (!SPONSOR_ADDRESS || !SPONSOR_PRIVATE_KEY) {
      return send(res, 503, { error: 'missing sponsor credentials' })
    }

    let metadataHashHex = typeof body?.metadataHashHex === 'string' ? body.metadataHashHex.trim() : ''
    if (!/^[0-9a-fA-F]{64}$/.test(metadataHashHex)) {
      try {
        const cardRes = await fetch(agentUri)
        if (!cardRes.ok) {
          return send(res, 400, { error: `failed to fetch card URL (${cardRes.status})` })
        }
        const bytes = Buffer.from(await cardRes.arrayBuffer())
        metadataHashHex = crypto.createHash('sha256').update(bytes).digest('hex')
      } catch (error) {
        return send(res, 400, { error: `failed to read card bytes: ${error?.message || String(error)}` })
      }
    }

    let built
    try {
      const query = new URLSearchParams({
        metadata_hash_hex: metadataHashHex,
        agent_uri: agentUri,
        sender: SPONSOR_ADDRESS,
      })
      const mcpRes = await fetch(
        `https://agent-registry-mcp.concordium.com/v1/build-set-agent-uri/${encodeURIComponent(badge || tokenId)}?${query.toString()}`,
        { headers: { accept: 'application/json' } }
      )
      if (!mcpRes.ok) return send(res, 502, { error: `MCP build-set-agent-uri failed (${mcpRes.status})` })
      built = await mcpRes.json()
    } catch (error) {
      return send(res, 502, { error: `MCP build-set-agent-uri failed: ${error?.message || String(error)}` })
    }

    try {
      const updatePayload = {
        amount: CcdAmount.zero(),
        address: ContractAddress.create(
          BigInt(built.contract_address.index),
          BigInt(built.contract_address.subindex ?? 0)
        ),
        receiveName: ReceiveName.fromString(built.receive_name),
        message: Parameter.fromHexString(built.parameter_hex),
        maxContractExecutionEnergy: Energy.create(BigInt(built.suggested_energy || 30000)),
      }
      const submitted = await signAndSubmitSponsorTx(AccountTransactionType.Update, updatePayload, true)
      return send(res, 200, {
        ok: true,
        action: 'setAgentURI',
        agentUri,
        metadataHashHex,
        txHash: submitted.txHashStr,
        explorerUrl: `https://ccdexplorer.io/testnet/transaction/${submitted.txHashStr}`,
      })
    } catch (error) {
      const safe = error?.message?.replace(/[0-9a-fA-F]{64}/g, '[REDACTED]') || String(error)
      return send(res, 500, { error: `setAgentURI failed: ${safe}` })
    }
  },


  'POST /register-agent': async (req, res) => {
    let body = {}
    try {
      body = await readJson(req)
    } catch (error) {
      if (error.message !== 'empty request body') {
        return send(res, 400, { error: error.message })
      }
    }

    const agentUri = String(
      body?.agentUri || body?.agent_uri || body?.cardUrl || DEFAULT_APEX_CARD_URL
    ).trim()
    if (!/^https?:\/\//.test(agentUri)) {
      return send(res, 400, { error: 'invalid agentUri: expected http(s) URL' })
    }

    if (!SPONSOR_ADDRESS || !SPONSOR_PRIVATE_KEY) {
      return send(res, 503, {
        error: 'missing sponsor credentials: set X402_SPONSOR_ADDRESS and X402_SPONSOR_PRIVATE_KEY',
      })
    }

    let cardBytes
    try {
      if (typeof body?.cardBytesBase64 === 'string' && body.cardBytesBase64.length > 0) {
        cardBytes = Buffer.from(body.cardBytesBase64, 'base64')
      } else if (typeof body?.cardText === 'string' && body.cardText.length > 0) {
        cardBytes = Buffer.from(body.cardText, 'utf8')
      } else {
        const cardRes = await fetch(agentUri)
        if (!cardRes.ok) {
          return send(res, 400, { error: `failed to fetch card URL (${cardRes.status}): ${agentUri}` })
        }
        cardBytes = Buffer.from(await cardRes.arrayBuffer())
      }
    } catch (error) {
      return send(res, 400, { error: `failed to read agent card bytes: ${error?.message || String(error)}` })
    }

    if (!cardBytes || cardBytes.length === 0) {
      return send(res, 400, { error: 'agent card body is empty' })
    }

    const metadataHashHex = crypto.createHash('sha256').update(cardBytes).digest('hex')

    let built
    try {
      built = await callRegistryMcp('build_register', {
        network: 'testnet',
        sender: SPONSOR_ADDRESS,
        agent_uri: agentUri,
        metadata_hash_hex: metadataHashHex,
      })
    } catch (error) {
      return send(res, 502, { error: `MCP build_register failed: ${error?.message || String(error)}` })
    }

    let txHashStr
    try {
      const updatePayload = {
        amount: CcdAmount.zero(),
        address: ContractAddress.create(
          BigInt(built.contract_address.index),
          BigInt(built.contract_address.subindex ?? 0)
        ),
        receiveName: ReceiveName.fromString(built.receive_name),
        message: Parameter.fromHexString(built.parameter_hex),
        maxContractExecutionEnergy: Energy.create(BigInt(built.suggested_energy || 30000)),
      }
      const submitted = await signAndSubmitSponsorTx(
        AccountTransactionType.Update,
        updatePayload,
        true
      )
      txHashStr = submitted.txHashStr
    } catch (error) {
      const safeMessage = error?.message?.replace(/[0-9a-fA-F]{64}/g, '[REDACTED]') || String(error)
      return send(res, 500, { error: `CIS-8004 register submission failed: ${safeMessage}` })
    }

    // Query registry MCP for the newly minted token id assigned to SPONSOR_ADDRESS
    let assignedAgent = null
    for (let attempt = 0; attempt < 8; attempt += 1) {
      try {
        const listRes = await callRegistryMcp('agents_by_owner', {
          network: 'testnet',
          owner_account: SPONSOR_ADDRESS,
          limit: 100,
        })
        const matches = (listRes?.agents || []).filter(
          (a) =>
            a.agent_uri === agentUri &&
            String(a.metadata_hash_hex || '').toLowerCase() === metadataHashHex.toLowerCase()
        )
        if (matches.length > 0) {
          matches.sort((a, b) => Number(b.token_id) - Number(a.token_id))
          assignedAgent = matches[0]
          break
        }
      } catch {
        // Retry if indexer lags behind finalization
      }
      await new Promise((r) => setTimeout(r, 1500))
    }

    const tokenId = assignedAgent ? String(assignedAgent.token_id) : null
    let tokenAddress = null
    if (tokenId) {
      try {
        const tokInfo = await callRegistryMcp('agent_of', { network: 'testnet', token_id: tokenId })
        tokenAddress = tokInfo?.token_address || null
      } catch {
        // Leave null if lookup temporarily unavailable
      }
    }

    send(res, 200, {
      txHash: txHashStr,
      explorerUrl: `https://ccdexplorer.io/testnet/transaction/${txHashStr}`,
      tokenId,
      tokenAddress,
      owner: assignedAgent?.owner_account || SPONSOR_ADDRESS,
      agentUri,
      metadataHashHex,
      cardByteLength: cardBytes.length,
      registryAddress: `${built.contract_address.index},${built.contract_address.subindex ?? 0}`,
      buildRegister: built,
      registered: Boolean(tokenId),
    })
  },
}

const server = http.createServer(async (req, res) => {
  const path = (req.url || '/').split('?')[0].replace(/\/+$/, '') || '/'
  const key = `${req.method} ${path}`
  const route = routes[key]
  if (!route) {
    const known = Object.keys(routes).join(', ')
    return send(res, 404, { error: `no route for ${key}`, known })
  }
  try {
    await route(req, res)
  } catch (error) {
    if (!res.headersSent) send(res, 500, { error: error?.message || String(error) })
  }
})

initialise()

server.listen(PORT, '0.0.0.0', () => {
  console.log(`x402 facilitator listening on :${PORT}`)
  console.log(`  network  ${NETWORK}`)
  console.log(`  node     ${NODE_HOST}:${NODE_PORT}`)
  console.log(`  sponsor  ${SPONSOR_ADDRESS || 'MISSING'}`)
  console.log(`  payer    ${PAYER_ADDRESS || 'MISSING'}`)
  if (initError) console.error(`  NOT READY: ${initError}`)
})

for (const signal of ['SIGTERM', 'SIGINT']) {
  process.on(signal, () => {
    console.log(`${signal} received, closing`)
    server.close(() => process.exit(0))
  })
}
