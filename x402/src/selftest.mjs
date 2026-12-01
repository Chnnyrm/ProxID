/**
 * Proves the service can start and answer, without credentials and without a network.
 *
 * Three production outages in this project came from code that imported locally and
 * failed on the platform. This does the opposite: it boots the real server with no
 * credentials and asserts it reports itself as not ready rather than crashing or lying.
 * Pure ASCII only.
 */

import { spawn } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const here = path.dirname(fileURLToPath(import.meta.url))
const PORT = 8099

function fail(message) {
  console.error(`[FAIL] ${message}`)
  process.exit(1)
}

const child = spawn(process.execPath, [path.join(here, 'server.mjs')], {
  env: {
    ...process.env,
    PORT: String(PORT),
    X402_SPONSOR_ADDRESS: '',
    X402_SPONSOR_PRIVATE_KEY: '',
    X402_PAYER_ADDRESS: '',
    X402_PAYER_PRIVATE_KEY: '',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
})

let booted = false
child.stdout.on('data', (d) => { if (String(d).includes('listening')) booted = true })
child.stderr.on('data', (d) => process.stderr.write(d))

const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

try {
  for (let i = 0; i < 50 && !booted; i += 1) await sleep(100)
  if (!booted) fail('the server did not report that it was listening')
  console.log('[OK] server boots with no credentials')

  const health = await fetch(`http://127.0.0.1:${PORT}/health`)
  const body = await health.json()
  if (health.status !== 503) fail(`/health must be 503 without a sponsor key, got ${health.status}`)
  if (body.status !== 'not_ready') fail(`/health must say not_ready, got ${body.status}`)
  if (!body.detail) fail('/health must explain what is missing')
  if (body.payerKeyPresent !== false) fail('/health must report payerKeyPresent as false without key')
  console.log(`[OK] /health is honest: ${body.detail}`)
  console.log('[OK] /health reports payer credentials status accurately')

  const supported = await fetch(`http://127.0.0.1:${PORT}/supported`)
  const kinds = (await supported.json()).kinds
  if (Array.isArray(kinds) && kinds.length > 0) fail('/supported must list no schemes without a signer')
  console.log('[OK] /supported claims nothing it cannot do')

  const pay = await fetch(`http://127.0.0.1:${PORT}/pay`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ requirements: {} }),
  })
  if (pay.status !== 503) fail(`/pay must be 503 without payer credentials, got ${pay.status}`)
  const payBody = await pay.json()
  if (!payBody.error || !payBody.error.includes('missing payer credentials')) {
    fail(`/pay error must report missing payer credentials, got: ${JSON.stringify(payBody)}`)
  }
  console.log('[OK] /pay refuses without payer credentials')

  const settle = await fetch(`http://127.0.0.1:${PORT}/settle`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ paymentPayload: {}, paymentRequirements: {} }),
  })
  if (settle.status !== 503) fail(`/settle must be 503 without a signer, got ${settle.status}`)
  console.log('[OK] /settle refuses rather than pretending')

  const anchorNoCreds = await fetch(`http://127.0.0.1:${PORT}/anchor`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ hash: 'a3f2c31d925775def90a9b5d19ff4e47c9afec0036a7614486dcb5991d12d53d' }),
  })
  if (anchorNoCreds.status !== 503) fail(`/anchor must be 503 without sponsor credentials, got ${anchorNoCreds.status}`)
  console.log('[OK] /anchor refuses without sponsor credentials')

  const anchorBadHash = await fetch(`http://127.0.0.1:${PORT}/anchor`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ hash: 'not-a-32-byte-hash' }),
  })
  if (anchorBadHash.status !== 400) fail(`/anchor must be 400 with invalid hash, got ${anchorBadHash.status}`)
  console.log('[OK] /anchor validates 32-byte hex hash format')

  const regBadUri = await fetch(`http://127.0.0.1:${PORT}/register-agent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ agentUri: 'ftp://invalid-scheme' }),
  })
  if (regBadUri.status !== 400) fail(`/register-agent must reject non-http agentUri with 400, got ${regBadUri.status}`)
  console.log('[OK] /register-agent validates agentUri format')

  const regNoCreds = await fetch(`http://127.0.0.1:${PORT}/register-agent`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ agentUri: 'https://proxid-psi.vercel.app/apex-agent-card.json' }),
  })
  if (regNoCreds.status !== 503) fail(`/register-agent must be 503 without sponsor credentials, got ${regNoCreds.status}`)
  console.log('[OK] /register-agent refuses without sponsor credentials')

  const missing = await fetch(`http://127.0.0.1:${PORT}/nope`)
  if (missing.status !== 404) fail(`unknown routes must 404, got ${missing.status}`)
  console.log('[OK] unknown routes are 404 with the known list')

  console.log('\n[OK] facilitator selftest passed')
} finally {
  child.kill('SIGTERM')
}
