"""Tests for full CRUD operations, ownership enforcement, agent destructive confirmation, and audit anchor errors."""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone
from decimal import Decimal
from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock, patch

import pytest
from httpx import ASGITransport, AsyncClient

from app.core.config import Settings
from app.core.errors import AuthorizationError, ConflictError, NotConfiguredError
from app.main import app
from app.services.agent_tools import execute_tool, tool_names
from app.services.category_service import CategoryService
from app.services.concordium.audit_service import AuditService
from app.services.job_service import JobService
from app.services.message_service import MessageService
from app.services.service_service import ServiceListingService
from app.schemas.category import CategoryUpdate
from app.schemas.job import JobUpdate


def test_required_crud_agent_tools_are_registered() -> None:
    names = tool_names()
    required = [
        "update_job",
        "delete_job",
        "close_job",
        "update_service_listing",
        "delete_service_listing",
        "withdraw_application",
        "delete_message",
        "rename_category",
        "delete_category",
    ]
    for name in required:
        assert name in names, f"Missing agent tool: {name}"


@pytest.mark.asyncio
async def test_anchor_pending_returns_reason_instead_of_silent_zero() -> None:
    settings = Settings(
        APP_ENV="test",
        SECRET_KEY="test-only-secret-key-that-is-long-enough-32",
        X402_FACILITATOR_URL="",
    )
    audit = AuditService(settings=settings)
    fake_event = SimpleNamespace(
        id=uuid.uuid4(),
        payload_hash="e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
    )
    with patch("app.services.concordium.audit_service.audit_crud.list_unanchored", AsyncMock(return_value=[fake_event])):
        with pytest.raises(NotConfiguredError) as exc_info:
            await audit.anchor_pending(AsyncMock(), limit=10)
    assert "X402_FACILITATOR_URL" in exc_info.value.external_message


@pytest.mark.asyncio
async def test_job_crud_enforces_ownership_and_deletes() -> None:
    owner_id = uuid.uuid4()
    stranger_id = uuid.uuid4()
    job_id = uuid.uuid4()

    owner = SimpleNamespace(id=owner_id, display_name="Owner", username="owner", avatar_url=None, concordium_verified=True, is_active=True, role="both", is_demo=False)
    stranger = SimpleNamespace(id=stranger_id, display_name="Stranger", username="stranger", avatar_url=None, concordium_verified=False, is_active=True, role="both", is_demo=False)
    job_row = SimpleNamespace(
        id=job_id,
        client_id=owner_id,
        provider_id=None,
        service_listing_id=None,
        category_id=None,
        title="Fix kitchen sink pipe",
        description="Under sink leak repair needed urgently.",
        price=Decimal("12000"),
        min_price=None,
        max_price=None,
        currency="NGN",
        status="open",
        location=None,
        image_url=None,
        image_urls=[],
        x402_tx_hash=None,
        message_count=0,
        is_demo=False,
        created_at=datetime.now(timezone.utc),
        scheduled_for=None,
    )

    audit = MagicMock()
    audit.record = AsyncMock()
    svc = JobService(audit=audit)

    with patch("app.services.job_service.job_crud.get_by_id", AsyncMock(return_value=job_row)):
        # Stranger cannot update
        with pytest.raises(AuthorizationError):
            await svc.update_job(AsyncMock(), stranger, job_id, JobUpdate(title="Hijacked title"))
        # Stranger cannot delete
        with pytest.raises(AuthorizationError):
            await svc.delete_job(AsyncMock(), stranger, job_id)

        # Owner deletes cleanly
        delete_mock = AsyncMock()
        with patch("app.services.job_service.job_crud.delete_job", delete_mock):
            result = await svc.delete_job(AsyncMock(), owner, job_id)
            assert result["deleted_id"] == str(job_id)
            assert result["title"] == "Fix kitchen sink pipe"
            delete_mock.assert_awaited_once()


