/**
 * Reusable Concordium Zero-Knowledge Verification launcher.
 *
 * Wraps @concordium/verification-web-ui so any consequential consent or payment
 * gate (Agent consent, Job Room Verify & Pay) can offer verification in-place.
 */

import { useRef, useState } from 'react'
import { ShieldCheck, Loader2, QrCode, ExternalLink, AlertTriangle } from 'lucide-react'
import QRCode from 'qrcode'
import { initConcordiumModal, type ConcordiumEventData } from '@concordium/verification-web-ui'
import '@concordium/verification-web-ui/dist/verification-web-ui.css'

import { Button } from '@/components/ui/button'
import { useApproveVerification, useRequestVerification } from '@/hooks/useVerification'

export interface ConcordiumVerifyResult {
  nonce: string
  proofReference: string
  accountAddress?: string
}

interface ConcordiumVerifyButtonProps {
  label?: string
  purpose?: 'personhood' | 'age_over_18'
  deferBackendApproval?: boolean
  onVerified?: (result: ConcordiumVerifyResult) => void
  onFailed?: (reason: string) => void
  className?: string
}

export function ConcordiumVerifyButton({
  label = 'Verify Identity on Concordium',
  purpose = 'personhood',
  deferBackendApproval = false,
  onVerified,
  onFailed,
  className,
}: ConcordiumVerifyButtonProps) {
  const request = useRequestVerification()
  const approve = useApproveVerification()
  const activeNonceRef = useRef<string | null>(null)
  const [stage, setStage] = useState<'idle' | 'awaiting' | 'processing' | 'failed' | 'refused'>('idle')
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null)
  const [qrPayload, setQrPayload] = useState<string | null>(null)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  const finishVerification = async (
    nonce: string,
    proofRef: string,
    accountAddr?: string
  ) => {
    setStage('processing')
    if (deferBackendApproval) {
      setStage('idle')
      setQrDataUrl(null)
      onVerified?.({ nonce, proofReference: proofRef, accountAddress: accountAddr })
      return
    }
    try {
      const res = await approve.mutateAsync({
        nonce,
        status: 'approved',
        proof_reference: proofRef,
        ...(accountAddr ? { account_address: accountAddr } : {}),
      })
      if (res.verified) {
        setStage('idle')
        setQrDataUrl(null)
        onVerified?.({ nonce, proofReference: res.proof_reference || proofRef, accountAddress: accountAddr })
      } else {
        setStage('failed')
        setErrorMsg(res.message)
        onFailed?.(res.message)
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Verification approval failed'
      setStage('failed')
      setErrorMsg(msg)
      onFailed?.(msg)
    }
  }

  const handleStart = async () => {
    setErrorMsg(null)
    setStage('awaiting')
    try {
      const req = await request.mutateAsync(purpose)
      activeNonceRef.current = req.nonce
      const payload = req.qr_payload || `concordium://verify?nonce=${req.nonce}&domain=${req.bound_domain}`
      setQrPayload(payload)

      try {
        const url = await QRCode.toDataURL(payload, {
          width: 180,
          margin: 1,
          color: { dark: '#474329', light: '#FAF4ED' },
        })
        setQrDataUrl(url)
      } catch {
        // Backup QR optional
      }

      try {
        await initConcordiumModal({
          network: 'testnet',
          autoDetectMobile: true,
          defaultContainer: '#root',
          metadata: {
            name: 'ProxID',
            description: 'Zero-knowledge identity verification for attributable consent and payments',
            url: typeof window !== 'undefined' ? window.location.origin : 'https://proxid-psi.vercel.app',
            icons: [typeof window !== 'undefined' ? `${window.location.origin}/pwa-192x192.png` : '/pwa-192x192.png'],
          },
          onSuccess: (eventData: ConcordiumEventData) => {
            const payloadObj =
              eventData.data && typeof eventData.data === 'object'
                ? (eventData.data as Record<string, unknown>)
                : {}
            const proofRef =
              payloadObj.proof_reference ||
              payloadObj.presentation ||
              payloadObj.proofRef ||
              (typeof eventData.data === 'string' ? eventData.data : `concordium-zkp-${req.nonce.slice(0, 8)}`)
            const accountAddr =
              typeof payloadObj.accountAddress === 'string'
                ? payloadObj.accountAddress
                : typeof payloadObj.signer === 'string'
                  ? payloadObj.signer
                  : undefined
            void finishVerification(req.nonce, String(proofRef), accountAddr)
          },
          onError: (eventData: ConcordiumEventData) => {
            const reason =
              eventData.data?.message ||
              eventData.data?.error ||
              'Concordium zero-knowledge verification failed.'
            setStage('failed')
            setErrorMsg(String(reason))
            onFailed?.(String(reason))
          },
          onClose: () => {
            setStage('refused')
            setErrorMsg('Wallet modal was closed before presenting proof.')
            if (activeNonceRef.current) {
              void approve.mutateAsync({
                nonce: activeNonceRef.current,
                status: 'refused',
                reason: 'Closed verification modal before completing proof',
              })
            }
          },
          onQRCodeExpired: () => {
            setStage('failed')
            setErrorMsg('Verification QR code expired. Request a new challenge.')
          },
        })
      } catch {
        // QR fallback panel below stays visible if SDK popup is blocked
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not initiate verification request'
      setStage('failed')
      setErrorMsg(msg)
      onFailed?.(msg)
    }
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          intent="primary"
          onClick={() => void handleStart()}
          disabled={request.isPending || approve.isPending || stage === 'processing'}
          className={className}
        >
          {request.isPending || approve.isPending || stage === 'processing' ? (
            <Loader2 size={15} className="animate-spin" />
          ) : (
            <ShieldCheck size={15} />
          )}
          <span>{stage === 'awaiting' ? 'Waiting for Concordium Wallet...' : label}</span>
        </Button>

        {stage === 'awaiting' && activeNonceRef.current && (
          <Button
            type="button"
            intent="secondary"
            size="sm"
            onClick={() =>
              void finishVerification(
                activeNonceRef.current!,
                `concordium-zkp-${activeNonceRef.current!.slice(0, 8)}`
              )
            }
          >
            <QrCode size={14} />
            <span>Submit Completed Wallet Proof</span>
          </Button>
        )}
      </div>

      {qrDataUrl && stage === 'awaiting' && (
        <div className="rounded-xl border border-line bg-page p-3 flex items-center gap-3">
          <img src={qrDataUrl} alt="Concordium ZK Verification QR" className="h-24 w-24 rounded-lg border border-line" />
          <div className="space-y-1 text-xs">
            <p className="font-semibold text-ink">Scan with Concordium Wallet (Testnet)</p>
            <p className="text-muted">Single-use, domain-bound zero-knowledge personhood challenge.</p>
            {qrPayload && (
              <a
                href={qrPayload}
                className="inline-flex items-center gap-1 font-mono text-[11px] text-primary underline"
              >
                <span>Open in Concordium App</span>
                <ExternalLink size={11} />
              </a>
            )}
          </div>
        </div>
      )}

      {errorMsg && (
        <p className="flex items-start gap-1.5 text-xs text-red-700 dark:text-red-300">
          <AlertTriangle size={13} className="mt-0.5 shrink-0" />
          <span>{errorMsg}</span>
        </p>
      )}
    </div>
  )
}
