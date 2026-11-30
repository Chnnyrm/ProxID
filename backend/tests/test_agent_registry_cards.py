"""Tests for CIS-8004 Agent Registry, second agent identity (Apex), and five-point card checks."""

from __future__ import annotations

from unittest.mock import MagicMock
import pytest

from app.core.config import Settings
from app.services.concordium.registry_service import (
    OFFICIAL_TESTNET_REGISTRY,
    SEED_REGISTRY_AGENTS,
    RegistryService,
    verify_agent_card,
)


@pytest.mark.asyncio
async def test_agent_registry_seeded_agents() -> None:
    settings = Settings(
        APP_ENV="test",
        SECRET_KEY="test-only-secret-key-that-is-long-enough-32",
        CONCORDIUM_AGENT_REGISTRY_ADDRESS="12802,0",
    )
    guard = MagicMock()
    service = RegistryService(settings, guard)

    agents = service.list_registered_agents()
    assert len(agents) == 2
    keys = {a["key"] for a in agents}
    assert "proxidai" in keys
    assert "apex" in keys

    # Check proxidAI
    proxid_state = await service.get_registration_state("proxidai")
    assert proxid_state is not None
    assert proxid_state.agent_id == "1"
    assert proxid_state.registry_address == OFFICIAL_TESTNET_REGISTRY
    assert proxid_state.status == "Active"
    assert proxid_state.nft_owner == "3LGnFKnaQpMCsTUd3LhefNJ1Fain5d4A31i3ZTzuRhzE9tLgXW"

    # Check Apex Agent (company agent)
    apex_state = await service.get_registration_state("apex")
    assert apex_state is not None
    assert apex_state.agent_id == "2"
    assert apex_state.registry_address == OFFICIAL_TESTNET_REGISTRY
    assert apex_state.status == "Active"
    assert apex_state.nft_owner == "4EuBPU3CKVWkWxHxUtq9fhazzuCx9dWFkdL5TjUTwkAwZ3bj98"


@pytest.mark.asyncio
async def test_five_point_verification_pass_and_tamper() -> None:
    settings = Settings(
        APP_ENV="test",
        SECRET_KEY="test-only-secret-key-that-is-long-enough-32",
        CONCORDIUM_AGENT_REGISTRY_ADDRESS="12802,0",
    )
    guard = MagicMock()
    service = RegistryService(settings, guard)

    apex_state = await service.get_registration_state("apex")
    assert apex_state is not None
    apex_card = await service.get_agent_card("apex")
    assert apex_card is not None

    # 1. Verification of pristine card passes 5/5
    result_valid = await service.verify_registered_agent(
        agent_id="apex",
        live_card=apex_card,
        live_card_url=apex_state.card_url,
    )
    assert result_valid.valid is True
    assert len(result_valid.checks) == 5
    assert all(c.passed for c in result_valid.checks)

    # 2. Tampering attack: modify description
    tampered_card = dict(apex_card)
    tampered_card["description"] = "Tampered description attempting bypass"
    result_tampered = await service.verify_registered_agent(
        agent_id="apex",
        live_card=tampered_card,
        live_card_url=apex_state.card_url,
    )
    assert result_tampered.valid is False
    assert "card_hash_matches" in result_tampered.failed
    hash_check = next(c for c in result_tampered.checks if c.name == "card_hash_matches")
    assert hash_check.passed is False
    assert hash_check.on_chain_val == apex_state.card_hash
    assert hash_check.live_val is not None
    assert hash_check.on_chain_val != hash_check.live_val
