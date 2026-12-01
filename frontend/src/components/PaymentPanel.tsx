/**
 * The Unified Verify & Pay panel in a job room.
 *
 * Implements the single-flow pattern:
 * 1. Verify Concordium identity (zero-knowledge proof)
 * 2. Record attributable human consent + Settle x402 payment on Concordium
 * 3. Display one combined receipt holding verified account/ZK ref, x402 payment tx,
 *    receipt ID, and on-chain RegisterData anchor transaction hash.
 */

import {
  AlertTriangle,
  CheckCircle,
  ExternalLink,
  Link2,
  ShieldCheck,
  UserCheck,
} from 'lucide-react'

import { ConcordiumVerifyButton } from '@/components/ConcordiumVerifyButton'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card, CardBody, CardHeader } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { useAuth } from '@/hooks/useAuth'
import { usePaymentStatus, useVerifyAndPay } from '@/hooks/usePayments'
import { money, paymentLabel } from '@/lib/format'

export function PaymentPanel({
  jobId,
  amount,
  currency,
  jobTxHash,
  canPay = false,
}: {
  jobId: string
  amount: number
  currency: string
  jobTxHash?: string | null
  canPay?: boolean
}) {
  const { user } = useAuth()
  const status = usePaymentStatus(jobId, true)
  const verifyAndPay = useVerifyAndPay(jobId)
  const receipt = status.data ?? null

  const busy = verifyAndPay.isPending
  const answer = verifyAndPay.data ?? null

  const effectiveTxHash = receipt?.x402_tx_hash || jobTxHash || null
  const isSettled = receipt?.status === 'settled' || Boolean(effectiveTxHash)

  return (
    <Card data-tour="tour-job-payment">
      <CardHeader
        title="Verify & Pay"
        hint="Single flow: Concordium ZK identity + attributable consent + x402 settlement."
        action={
          isSettled ? (
            <Badge tone="positive" className="inline-flex items-center gap-1">
              <CheckCircle size={11} aria-hidden="true" />
              Verified & Settled
            </Badge>
          ) : (
            <Badge tone="neutral">{paymentLabel(receipt?.status)}</Badge>
          )
        }
      />

      <CardBody className="space-y-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-sm text-muted">Amount on the job</span>
          <span className="text-lg font-semibold text-ink">{money(amount, currency)}</span>
        </div>

        {/* Single Combined Verify & Pay Receipt */}
        {status.isLoading ? (
          <Skeleton className="h-24 w-full" />
        ) : receipt || effectiveTxHash ? (
          <dl className="space-y-1.5 rounded-xl border border-line bg-sunken/40 p-3 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-muted">Status</dt>
              <dd className="font-medium text-ink">
                {isSettled ? 'Verified & Settled on Concordium' : paymentLabel(receipt?.status)}
              </dd>
            </div>

            {receipt?.id && (
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Receipt ID</dt>
                <dd className="font-mono text-[11px] text-ink truncate max-w-[190px]" title={receipt.id}>
                  {receipt.id}
                </dd>
              </div>
            )}

            {(receipt?.verified_account || receipt?.zk_proof_ref) && (
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Verified Identity</dt>
                <dd
                  className="font-mono text-[11px] text-ink truncate max-w-[190px]"
                  title={receipt.verified_account || receipt.zk_proof_ref || ''}
                >
                  {receipt.verified_account || receipt.zk_proof_ref}
                </dd>
              </div>
            )}

            {receipt?.zk_proof_ref && (
              <div className="flex justify-between gap-2">
                <dt className="text-muted">ZK Proof Ref</dt>
                <dd className="font-mono text-[11px] text-ink truncate max-w-[190px]" title={receipt.zk_proof_ref}>
                  {receipt.zk_proof_ref}
                </dd>
              </div>
            )}

            <div className="flex justify-between items-center gap-2">
              <dt className="text-muted">x402 Payment Tx</dt>
              <dd className="text-ink">
                {effectiveTxHash ? (
                  <a
                    href={`https://ccdexplorer.io/testnet/transaction/${effectiveTxHash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono font-semibold text-primary underline hover:text-primary-hover"
                    title="View settlement transaction on Concordium Explorer"
                  >
                    <span>{effectiveTxHash.slice(0, 10)}...{effectiveTxHash.slice(-8)}</span>
                    <ExternalLink size={12} aria-hidden="true" />
                  </a>
                ) : (
                  <span className="text-muted">No settlement yet. No transaction hash exists.</span>
                )}
              </dd>
            </div>

            {receipt?.consent_hash && (
              <div className="flex justify-between gap-2">
                <dt className="text-muted">Consent Hash</dt>
                <dd className="font-mono text-[11px] text-ink truncate max-w-[190px]" title={receipt.consent_hash}>
                  {receipt.consent_hash.slice(0, 14)}...
                </dd>
              </div>
            )}

            {receipt?.anchor_tx_hash && (
              <div className="flex justify-between items-center gap-2">
                <dt className="text-muted">Audit Anchor Tx</dt>
                <dd className="text-ink">
                  <a
                    href={`https://ccdexplorer.io/testnet/transaction/${receipt.anchor_tx_hash}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-mono font-semibold text-structural underline"
                    title="View RegisterData audit anchor on Concordium Explorer"
                  >
                    <span>{receipt.anchor_tx_hash.slice(0, 10)}...{receipt.anchor_tx_hash.slice(-6)}</span>
                    <ExternalLink size={12} aria-hidden="true" />
                  </a>
                </dd>
              </div>
            )}
          </dl>
        ) : (
          <p className="rounded-xl border border-dashed border-line p-3 text-xs text-muted">
            No settlement yet. Complete Verify & Pay below to record identity, consent, and payment together.
          </p>
        )}

        {/* Dual On-Chain Verification Links when Settled */}
        {effectiveTxHash ? (
          <div className="flex flex-wrap gap-2 pt-1">
            <a
              href={`https://testnet.ccdscan.io/?r=${effectiveTxHash}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-accent/40 bg-accent/10 text-xs font-mono font-medium text-ink hover:bg-accent/20 transition-all shadow-xs"
            >
              <ExternalLink size={13} className="text-accent" aria-hidden="true" />
              <span>Payment Tx (CCDScan)</span>
            </a>
            {receipt?.anchor_tx_hash && (
              <a
                href={`https://ccdexplorer.io/testnet/transaction/${receipt.anchor_tx_hash}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-structural/40 bg-page text-xs font-mono font-medium text-ink hover:bg-sunken transition-all shadow-xs"
              >
                <Link2 size={13} className="text-structural" aria-hidden="true" />
                <span>Audit Anchor (Explorer)</span>
              </a>
            )}
          </div>
        ) : null}

        {answer ? (
          <p
            role="status"
            className="flex items-start gap-2 rounded-xl border border-line bg-accent-wash p-3 text-xs text-ink"
          >
            <AlertTriangle size={14} className="mt-0.5 shrink-0" aria-hidden="true" />
            <span>{answer.message}</span>
          </p>
        ) : null}

        {verifyAndPay.isError ? (
          <p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-xs text-red-700 dark:text-red-300">
            {verifyAndPay.error instanceof Error
              ? verifyAndPay.error.message
              : 'Could not complete Verify & Pay flow.'}
          </p>
        ) : null}

        {!isSettled && (canPay || user) ? (
          <div className="space-y-2.5 pt-1">
            {user?.concordium_verified ? (
              <div className="space-y-2">
                <div className="flex items-center gap-1.5 rounded-lg border border-accent/30 bg-accent/10 px-2.5 py-1.5 text-[11px] text-ink">
                  <UserCheck size={14} className="text-structural shrink-0" />
                  <span>
                    Step 1 complete: Concordium identity verified
                    {user.concordium_account_address ? ` (${user.concordium_account_address.slice(0, 10)}...)` : ''}
                  </span>
                </div>
                <Button
                  intent="primary"
                  onClick={() => verifyAndPay.mutate({ consentConfirmed: true })}
                  loading={busy}
                  loadingLabel="Recording consent and settling x402..."
                  disabled={busy}
                  className="w-full"
                >
                  <ShieldCheck size={15} aria-hidden="true" />
                  Approve Consent & Pay via x402
                </Button>
              </div>
            ) : (
              <div className="space-y-2 rounded-xl border border-structural/40 bg-page p-3">
                <p className="text-xs font-semibold text-ink">
                  Step 1 of 2: Verify Concordium Identity First
                </p>
                <p className="text-[11px] text-muted leading-relaxed">
                  Your zero-knowledge proof and x402 settlement are recorded as a single anchored receipt.
                </p>
                <ConcordiumVerifyButton
                  deferBackendApproval
                  label="Verify Identity & Pay"
                  onVerified={(res) => {
                    verifyAndPay.mutate({
                      verificationNonce: res.nonce,
                      proofReference: res.proofReference,
                      accountAddress: res.accountAddress,
                      consentConfirmed: true,
                    })
                  }}
                />
              </div>
            )}
          </div>
        ) : isSettled ? (
          <div className="text-xs text-muted">
            Verify & Pay completed. Identity verification, consent hash, x402 settlement, and audit anchor are recorded together.
          </div>
        ) : null}

        <p className="text-[11px] leading-relaxed text-muted">
          x402 rail operates via dual managed keys: the backend payer account signs the transfer,
          and the Concordium facilitator sponsors gas. A user never holds a private key.
        </p>
      </CardBody>
    </Card>
  )
}
