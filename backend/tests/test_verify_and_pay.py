"""Tests for Item 6: unified Verify & Pay flow recording verification, consent, payment, and anchor together."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.core.config import Settings
from app.models.x402_receipt import X402Receipt
from app.services.concordium.audit_service import AuditService
from app.services.concordium.x402_service import NotConfiguredX402Adapter, X402Service
from app.services.payment_service import PaymentService, to_receipt_out
from app.services.spending_policy import AgentSpendingPolicy


def _make_settings() -> Settings:
    return Settings(
        APP_ENV="test",
        SECRET_KEY="test-only-secret-key-that-is-long-enough-32",
        X402_FACILITATOR_URL="http://localhost:4021",
        X402_PAYER_ADDRESS="4EuBPU3CKVWkWxHxUtq9fhazzuCx9dWFkdL5TjUTwkAwZ3bj98",
        X402_SPONSOR_ADDRESS="3LGnFKnaQpMCsTUd3LhefNJ1Fain5d4A31i3ZTzuRhzE9tLgXW",
        CONCORDIUM_X402_MERCHANT_ACCOUNT="4nk2Ko3JT5MTxxxHiZo87pdMmRXqvTn8KjRUQV75BLbkb8UWPy",
    )


def test_to_receipt_out_exposes_unified_verify_and_pay_references() -> None:
    receipt = X402Receipt(
        id=uuid.uuid4(),
        job_id=uuid.uuid4(),
        amount=Decimal("1.00"),
        currency="CCD",
        status="settled",
        network="concordium",
        x402_tx_hash="f" * 64,
        payer_account="4EuBPU3CKVWkWxHxUtq9fhazzuCx9dWFkdL5TjUTwkAwZ3bj98",
        payee_account="4nk2Ko3JT5MTxxxHiZo87pdMmRXqvTn8KjRUQV75BLbkb8UWPy",
        requirements={
            "verify_and_pay": {
                "verified_account": "4EuBPU3CKVWkWxHxUtq9fhazzuCx9dWFkdL5TjUTwkAwZ3bj98",
                "zk_proof_ref": "ccd_zkp_12345678",
                "consent_hash": "c" * 64,
                "anchor_tx_hash": "a" * 64,
            }
        },
        created_at=datetime.now(timezone.utc),
        settled_at=datetime.now(timezone.utc),
    )

    out = to_receipt_out(receipt)
    assert out.x402_tx_hash == "f" * 64
    assert out.verified_account == "4EuBPU3CKVWkWxHxUtq9fhazzuCx9dWFkdL5TjUTwkAwZ3bj98"
    assert out.zk_proof_ref == "ccd_zkp_12345678"
    assert out.consent_hash == "c" * 64
    assert out.anchor_tx_hash == "a" * 64


@pytest.mark.asyncio
async def test_verify_and_pay_requires_verification_for_unverified_actor() -> None:
    settings = _make_settings()
    audit = AuditService(settings)
    svc = PaymentService(settings, X402Service(settings, NotConfiguredX402Adapter(settings)), audit, AgentSpendingPolicy(settings))

    client_id = uuid.uuid4()
    job_id = uuid.uuid4()
    job = SimpleNamespace(
        id=job_id,
        client_id=client_id,
        provider_id=uuid.uuid4(),
        title="Repair kitchen tap",
        price=1.0,
        currency="CCD",
    )
    unverified = SimpleNamespace(
        id=client_id,
        concordium_verified=False,
        concordium_account_address=None,
        concordium_address=None,
        concordium_zk_proof_ref=None,
    )

    db = MagicMock()
    with (
        patch("app.services.payment_service.job_crud.get_by_id", AsyncMock(return_value=job)),
        patch("app.services.payment_service.receipt_crud.get_by_idempotency_key", AsyncMock(return_value=None)),
    ):
        view = await svc.verify_and_pay(
            db,
            unverified,  # type: ignore[arg-type]
            job_id=job_id,
            idempotency_key="verify-pay-test-0001",
        )

    assert view.status == "verification_required"
    assert view.receipt is None


@pytest.mark.asyncio
async def test_verify_and_pay_combines_identity_consent_payment_and_anchor() -> None:
    settings = _make_settings()
    audit = AuditService(settings)
    svc = PaymentService(settings, X402Service(settings, NotConfiguredX402Adapter(settings)), audit, AgentSpendingPolicy(settings))

    client_id = uuid.uuid4()
    provider_id = uuid.uuid4()
    job_id = uuid.uuid4()
    receipt_id = uuid.uuid4()
    payment_tx = "d" * 64
    anchor_tx = "e" * 64

    job = SimpleNamespace(
        id=job_id,
        client_id=client_id,
        provider_id=provider_id,
        title="Inspect electrical panel",
        price=1.0,
        currency="CCD",
    )
    provider = SimpleNamespace(
        id=provider_id,
        concordium_address="4nk2Ko3JT5MTxxxHiZo87pdMmRXqvTn8KjRUQV75BLbkb8UWPy",
        concordium_account_address=None,
    )
    verified_client = SimpleNamespace(
        id=client_id,
        concordium_verified=True,
        concordium_account_address="4EuBPU3CKVWkWxHxUtq9fhazzuCx9dWFkdL5TjUTwkAwZ3bj98",
        concordium_address=None,
        concordium_zk_proof_ref="ccd_zkp_unified_99",
    )
    receipt = X402Receipt(
        id=receipt_id,
        job_id=job_id,
        amount=Decimal("1.00"),
        currency="CCD",
        status="settled",
        network="concordium",
        x402_tx_hash=payment_tx,
        payer_account="4EuBPU3CKVWkWxHxUtq9fhazzuCx9dWFkdL5TjUTwkAwZ3bj98",
        payee_account=provider.concordium_address,
        requirements={},
        created_at=datetime.now(timezone.utc),
        settled_at=datetime.now(timezone.utc),
    )

    db = MagicMock()
    db.add = MagicMock()
    db.flush = AsyncMock()

    pay_response = MagicMock()
    pay_response.status_code = 200
    pay_response.content = b"{}"
    pay_response.json.return_value = {"paymentPayload": {"payload": {"sender": "payer"}}, "requirements": {}}

    with (
        patch("app.services.payment_service.job_crud.get_by_id", AsyncMock(return_value=job)),
        patch("app.services.payment_service.receipt_crud.get_by_idempotency_key", AsyncMock(return_value=None)),
        patch("app.services.payment_service.user_crud.get_by_id", AsyncMock(return_value=provider)),
        patch.object(svc, "fetch_fee_payer", AsyncMock(return_value=settings.X402_SPONSOR_ADDRESS)),
        patch("httpx.AsyncClient.post", AsyncMock(return_value=pay_response)),
        patch.object(
            svc,
            "verify_and_settle",
            AsyncMock(return_value={"success": True, "txHash": payment_tx, "receiptId": str(receipt_id)}),
        ),
        patch("app.services.payment_service.receipt_crud.get_by_id", AsyncMock(return_value=receipt)),
        patch.object(audit, "anchor_event", AsyncMock(return_value=anchor_tx)),
    ):
        view = await svc.verify_and_pay(
            db,
            verified_client,  # type: ignore[arg-type]
            job_id=job_id,
            idempotency_key="verify-pay-test-0002",
            consent_confirmed=True,
        )

    assert view.status == "settled"
    assert view.receipt is not None
    out = to_receipt_out(view.receipt)
    assert out.x402_tx_hash == payment_tx
    assert out.zk_proof_ref == "ccd_zkp_unified_99"
    assert out.verified_account == verified_client.concordium_account_address
    assert out.anchor_tx_hash == anchor_tx
    assert out.consent_hash is not None and len(out.consent_hash) == 64
