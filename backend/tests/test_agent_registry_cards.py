"""Tests for live CIS-8004 Agent Registry resolution, duplicate token grouping, and five-point checks."""

from __future__ import annotations

from unittest.mock import AsyncMock, MagicMock, patch
import pytest

from app.core.config import Settings
from app.services.concordium.registry_service import (
    AGENT_PROFILES,
    OFFICIAL_TESTNET_REGISTRY,
    RegistrationState,
    RegistryService,
    raw_bytes_hash,
    verify_agent_card,
)


@pytest.mark.asyncio
async def test_registry_lists_two_distinct_agents_and_labels_duplicate_1422() -> None:
    settings = Settings(
        APP_ENV="test",
        SECRET_KEY="test-only-secret-key-that-is-long-enough-32",
        CONCORDIUM_AGENT_REGISTRY_ADDRESS="12802,0",
    )
    service = RegistryService(settings, MagicMock())

    mock_owner_agents = [
        {
            "network": "testnet",
            "token_id": 1421,
            "owner_account": "3LGnFKnaQpMCsTUd3LhefNJ1Fain5d4A31i3ZTzuRhzE9tLgXW",
            "agent_uri": AGENT_PROFILES["proxidai"]["card_url"],
            "metadata_hash_hex": "abe25d51e8d746f77b4dca75ad06b7bd4822376bccb74249cb6516076b89a9ba",
            "agent_wallet": "3LGnFKnaQpMCsTUd3LhefNJ1Fain5d4A31i3ZTzuRhzE9tLgXW",
            "status": "Active",
        },
        {
            "network": "testnet",
            "token_id": 1422,
            "owner_account": "3LGnFKnaQpMCsTUd3LhefNJ1Fain5d4A31i3ZTzuRhzE9tLgXW",
            "agent_uri": AGENT_PROFILES["proxidai"]["card_url"],
            "metadata_hash_hex": "8dcb4144ff3c33833548283c0898ffcfb1e42b7ab862386db55a321dcef3f044",
            "agent_wallet": "3LGnFKnaQpMCsTUd3LhefNJ1Fain5d4A31i3ZTzuRhzE9tLgXW",
            "status": "Active",
        },
        {
            "network": "testnet",
            "token_id": 1500,
            "owner_account": "3LGnFKnaQpMCsTUd3LhefNJ1Fain5d4A31i3ZTzuRhzE9tLgXW",
            "agent_uri": AGENT_PROFILES["apex"]["card_url"],
            "metadata_hash_hex": "89ed22002183e191ac6f88ac1adebc478b290bed88bb51d30a809402b200bb70",
            "agent_wallet": "4EuBPU3CKVWkWxHxUtq9fhazzuCx9dWFkdL5TjUTwkAwZ3bj98",
            "status": "Active",
        },
    ]

    with (
        patch.object(service, "_query_owner_agents", AsyncMock(return_value=mock_owner_agents)),
        patch.object(service, "_call_mcp", AsyncMock(return_value={"token_address": "JyP9WYkLHrvgpW1rXAAG9"})),
    ):
        agents = await service.list_registered_agents()

    assert len(agents) == 2
    proxid = next(a for a in agents if a["key"] == "proxidai")
    apex = next(a for a in agents if a["key"] == "apex")

    assert proxid["token_id"] == "1421"
    assert proxid["registered"] is True
    assert "1422" in proxid["duplicate_token_ids"]
    assert proxid["duplicate_note"] is not None

    assert apex["token_id"] == "1500"
    assert apex["registered"] is True


@pytest.mark.asyncio
async def test_unregistered_apex_reports_honest_unregistered_state() -> None:
    settings = Settings(
        APP_ENV="test",
        SECRET_KEY="test-only-secret-key-that-is-long-enough-32",
        CONCORDIUM_AGENT_REGISTRY_ADDRESS="12802,0",
    )
    service = RegistryService(settings, MagicMock())

    # Only proxidAI (1421, 1422) exists on chain; Apex not minted yet
    only_proxid = [
        {
            "token_id": 1421,
            "owner_account": "3LGnFKnaQpMCsTUd3LhefNJ1Fain5d4A31i3ZTzuRhzE9tLgXW",
            "agent_uri": AGENT_PROFILES["proxidai"]["card_url"],
            "metadata_hash_hex": "abe25d51e8d746f77b4dca75ad06b7bd4822376bccb74249cb6516076b89a9ba",
            "status": "Active",
        }
    ]
    with (
        patch.object(service, "_query_owner_agents", AsyncMock(return_value=only_proxid)),
        patch.object(service, "_call_mcp", AsyncMock(return_value={"token_address": "JyP9WYkLHrvgpW1rXAAG9"})),
    ):
        agents = await service.list_registered_agents()

    apex = next(a for a in agents if a["key"] == "apex")
    assert apex["registered"] is False
    assert apex["token_id"] is None
    assert apex["status"] == "Unregistered"
    assert apex["card_hash"] is None


