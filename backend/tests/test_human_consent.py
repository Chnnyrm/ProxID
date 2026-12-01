"""Tests for Item 5: human consent tied to verified Concordium identity and on-chain anchor."""

from __future__ import annotations

import uuid
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest

from app.core.config import Settings
from app.services.concordium.audit_service import AuditService, canonical_consent_hash
from app.services.concordium.identity_service import StubIdentityAdapter
from app.services.verification_service import VerificationService


def _make_settings() -> Settings:
    return Settings(
        APP_ENV="test",
        SECRET_KEY="test-only-secret-key-that-is-long-enough-32",
        X402_FACILITATOR_URL="http://localhost:4021",
    )


@pytest.mark.asyncio
async def test_unverified_user_consent_requires_verification_first() -> None:
    settings = _make_settings()
    audit = AuditService(settings)
    svc = VerificationService(settings, StubIdentityAdapter(), audit)

    db = MagicMock()
    db.add = MagicMock()
    db.flush = AsyncMock()

    unverified_user = SimpleNamespace(
        id=uuid.uuid4(),
        concordium_verified=False,
        concordium_account_address=None,
        concordium_address=None,
        concordium_zk_proof_ref=None,
    )

    result = await svc.record_consent(
        db,
        unverified_user,  # type: ignore[arg-type]
        scope="agent_pay_for_service",
        consent_payload={"amount": 1.0, "asset": "CCD"},
    )

    assert result["consented"] is False
    assert result["requires_verification"] is True
    assert "Verify your identity on Concordium first" in str(result["message"])


@pytest.mark.asyncio
async def test_verified_user_consent_records_account_hash_and_anchor_tx() -> None:
    settings = _make_settings()
    audit = AuditService(settings)
    svc = VerificationService(settings, StubIdentityAdapter(), audit)

    db = MagicMock()
    db.add = MagicMock()
    db.flush = AsyncMock()

    verified_user = SimpleNamespace(
        id=uuid.uuid4(),
        concordium_verified=True,
        concordium_account_address="4EuBPU3CKVWkWxHxUtq9fhazzuCx9dWFkdL5TjUTwkAwZ3bj98",
        concordium_address=None,
        concordium_zk_proof_ref="ccd_zkp_9988aabb",
    )
    terms = {"scope": "agent_pay_for_service", "amount": 2.5, "asset": "CCD"}
    expected_consent_hash = canonical_consent_hash(terms)
    expected_anchor_tx = "a" * 64

    with patch.object(audit, "anchor_hash", AsyncMock(return_value=expected_anchor_tx)):
        result = await svc.record_consent(
            db,
            verified_user,  # type: ignore[arg-type]
            scope="agent_pay_for_service",
            consent_payload=terms,
        )

    assert result["consented"] is True
    assert result["requires_verification"] is False
    assert result["verified_account"] == verified_user.concordium_account_address
    assert result["zk_proof_ref"] == "ccd_zkp_9988aabb"
    assert result["consent_hash"] == expected_consent_hash
    assert result["anchor_tx_hash"] == expected_anchor_tx
    assert result["explorer_url"] == f"https://ccdexplorer.io/testnet/transaction/{expected_anchor_tx}"


@pytest.mark.asyncio
async def test_agent_pay_for_service_blocks_unverified_user() -> None:
    from app.services.agent_tools import ToolContext, _tool_pay_for_service

    settings = _make_settings()
    audit = AuditService(settings)
    payments = SimpleNamespace(_settings=settings, _audit=audit)
    unverified_user = SimpleNamespace(
        id=uuid.uuid4(),
        concordium_verified=False,
        concordium_account_address=None,
        concordium_address=None,
        concordium_zk_proof_ref=None,
        agent_account_address=None,
    )

    db = MagicMock()
    db.execute = AsyncMock(return_value=SimpleNamespace(scalar_one_or_none=lambda: None))
    ctx = ToolContext(
        db=db,
        user=unverified_user,  # type: ignore[arg-type]
        jobs=MagicMock(),
        listings=MagicMock(),
        messages=MagicMock(),
        payments=payments,  # type: ignore[arg-type]
        users=MagicMock(),
    )

    outcome = await _tool_pay_for_service(
        ctx,
        {
            "amount": 1.0,
            "consent": True,
            "recipient_account": "4nk2Ko3JT5MTxxxHiZo87pdMmRXqvTn8KjRUQV75BLbkb8UWPy",
        },
    )

    assert outcome["ok"] is False
    assert outcome["requires_verification"] is True
    assert outcome["status"] == "verification_required"
