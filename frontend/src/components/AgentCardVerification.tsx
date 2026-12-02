/**
 * AgentCardVerification.tsx
 * Live Five-Point Agent Card Verification against Concordium CIS-8004 Registry (contract 12802,0).
 *
 * Checks:
 * 1. Registry address is official (12802,0)
 * 2. Agent status is Active
 * 3. Card URL fetched live matches registered URL
 * 4. Hash of fetched card matches on-chain hash
 * 5. Owner named in card matches NFT owner
 *
 * Shows both hashes side by side when hash mismatches, demonstrating tampering detection.
 * Re-verifies every time the card is opened (never cached).
 */

import { CheckCircle2, XCircle, ShieldCheck, ShieldAlert, RefreshCw, AlertTriangle, ExternalLink } from 'lucide-react'
import { useState } from 'react'
import { useVerifyAgentCard } from '@/hooks/useAgent'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

export interface CardCheckItem {
  name: string
  passed: boolean
  detail: string
  on_chain_val?: string | null
  live_val?: string | null
}

export interface VerificationResponse {
  registered?: boolean
  agent_id: string | null
  token_address?: string | null
  registry_address: string
  valid: boolean
  summary: string
  checks: CardCheckItem[]
  failed: string[]
  card: Record<string, unknown>
  card_url: string
  fetch_source?: string
  byte_length?: number
  on_chain_hash: string | null
  live_hash: string | null
  hash_mismatch: boolean
}

interface AgentCardVerificationProps {
  agentKey?: 'proxidai' | 'apex'
  title?: string
  compact?: boolean
  showTamperToggle?: boolean
  onClose?: () => void
}

