"""x402 payment contracts.

Every response in this module can say ``not_configured``. That is not an error
state to be hidden: it is the honest answer until the Concordium credentials
exist, and the shape of the response makes that unmissable.
"""

from __future__ import annotations

import uuid
from datetime import datetime
from typing import Literal

from pydantic import Field

from .base import InputModel, OutputModel

X402Status = Literal[
    "not_configured",
    "pending",
    "settled",
    "failed",
    "demo",
    "verification_required",
]


class VerifyAndPayRequest(InputModel):
    """Unified flow: verify Concordium identity (or use existing verification) and pay via x402."""

    job_id: uuid.UUID
    idempotency_key: str = Field(min_length=8, max_length=128)
    verification_nonce: str | None = Field(default=None, min_length=8, max_length=64)
    proof_reference: str | None = None
    account_address: str | None = None
    consent_confirmed: bool = True


class X402InitiateRequest(InputModel):
    """Ask to start an x402 payment for a job.

    ``idempotency_key`` makes a double-clicked button create one payment, not
    two, once the rail is live.
    """

    job_id: uuid.UUID
    idempotency_key: str = Field(min_length=8, max_length=128)


class X402SettleRequest(InputModel):
    """Ask to settle an initiated payment.

    ``signed_transaction`` and ``sender`` are what the buyer's wallet returns: a
    sender-signed V1 sponsored transaction naming the facilitator as sponsor, and the
    sender account. Omitted, there is nothing to verify and the caller is told so.
    """

    receipt_id: uuid.UUID
    idempotency_key: str = Field(min_length=8, max_length=128)
    signed_transaction: str | None = Field(default=None, max_length=200_000)
    sender: str | None = Field(default=None, max_length=64)


class X402ReceiptOut(OutputModel):
    """A payment record, including the ones that never left the building."""

    id: uuid.UUID
    job_id: uuid.UUID
    amount: float
    currency: str
    status: str
    network: str
    x402_tx_hash: str | None = None
    payer_account: str | None = None
    payee_account: str | None = None
    is_demo: bool = False
    failure_reason: str | None = None
    created_at: datetime
    settled_at: datetime | None = None
    verified_account: str | None = None
    zk_proof_ref: str | None = None
    consent_hash: str | None = None
    anchor_tx_hash: str | None = None


class X402ActionOut(OutputModel):
    """The result of asking the rail to do something.

    One shape for every state, so a client written today keeps working when the
    rail arrives. Reports ``not_configured`` honestly whenever credentials are absent.
    """

    configured: bool
    status: X402Status
    message: str
    network: str
    receipt: X402ReceiptOut | None = None
    requires_verification: bool = False
    zk_proof_ref: str | None = None
    anchor_tx_hash: str | None = None


class X402RequirementsOut(OutputModel):
    """The 402 body, in the shape the packaged server builds.

    Shown to a client so the interface can render what a payment would look like,
    even while no rail is connected.
    """

    x402Version: int
    scheme: str
    network: str
    payTo: str
    price: dict
    description: str
    mimeType: str
    maxTimeoutSeconds: int
    extra: dict


class PaymentQuoteRequest(InputModel):
    """Request parameters for generating an x402 payment quote."""

    amount: str = "1000000"
    asset: str = "CCD"
    pay_to: str | None = None
    description: str = "ProxID verified service payment"
    job_id: uuid.UUID | None = None


class PaymentQuoteOut(OutputModel):
    """An exact payment quote ready for client-side signing."""

    x402Version: int = 2
    scheme: str = "exact"
    network: str
    payTo: str
    amount: str
    asset: str
    description: str
    extra: dict
    price: dict
    jobId: str | None = None


class PaymentProtectedResponse(OutputModel):
    """Successful access to a protected resource post-settlement."""

    success: bool = True
    status: str = "settled"
    txHash: str
    transaction: str
    explorerUrl: str
    payer: str
    payee: str
    amount: str
    asset: str
    receiptId: str | None = None
    jobId: str | None = None
    correlationId: str | None = None
    data: dict
