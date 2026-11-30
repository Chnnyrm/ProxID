"""Unit tests for agent memory schemas, location awareness, and push schemas."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from unittest.mock import MagicMock

import pytest

from app.schemas.agent import (
    AgentAction,
    AgentConversationOut,
    AgentRunOut,
    AgentStepOut,
    AgentTurnOut,
)
from app.schemas.notification import (
    NotificationOut,
    PushPublicKeyOut,
    PushStatusOut,
    PushSubscriptionIn,
    TestNotificationIn as NotificationTestIn,
)
from app.services.agent_tools import (
    ToolContext,
    resolve_coordinates,
)


def _make_ctx(user: MagicMock) -> ToolContext:
    return ToolContext(
        db=MagicMock(),
        user=user,
        jobs=MagicMock(),
        listings=MagicMock(),
        messages=MagicMock(),
        payments=MagicMock(),
        users=MagicMock(),
    )


def test_resolve_coordinates_priority_user_stored_coords() -> None:
    """User stored coordinates take priority over everything else without asking."""
    mock_user = MagicMock()
    mock_user.latitude = 6.5095
    mock_user.longitude = 3.3711
    mock_user.neighbourhood = "Ikeja"

    ctx = _make_ctx(mock_user)
    lat, lng = resolve_coordinates(ctx, {})
    assert lat == 6.5095
    assert lng == 3.3711


def test_resolve_coordinates_priority_request_args() -> None:
    """If user has no coords, request args take next priority."""
    mock_user = MagicMock()
    mock_user.latitude = None
    mock_user.longitude = None
    mock_user.neighbourhood = "Ikeja"

    ctx = _make_ctx(mock_user)
    lat, lng = resolve_coordinates(ctx, {"latitude": 6.4531, "longitude": 3.4244})
    assert lat == 6.4531
    assert lng == 3.4244


def test_resolve_coordinates_priority_saved_neighbourhood() -> None:
    """If neither user coords nor args provide coords, saved neighbourhood is looked up."""
    mock_user = MagicMock()
    mock_user.latitude = None
    mock_user.longitude = None
    mock_user.neighbourhood = "yaba"

    ctx = _make_ctx(mock_user)
    lat, lng = resolve_coordinates(ctx, {})
    assert lat == 6.5121
    assert lng == 3.3739


def test_agent_conversation_schemas() -> None:
    """AgentConversationOut and AgentTurnOut correctly validate and serialize history."""
    conv_id = uuid.uuid4()
    turn_id = uuid.uuid4()
    now = datetime.now(timezone.utc)

    action = AgentAction(
        id="act-1",
        label="Hire Kosi Adeyemi // NGN 15,000",
        kind="hire",
        target="/services/123",
        payload={"provider_id": "p1"},
    )

    turn = AgentTurnOut(
        id=turn_id,
        conversation_id=conv_id,
        role="assistant",
        content="I found 2 providers near you.",
        steps=[
            AgentStepOut(
                tool="search_providers",
                summary="found 2 providers",
                succeeded=True,
            )
        ],
        actions=[action],
        degraded=False,
        created_at=now,
    )

    conv = AgentConversationOut(
        id=conv_id,
        title="Active conversation",
        turns=[turn],
        created_at=now,
    )

    assert conv.id == conv_id
    assert len(conv.turns) == 1
    assert conv.turns[0].actions[0].label == "Hire Kosi Adeyemi // NGN 15,000"
    assert conv.turns[0].actions[0].kind == "hire"


def test_push_schemas() -> None:
    """Push schemas validate subscription, status, and notification data."""
    sub_in = PushSubscriptionIn(
        endpoint="https://fcm.googleapis.com/fcm/send/test-token",
        keys={"p256dh": "key1", "auth": "key2"},
        user_agent="Chrome 131",
    )
    assert sub_in.endpoint.startswith("https://")
    assert sub_in.keys["p256dh"] == "key1"

    status_out = PushStatusOut(subscribed=True, count=2)
    assert status_out.subscribed is True
    assert status_out.count == 2

    notif_in = NotificationTestIn(
        title="Agent Match Found",
        message="A plumber is ready to start.",
        link="/jobs/456",
        actions=[{"action": "view", "title": "View Job"}],
    )
    assert notif_in.title == "Agent Match Found"
    assert len(notif_in.actions) == 1


def test_parse_and_sanitize_buttons_marker() -> None:
    """The plural form (Buttons: A | B | C) produces three actions and leaves no marker in prose."""
    from app.services.agent_service import parse_and_sanitize_reply

    raw_reply = (
        "Here are some common services I can quickly find for you:\n"
        "(Buttons: Plumber | Electrician | Cleaner)"
    )
    cleaned_reply, actions = parse_and_sanitize_reply(raw_reply)
    assert "(Buttons:" not in cleaned_reply
    assert "Buttons:" not in cleaned_reply
    assert len(actions) == 3
    assert [a["label"] for a in actions] == ["Plumber", "Electrician", "Cleaner"]
    for a in actions:
        assert a["kind"] == "prompt"


@pytest.mark.asyncio
async def test_dispatch_notification_clean_title_and_actions() -> None:
    """Notifications dispatched for Web Push retain clean titles and messages."""
    from unittest.mock import AsyncMock, patch
    from app.services.notification_service import dispatch_notification

    mock_db = MagicMock()
    mock_settings = MagicMock()
    test_user_id = uuid.uuid4()

    with patch("app.crud.notification.send_web_push", new_callable=AsyncMock) as mock_push, \
         patch("app.crud.notification.create", new_callable=AsyncMock) as mock_create:
        mock_push.return_value = True
        mock_create.return_value = MagicMock()

        await dispatch_notification(
            mock_db,
            mock_settings,
            user_id=test_user_id,
            title="proxidAI",
            message="Here are 3 plumbers near you.",
            link="/agent",
            actions=[{"action": "reply", "title": "Reply", "type": "text"}],
        )

        mock_push.assert_called_once_with(
            mock_db,
            mock_settings,
            test_user_id,
            title="proxidAI",
            message="Here are 3 plumbers near you.",
            link="/agent",
            type="agent",
            actions=[{"action": "reply", "title": "Reply", "type": "text"}],
            image=None,
        )


@pytest.mark.asyncio
async def test_tool_search_jobs() -> None:
    """search_jobs tool finds open jobs and returns structured cards."""
    from unittest.mock import AsyncMock
    from app.services.agent_tools import _tool_search_jobs

    user = MagicMock()
    user.id = uuid.uuid4()
    user.latitude = 6.5095
    user.longitude = 3.3711
    user.neighbourhood = "Yaba"
    user.is_demo = False

    mock_job = MagicMock()
    mock_job.id = uuid.uuid4()
    mock_job.title = "Need plumber to fix pipe"
    mock_job.price = 25000.0
    mock_job.currency = "NGN"
    mock_job.status = "open"
    mock_job.distance_km = 1.2
    mock_job.description = "Pipe is leaking under kitchen sink"

    ctx = _make_ctx(user)
    ctx.jobs.search = AsyncMock(return_value=[mock_job])

    res = await _tool_search_jobs(ctx, {"query": "plumber", "radius_km": 15})
    assert res["ok"] is True
    assert res["count"] == 1
    assert res["results"][0]["title"] == "Need plumber to fix pipe"
    assert res["results"][0]["price"] == 25000.0


@pytest.mark.asyncio
async def test_tool_search_providers_zero_results_note() -> None:
    """When search_providers returns zero results, the note explicitly suggests posting a job."""
    from unittest.mock import AsyncMock
    from app.services.agent_tools import _tool_search_providers

    user = MagicMock()
    user.id = uuid.uuid4()
    user.latitude = 6.5095
    user.longitude = 3.3711
    user.neighbourhood = "Yaba"
    user.is_demo = False

    ctx = _make_ctx(user)
    ctx.listings.list_nearby = AsyncMock(return_value=[])
    ctx.listings.search = AsyncMock(return_value=[])

    res = await _tool_search_providers(ctx, {"query": "welder", "radius_km": 10})
    assert res["ok"] is True
    assert res["count"] == 0
    assert "posting an open job request" in res["note"]



