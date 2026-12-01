"""Tests for Audit trail, Article 12 compliance, and Concordium RegisterData anchoring."""

from __future__ import annotations

from unittest.mock import AsyncMock, patch
import pytest
from app.crud import audit_event as audit_crud
from app.models.audit_event import AuditEvent
from app.services.concordium.audit_service import AnchorResult, AuditService


@pytest.mark.asyncio
async def test_audit_event_anchor_model_fields() -> None:
    event = AuditEvent(
        action="agent_payment_consent",
        subject_type="job_settlement",
        subject_id="job-123",
        outcome="success",
        payload_hash="e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        anchor_tx_hash="4221332d43e1291880998f77eb2bf20ebcd3f97fb5b0607d727b407b8b54e7d4",
    )
    assert event.action == "agent_payment_consent"
    assert event.payload_hash is not None
    assert event.anchor_tx_hash is not None


@pytest.mark.asyncio
async def test_audit_service_anchor_hash_calls_x402() -> None:
    from app.core.config import Settings

    settings = Settings(
        APP_ENV="test",
        SECRET_KEY="test-only-secret-key-that-is-long-enough-32",
        X402_FACILITATOR_URL="http://localhost:4021",
    )
    service = AuditService(settings=settings)
    dummy_hash = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"

    with patch("httpx.AsyncClient.post") as mock_post:
        from unittest.mock import MagicMock
        mock_response = MagicMock()
        mock_response.status_code = 200
        mock_response.json.return_value = {
            "status": "anchored",
            "hash": dummy_hash,
            "txHash": "4221332d43e1291880998f77eb2bf20ebcd3f97fb5b0607d727b407b8b54e7d4",
        }
        mock_post.return_value = mock_response

        tx_hash = await service.anchor_hash(dummy_hash)
        assert tx_hash == "4221332d43e1291880998f77eb2bf20ebcd3f97fb5b0607d727b407b8b54e7d4"