export function AgentCardVerification({
  agentKey = 'proxidai',
  title,
  compact = false,
  showTamperToggle = true,
  onClose,
}: AgentCardVerificationProps) {
  const [tamper, setTamper] = useState(false)

  // Re-verify on load, no caching across sessions
  const { data, isLoading, isError, refetch, isFetching } = useVerifyAgentCard<VerificationResponse>(
    agentKey,
    tamper
  )

  const agentDisplayName = agentKey === 'apex' ? 'Apex Facility Services Agent' : 'proxidAI'
  const agentRole = agentKey === 'apex' ? 'Provider Business Agent (B2B)' : 'Consumer Representative Agent'

  return (
    <div className={`rounded-2xl border border-structural/40 bg-surface text-ink ${compact ? 'p-3' : 'p-4 sm:p-5'} shadow-sm space-y-4`}>
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 rounded-xl border border-structural bg-page flex items-center justify-center shrink-0">
            <img src="/brands/concordium.svg" alt="Concordium" className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-sm sm:text-base text-ink">{title || agentDisplayName}</h3>
              <Badge tone="quiet">CIS-8004: 12802,0</Badge>
            </div>
            <p className="text-[11px] text-muted">{agentRole}</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {data ? (
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-mono font-bold uppercase ${
                data.valid
                  ? 'border border-structural bg-ink text-page shadow-xs'
                  : 'border border-accent bg-accent/20 text-accent-ink shadow-xs'
              }`}
            >
              {data.valid ? (
                <>
                  <ShieldCheck size={14} className="text-accent" />
                  <span>5/5 Checks Passed</span>
                </>
              ) : (
                <>
                  <ShieldAlert size={14} className="text-negative" />
                  <span>
                    {data.registered === false
                      ? 'Unregistered on Chain'
                      : data.hash_mismatch
                        ? 'Hash Mismatch Detected'
                        : 'Verification Failed'}
                  </span>
                </>
              )}
            </span>
          ) : null}

          <Button
            intent="ghost"
            size="sm"
            onClick={() => void refetch()}
            loading={isFetching}
            loadingText="Verifying..."
            title="Re-verify against live on-chain registry"
          >
            <RefreshCw size={12} className={isFetching ? 'animate-spin' : ''} />
          </Button>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              className="text-muted hover:text-ink text-xs font-bold px-2 py-1"
            >
              Close
            </button>
          )}
        </div>
      </div>

      {/* Loading state */}
      {isLoading && (
        <div className="py-6 flex flex-col items-center justify-center gap-2 text-xs text-muted">
          <RefreshCw size={18} className="animate-spin text-accent" />
          <span>Executing live 5-point on-chain registry verification...</span>
        </div>
      )}

      {/* Error state */}
      {isError && (
        <div className="rounded-xl border border-negative/30 bg-negative/10 p-3 text-xs text-negative flex items-center gap-2">
          <XCircle size={15} className="shrink-0" />
          <span>Could not complete agent registry verification. Check connection and retry.</span>
        </div>
      )}

      {/* Verification Results */}
      {data && (
        <div className="space-y-3">
          {/* Summary Banner */}
          <div
            className={`rounded-xl p-3 border text-xs flex flex-wrap items-center justify-between gap-2 ${
              data.valid
                ? 'border-structural/30 bg-sunken/40 text-ink'
                : 'border-negative/40 bg-accent/15 text-accent-ink'
            }`}
          >
            <div className="flex items-center gap-2">
              {data.valid ? (
                <CheckCircle2 size={16} className="text-accent shrink-0" />
              ) : (
                <AlertTriangle size={16} className="text-negative shrink-0" />
              )}
              <span className="font-semibold">{data.summary}</span>
            </div>
            <span className="text-[11px] font-mono text-muted">
              Contract: {data.registry_address} | Token ID: {data.agent_id ? `#${data.agent_id}` : 'Unregistered'}
            </span>
          </div>

          {/* 5-point checklist */}
          <div className="space-y-2">
            {data.checks.map((check, idx) => (
              <div
                key={check.name}
                className={`p-2.5 rounded-xl border text-xs transition-colors ${
                  check.passed
                    ? 'border-line/60 bg-surface hover:bg-sunken/30'
                    : 'border-negative/50 bg-accent/10'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2">
                    <span className="mt-0.5">
                      {check.passed ? (
                        <CheckCircle2 size={14} className="text-accent" />
                      ) : (
                        <XCircle size={14} className="text-negative" />
                      )}
                    </span>
                    <div>
                      <p className="font-semibold text-ink">
                        {idx + 1}. {formatCheckTitle(check.name)}
                      </p>
                      <p className="text-[11px] text-muted mt-0.5">{check.detail}</p>
                    </div>
                  </div>
                  <span
                    className={`text-[10px] font-mono px-2 py-0.5 rounded-full font-bold uppercase ${
                      check.passed ? 'bg-ink text-page' : 'bg-negative text-page'
                    }`}
                  >
                    {check.passed ? 'Pass' : 'Fail'}
                  </span>
                </div>

                {/* Additional details for values */}
                {(check.on_chain_val || check.live_val) && (
                  <div className="mt-2 pt-2 border-t border-line/40 grid grid-cols-1 sm:grid-cols-2 gap-2 text-[10px] font-mono">
                    <div className="truncate">
                      <span className="text-muted block">On-chain registered:</span>
                      <span className="text-ink font-semibold">{check.on_chain_val || 'null'}</span>
                    </div>
                    <div className="truncate">
                      <span className="text-muted block">Live value:</span>
                      <span className={check.passed ? 'text-ink font-semibold' : 'text-negative font-bold'}>
                        {check.live_val || 'null'}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Side-by-side cryptographic hash comparison (match or mismatch) */}
          {(data.on_chain_hash || data.live_hash) && (
            <div
              className={`rounded-xl border-2 p-3.5 space-y-2.5 text-xs text-ink ${
                data.hash_mismatch || tamper
                  ? 'border-accent bg-accent/15'
                  : 'border-structural/40 bg-page'
              }`}
            >
              <div className="flex items-center justify-between gap-2 font-bold">
                <span className="flex items-center gap-2">
                  {data.hash_mismatch || tamper ? (
                    <AlertTriangle size={16} className="text-negative" />
                  ) : (
                    <CheckCircle2 size={16} className="text-accent" />
                  )}
                  <span>
                    {data.hash_mismatch || tamper
                      ? 'Hash Mismatch: On-Chain Digest != Served Card Bytes'
                      : data.registered === false
                        ? 'Unregistered Card Digest Preview'
                        : 'SHA-256 Digest Verified Byte-for-Byte'}
                  </span>
                </span>
                {data.byte_length ? (
                  <span className="font-mono text-[10px] text-muted font-normal">
                    {data.byte_length} bytes ({data.fetch_source || 'live'})
                  </span>
                ) : null}
              </div>

              {data.hash_mismatch && !tamper && (
                <p className="text-[11px] text-muted leading-relaxed">
                  The bytes served at {data.card_url} hash to a different SHA-256 than the metadata_hash currently anchored on Concordium contract 12802,0. Both digests are shown honestly below.
                </p>
              )}

              <div className="space-y-1.5 font-mono text-[11px]">
                <div className="p-2 rounded-lg bg-surface border border-line">
                  <span className="text-muted block text-[10px] uppercase font-bold tracking-wider">
                    On-chain metadata_hash_hex (CIS-8004):
                  </span>
                  <span className="text-ink font-bold break-all select-all">
                    {data.on_chain_hash || 'None (not yet anchored on chain)'}
                  </span>
                </div>

                <div
                  className={`p-2 rounded-lg border ${
                    data.hash_mismatch || tamper
                      ? 'bg-accent/20 border-structural'
                      : 'bg-surface border-line'
                  }`}
                >
                  <span
                    className={`block text-[10px] uppercase font-bold tracking-wider ${
                      data.hash_mismatch || tamper ? 'text-negative' : 'text-muted'
                    }`}
                  >
                    {tamper
                      ? 'Tampered card bytes SHA-256:'
                      : 'Served card bytes SHA-256:'}
                  </span>
                  <span
                    className={`font-bold break-all select-all ${
                      data.hash_mismatch || tamper ? 'text-negative' : 'text-ink'
                    }`}
                  >
                    {data.live_hash || 'Unavailable'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Tamper testing toggle button */}
          {showTamperToggle && (
            <div className="pt-2 border-t border-line flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-muted text-[11px]">
                Inspect live CIS-8004 hash mismatch detection when a fetched card is modified:
              </span>
              <button
                type="button"
                onClick={() => setTamper(!tamper)}
                className={`px-3 py-1 rounded-lg border text-xs font-semibold transition-colors ${
                  tamper
                    ? 'border-accent bg-accent text-accent-ink'
                    : 'border-line bg-surface text-ink hover:bg-sunken'
                }`}
              >
                {tamper ? 'Restore Authentic Card' : 'Demonstrate Tampering Mismatch'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

function formatCheckTitle(name: string): string {
  switch (name) {
    case 'official_registry':
      return 'Registry address is official (12802,0)'
    case 'status_active':
      return 'Agent status is Active'
    case 'card_url_matches':
      return 'Card URL fetched live matches registered URL'
    case 'card_hash_matches':
      return 'Hash of fetched card matches on-chain hash'
    case 'owner_matches':
      return 'Owner named in card matches NFT owner'
    default:
      return name.replace(/_/g, ' ')
  }
}
