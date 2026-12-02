/**
 * Activity & Audit Trail Page.
 *
 * Implements EU AI Act Article 12 continuous automated logging and Concordium
 * RegisterData on-chain anchoring.
 *
 * Architecture note (EU AI Act Art. 12 & GDPR Art. 17):
 * Operational data is held off-chain in PostgreSQL. Consequential decisions
 * (consent, payments, agent negotiations) are salted and hashed (SHA-256).
 * The 32-byte hash is anchored to Concordium testnet via RegisterData transactions.
 * Erasure under GDPR Article 17 deletes off-chain personal data, leaving the on-chain
 * hash mathematically un-invertible while preserving tamper-evident proof of occurrence.
 */

import { useState } from 'react'
import {
  CheckCircle2,
  Clock,
  Copy,
  Check,
  ExternalLink,
  Lock,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  AlertCircle,
  Database,
  Layers,
  UserCheck,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
import { useAuth } from '@/hooks/useAuth'
import { useAnchorPendingAudit, useAuditTrail } from '@/hooks/useAudit'

export function asAuditString(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null
}

export function asRedactedDigest(value: unknown): string | null {
  if (value && typeof value === 'object' && 'text_digest' in value) {
    const digest = (value as { text_digest?: unknown }).text_digest
    if (typeof digest === 'string' && digest.length > 0) return digest
  }
  return null
}

export function ActivityPage() {
  const { isSignedIn } = useAuth()
  const { data, isLoading, isFetching, error: queryError, refetch } = useAuditTrail(50, 0)
  const anchorMutation = useAnchorPendingAudit()

  const [copiedHash, setCopiedHash] = useState<string | null>(null)
  const [statusMsg, setStatusMsg] = useState<string | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)

  const handleCopy = (text: string) => {
    void navigator.clipboard.writeText(text)
    setCopiedHash(text)
    setTimeout(() => {
      setCopiedHash((curr) => (curr === text ? null : curr))
    }, 2000)
  }

  const handleAnchorPending = async () => {
    setStatusMsg(null)
    setActionError(null)
    try {
      const res = await anchorMutation.mutateAsync(50)
      setStatusMsg(`Successfully anchored ${res.anchored} pending event(s) to Concordium.`)
    } catch (err) {
      setActionError(err instanceof Error ? err.message : 'Anchoring failed')
    }
  }

  const anchoredCount = data?.records.filter((r) => r.anchor_tx_hash).length ?? 0
  const pendingCount = (data?.total ?? 0) - anchoredCount
  const displayError =
    actionError ?? (queryError instanceof Error ? queryError.message : null)

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      {/* Top Banner / Breadcrumb */}
      <div
        data-tour="tour-activity-header"
        className="mb-6 flex flex-wrap items-center justify-between gap-4 border-b border-line pb-6"
      >
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-6 w-6 text-structural" />
            <h1 className="font-display text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              Audit Trail & Compliance Log
            </h1>
          </div>
          <p className="mt-1 text-sm text-muted">
            EU AI Act Article 12 continuous automated logging anchored to Concordium blockchain.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Button
            intent="secondary"
            size="sm"
            onClick={() => void refetch()}
            disabled={isFetching}
            className="flex items-center gap-1.5"
          >
            <RefreshCw className={`h-4 w-4 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          {isSignedIn && (
            <Button
              size="sm"
              onClick={() => void handleAnchorPending()}
              disabled={anchorMutation.isPending || isLoading || pendingCount === 0}
              className="flex items-center gap-1.5"
            >
              <Sparkles className="h-4 w-4" />
              {anchorMutation.isPending ? 'Anchoring...' : `Anchor Pending (${pendingCount})`}
            </Button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className="mb-6 flex items-center gap-2 rounded-lg border border-accent/30 bg-accent/10 p-4 text-sm text-ink">
          <CheckCircle2 className="h-5 w-5 text-structural shrink-0" />
          <span>{statusMsg}</span>
        </div>
      )}

      {displayError && (
        <div className="mb-6 flex items-center gap-2 rounded-lg border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-700 dark:text-red-300">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <span>{displayError}</span>
        </div>
      )}

      {/* Article 12 & GDPR Architecture Card */}
      <div className="mb-8 rounded-xl border border-line bg-surface p-6 shadow-sm">
        <div className="flex items-start gap-3">
          <div className="rounded-lg bg-page p-2.5 border border-line">
            <Lock className="h-5 w-5 text-structural" />
          </div>
          <div className="flex-1">
            <h2 className="text-base font-semibold text-ink">
              Article 12 EU AI Act & GDPR Co-existence Architecture
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-muted sm:text-sm">
              Article 12 of the EU AI Act requires automated logging of consequential AI agent
              decisions to guarantee post-market traceability. Simultaneously, GDPR Article 17
              guarantees the Right to Erasure. ProxID solves this dual requirement mathematically:
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="rounded-lg border border-line bg-page p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                  <Database className="h-4 w-4 text-muted" />
                  1. Off-Chain Operational Store
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">
                  Personal records reside in off-chain database tables, fully erasable upon verified
                  user request.
                </p>
              </div>

              <div className="rounded-lg border border-line bg-page p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                  <Layers className="h-4 w-4 text-muted" />
                  2. Salted SHA-256 Nonce
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">
                  Payloads are combined with cryptographic nonces before hashing, preventing rainbow
                  table or collision attacks.
                </p>
              </div>

              <div className="rounded-lg border border-line bg-page p-3.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-ink">
                  <ShieldCheck className="h-4 w-4 text-structural" />
                  3. Concordium RegisterData Anchor
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-muted">
                  Only the 32-byte digest is anchored on-chain. If off-chain data is erased, the hash
                  remains permanently un-invertible.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Metric counters */}
      <div className="mb-6 grid grid-cols-3 gap-3">
        <div className="rounded-lg border border-line bg-surface p-4 text-center">
          <span className="text-xs uppercase tracking-wider text-muted font-mono">Total Logged</span>
          <p className="mt-1 text-2xl font-bold text-ink">{data?.total ?? 0}</p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4 text-center">
          <span className="text-xs uppercase tracking-wider text-muted font-mono">Anchored On-Chain</span>
          <p className="mt-1 text-2xl font-bold text-structural">{anchoredCount}</p>
        </div>
        <div className="rounded-lg border border-line bg-surface p-4 text-center">
          <span className="text-xs uppercase tracking-wider text-muted font-mono">Pending Batch</span>
          <p className="mt-1 text-2xl font-bold text-muted">{pendingCount}</p>
        </div>
      </div>

      {/* Audit Log Table */}
      <div className="rounded-xl border border-line bg-surface overflow-hidden shadow-sm">
        <div className="border-b border-line px-6 py-4 flex items-center justify-between">
          <h3 className="text-sm font-semibold text-ink flex items-center gap-2">
            <Clock className="h-4 w-4 text-muted" />
            Immutable Decision Trail
          </h3>
          <span className="font-mono text-xs text-muted">Concordium Testnet</span>
        </div>

        {isLoading && !data ? (
          <div className="p-12 text-center text-sm text-muted">
            <RefreshCw className="mx-auto h-6 w-6 animate-spin text-muted" />
            <p className="mt-2">Reading cryptographically anchored events...</p>
          </div>
        ) : data && data.records.length > 0 ? (
          <div className="divide-y divide-line overflow-x-auto">
            {data.records.map((rec) => {
              const verifiedAcc = asAuditString(rec.verified_account)
              const consentHash = asAuditString(rec.consent_hash)
              const consentDigest = asRedactedDigest(rec.consent_hash)
              const paymentTx = asAuditString(rec.payment_tx_hash)
              const paymentDigest = asRedactedDigest(rec.payment_tx_hash)
              const payloadHash = asAuditString(rec.payload_hash) ?? ''
              const anchorTx = asAuditString(rec.anchor_tx_hash)
              return (
                <div
                  key={rec.id}
                  className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between hover:bg-page/50 transition-colors"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-sm text-ink capitalize">
                        {rec.action.replace(/_/g, ' ')}
                      </span>
                      <span className="rounded bg-page border border-line px-1.5 py-0.5 font-mono text-[11px] text-muted">
                        {rec.subject_type}
                      </span>
                      <span
                        className={`rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wider ${
                          rec.outcome === 'success' || rec.outcome === 'completed'
                            ? 'bg-accent/10 text-structural border border-accent/20'
                            : 'bg-muted/10 text-muted border border-line'
                        }`}
                      >
                        {rec.outcome}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs text-muted">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5" />
                        {rec.created_at ? new Date(rec.created_at).toLocaleString() : 'Recent'}
                      </span>

                      {payloadHash && (
                        <div className="flex items-center gap-1 font-mono text-[11px]">
                          <span>Record Hash:</span>
                          <span className="text-ink">
                            {payloadHash.length > 16
                              ? `${payloadHash.slice(0, 10)}...${payloadHash.slice(-6)}`
                              : payloadHash}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCopy(payloadHash)}
                            className="text-muted hover:text-ink transition-colors p-0.5"
                            title="Copy full SHA-256 payload hash"
                            aria-label="Copy full SHA-256 payload hash"
                          >
                            {copiedHash === payloadHash ? (
                              <Check className="h-3 w-3 text-structural" />
                            ) : (
                              <Copy className="h-3 w-3" />
                            )}
                          </button>
                        </div>
                      )}
                    </div>

                    {(verifiedAcc || consentHash || consentDigest || paymentTx || paymentDigest) && (
                      <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-mono">
                        {verifiedAcc && (
                          <span className="inline-flex items-center gap-1 rounded border border-structural/30 bg-page px-2 py-0.5 text-ink">
                            <UserCheck className="h-3 w-3 text-structural" />
                            <span>Account: {verifiedAcc}</span>
                          </span>
                        )}
                        {(consentHash || consentDigest) && (
                          <span
                            className="inline-flex items-center gap-1 rounded border border-line bg-page px-2 py-0.5 text-muted"
                            title={consentHash ?? consentDigest ?? undefined}
                          >
                            <span>
                              Consent {consentHash ? 'Hash' : 'Digest'}: {(consentHash ?? consentDigest ?? '').slice(0, 12)}...
                            </span>
                          </span>
                        )}
                        {paymentTx && (
                          <a
                            href={`https://ccdexplorer.io/testnet/transaction/${paymentTx}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded border border-line bg-page px-2 py-0.5 text-ink hover:underline"
                          >
                            <span>Payment Tx: {paymentTx.slice(0, 10)}...</span>
                            <ExternalLink className="h-2.5 w-2.5" />
                          </a>
                        )}
                        {!paymentTx && paymentDigest && (
                          <span
                            className="inline-flex items-center gap-1 rounded border border-line bg-page px-2 py-0.5 text-muted"
                            title={paymentDigest}
                          >
                            <span>Payment Digest: {paymentDigest.slice(0, 12)}...</span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="shrink-0">
                    {anchorTx ? (
                      <a
                        href={
                          rec.explorer_url ??
                          `https://ccdexplorer.io/testnet/transaction/${anchorTx}`
                        }
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-accent/40 bg-accent/10 px-3 py-1.5 text-xs font-medium text-structural hover:bg-accent/20 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-structural"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Anchored: {anchorTx.slice(0, 8)}...</span>
                        <ExternalLink className="h-3 w-3 opacity-70" />
                      </a>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-page px-3 py-1.5 text-xs text-muted font-mono">
                        <Clock className="h-3 w-3" />
                        Pending anchor
                      </span>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="p-12 text-center text-sm text-muted">
            <ShieldCheck className="mx-auto h-8 w-8 text-muted/60" />
            <p className="mt-2 font-medium text-ink">No audit records logged yet</p>
            <p className="mt-1 text-xs">
              Actions performed by agents and verified users will automatically record salted hashes here.
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