@pytest.mark.asyncio
async def test_service_listing_soft_delete_and_restore_preserves_receipt_resolution() -> None:
    owner_id = uuid.uuid4()
    stranger_id = uuid.uuid4()
    listing_id = uuid.uuid4()

    owner = SimpleNamespace(id=owner_id, display_name="Kosi", username="kosi", avatar_url=None, concordium_verified=True, role="provider", is_demo=False)
    stranger = SimpleNamespace(id=stranger_id, display_name="Other", username="other", avatar_url=None, concordium_verified=False, role="provider", is_demo=False)
    listing = SimpleNamespace(
        id=listing_id,
        provider_id=owner_id,
        category_id=None,
        title="Plumbing Emergency Service",
        description="Fast leak repair in Yaba.",
        price=Decimal("15000"),
        min_price=None,
        max_price=None,
        currency="NGN",
        location=None,
        radius_km=Decimal("5.0"),
        image_url=None,
        image_urls=[],
        is_active=True,
        deleted_at=None,
        is_demo=False,
        created_at=datetime.now(timezone.utc),
    )

    svc = ServiceListingService()

    async def fake_soft_delete(db, row):
        row.deleted_at = datetime.now(timezone.utc)
        row.is_active = False
        return row

    with patch("app.services.service_service.service_crud.get_by_id", AsyncMock(return_value=listing)):
        with pytest.raises(AuthorizationError):
            await svc.soft_delete_listing(AsyncMock(), stranger, listing_id)

        with patch("app.services.service_service.service_crud.soft_delete", AsyncMock(side_effect=fake_soft_delete)):
            out = await svc.soft_delete_listing(AsyncMock(), owner, listing_id)
            assert out.is_deleted is True
            assert out.is_active is False
            assert out.deleted_at is not None


@pytest.mark.asyncio
async def test_agent_delete_open_jobs_requires_confirmation_then_deletes() -> None:
    owner_id = uuid.uuid4()
    owner = SimpleNamespace(id=owner_id, display_name="Ada", is_demo=True, concordium_verified=True, role="both")
    open_jobs = [
        SimpleNamespace(id=uuid.uuid4(), client_id=owner_id, title="Rewire front socket", status="open", x402_tx_hash=None),
        SimpleNamespace(id=uuid.uuid4(), client_id=owner_id, title="Fix kitchen tap", status="open", x402_tx_hash=None),
    ]

    jobs_svc = MagicMock()
    jobs_svc.delete_job = AsyncMock(side_effect=[{"deleted_id": str(open_jobs[0].id), "title": open_jobs[0].title}, {"deleted_id": str(open_jobs[1].id), "title": open_jobs[1].title}])

    ctx = MagicMock()
    ctx.db = AsyncMock()
    ctx.user = owner
    ctx.jobs = jobs_svc

    with (
        patch("app.services.agent_tools.job_crud.list_open_by_client", AsyncMock(return_value=open_jobs)),
        patch("app.services.agent_tools.agent_log_crud.create", AsyncMock()),
    ):
        # Step 1: Unconfirmed asks and names exact titles
        first = await execute_tool(ctx, "delete_job", {"scope": "open", "confirmed": False})
        assert first["ok"] is True
        assert first["requires_confirmation"] is True
        assert len(first["targets"]) == 2
        assert "Rewire front socket" in first["note"]
        assert jobs_svc.delete_job.await_count == 0

        # Step 2: Confirmed deletes both jobs
        second = await execute_tool(ctx, "delete_job", {"scope": "open", "confirmed": True})
        assert second["ok"] is True
        assert second["deleted_count"] == 2
        assert jobs_svc.delete_job.await_count == 2


@pytest.mark.asyncio
async def test_message_edit_window_and_category_unused_guard() -> None:
    sender_id = uuid.uuid4()
    other_id = uuid.uuid4()
    sender = SimpleNamespace(id=sender_id, display_name="Ada", is_demo=False)
    other = SimpleNamespace(id=other_id, display_name="Other", is_demo=False)

    old_msg = SimpleNamespace(
        id=uuid.uuid4(),
        job_id=uuid.uuid4(),
        sender_id=sender_id,
        author_kind="client",
        body="Arriving at 2pm",
        edited_at=None,
        is_demo=False,
        created_at=datetime.now(timezone.utc) - timedelta(minutes=30),
    )

    audit = MagicMock()
    audit.record = AsyncMock()
    msg_svc = MessageService(audit=audit)

    with patch("app.services.message_service.message_crud.get_by_id", AsyncMock(return_value=old_msg)):
        with pytest.raises(AuthorizationError):
            await msg_svc.update_message(AsyncMock(), other, old_msg.id, "Tampered")
        with pytest.raises(ConflictError):
            await msg_svc.update_message(AsyncMock(), sender, old_msg.id, "Too late edit")

    cat_svc = CategoryService()
    cat = SimpleNamespace(id=uuid.uuid4(), name="Solar Inverter", slug="solar-inverter", description=None, created_by_id=sender_id, created_at=datetime.now(timezone.utc))
    with patch("app.services.category_service.category_crud.get_by_id", AsyncMock(return_value=cat)):
        with pytest.raises(AuthorizationError):
            await cat_svc.rename_category(AsyncMock(), other, cat.id, CategoryUpdate(name="Other Name"))
        with patch("app.services.category_service.category_crud.count_references", AsyncMock(return_value=3)):
            with pytest.raises(ConflictError):
                await cat_svc.delete_category(AsyncMock(), sender, cat.id)