@pytest.mark.asyncio
async def test_five_point_verification_uses_raw_bytes_hash_and_exposes_mismatch() -> None:
    settings = Settings(
        APP_ENV="test",
        SECRET_KEY="test-only-secret-key-that-is-long-enough-32",
        CONCORDIUM_AGENT_REGISTRY_ADDRESS="12802,0",
    )
    service = RegistryService(settings, MagicMock())
    raw_bytes, apex_card = service._read_local_card("frontend/public/apex-agent-card.json")
    assert raw_bytes is not None and apex_card is not None
    expected_sha = raw_bytes_hash(raw_bytes)

    state_match = RegistrationState(
        agent_id="1500",
        registry_address=OFFICIAL_TESTNET_REGISTRY,
        status="Active",
        card_url=AGENT_PROFILES["apex"]["card_url"],
        card_hash=expected_sha,
        nft_owner="3LGnFKnaQpMCsTUd3LhefNJ1Fain5d4A31i3ZTzuRhzE9tLgXW",
        registered=True,
    )
    valid_res = verify_agent_card(
        expected_registry=OFFICIAL_TESTNET_REGISTRY,
        state=state_match,
        live_card=apex_card,
        live_card_url=state_match.card_url,
        live_card_bytes=raw_bytes,
    )
    assert valid_res.valid is True
    assert len(valid_res.checks) == 5

    # Simulate proxidAI mismatch: on-chain hash != live raw card bytes SHA-256
    state_mismatch = RegistrationState(
        agent_id="1421",
        registry_address=OFFICIAL_TESTNET_REGISTRY,
        status="Active",
        card_url=AGENT_PROFILES["proxidai"]["card_url"],
        card_hash="abe25d51e8d746f77b4dca75ad06b7bd4822376bccb74249cb6516076b89a9ba",
        nft_owner="3LGnFKnaQpMCsTUd3LhefNJ1Fain5d4A31i3ZTzuRhzE9tLgXW",
        registered=True,
    )
    p_bytes, p_card = service._read_local_card("frontend/public/agent-card.json")
    assert p_bytes is not None and p_card is not None
    mismatch_res = verify_agent_card(
        expected_registry=OFFICIAL_TESTNET_REGISTRY,
        state=state_mismatch,
        live_card=p_card,
        live_card_url=state_mismatch.card_url,
        live_card_bytes=p_bytes,
    )
    assert mismatch_res.valid is False
    assert "card_hash_matches" in mismatch_res.failed
    hash_check = next(c for c in mismatch_res.checks if c.name == "card_hash_matches")
    assert hash_check.on_chain_val == state_mismatch.card_hash
    assert hash_check.live_val == raw_bytes_hash(p_bytes)
    assert hash_check.on_chain_val != hash_check.live_val


@pytest.mark.asyncio
async def test_verify_card_endpoint_reports_proxidai_mismatch_truthfully() -> None:
    from app.api.v1.endpoints.agent import verify_card

    settings = Settings(
        APP_ENV="test",
        SECRET_KEY="test-only-secret-key-that-is-long-enough-32",
        CONCORDIUM_AGENT_REGISTRY_ADDRESS="12802,0",
    )
    service = RegistryService(settings, MagicMock())
    p_bytes, p_card = service._read_local_card("frontend/public/agent-card.json")
    assert p_bytes is not None and p_card is not None

    state_mismatch = RegistrationState(
        agent_id="1421",
        token_address="JyP9WYkLHrvgpW1rXAAG9",
        registry_address=OFFICIAL_TESTNET_REGISTRY,
        status="Active",
        card_url=AGENT_PROFILES["proxidai"]["card_url"],
        card_hash="abe25d51e8d746f77b4dca75ad06b7bd4822376bccb74249cb6516076b89a9ba",
        nft_owner="3LGnFKnaQpMCsTUd3LhefNJ1Fain5d4A31i3ZTzuRhzE9tLgXW",
        registered=True,
    )

    container = MagicMock()
    container.concordium.registry = service

    with (
        patch.object(service, "get_registration_state", AsyncMock(return_value=state_mismatch)),
        patch.object(
            service,
            "get_agent_card_with_bytes",
            AsyncMock(return_value=(p_card, p_bytes, state_mismatch.card_url, "live_url")),
        ),
    ):
        res = await verify_card(agent_key="proxidai", tamper=False, container=container)

    assert res["agent_id"] == "1421"
    assert res["valid"] is False
    assert res["hash_mismatch"] is True
    assert res["on_chain_hash"] == state_mismatch.card_hash
    assert res["live_hash"] == raw_bytes_hash(p_bytes)
    assert "card_hash_matches" in res["failed"]
