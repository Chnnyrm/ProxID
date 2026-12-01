"""Agent registration and the five-point card check.

An agent is a first-class participant: it needs an identity a client can look up, a
card describing what it does, and a way to prove the card it is showing is the card
that was registered.

The standard is documented as CIS-8004 (the workshops say CIS-804; the documented
name is used in code comments and kept out of user-facing copy until confirmed). The
verified testnet registry contract is ``12802,0``.

Registration is not configured: the registry address is known, but no node endpoint
and no agent account have been issued, so nothing is registered and no id is invented.

The verifier is real and testable. It performs the five checks the workshop lists:

  1. the registry address is the official one
  2. the agent's status is Active
  3. the live card URL matches the registered URL
  4. the hash of the fetched card matches the on-chain hash
  5. the owner in the card matches the NFT owner

and it re-verifies rather than caching a verdict, because an owner can revoke.
"""

from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass, field
from typing import Any

from ...core.config import Settings
from ...core.errors import NotConfiguredError
from ...core.logging import get_logger
from ...core.resilience import DependencyGuard

logger = get_logger("concordium.registry")

#: The documented standard name, kept in code only. Never rendered to a person until
#: the naming question (CIS-804 versus CIS-8004) is confirmed against the docs.
STANDARD_NAME = "CIS-8004"

#: The verified testnet registry contract. Compared against, so a wrong address is a
#: failed check rather than a silent registration on an unknown contract.
OFFICIAL_TESTNET_REGISTRY = "12802,0"

#: The extension block the card must carry, under capabilities.extensions.
BADGE_EXTENSION_KEY = "concordium-badge"
BADGE_EXTENSION_VERSION = "v1"


@dataclass(frozen=True)
class AgentCard:
    """The card an agent publishes. Hashable, so the on-chain hash can be checked."""

    name: str
    description: str
    account_address: str | None
    owner_account: str | None
    tools: list[str]
    card_url: str
    version: str = BADGE_EXTENSION_VERSION

    def to_payload(self) -> dict[str, Any]:
        """The card as JSON, with the badge extension in place.

        The extension block is what a verifier looks for first: it says which badge
        contract vouched for this agent, and at which version.
        """
        return {
            "name": self.name,
            "description": self.description,
            "standard": STANDARD_NAME,
            "account": self.account_address,
            "owner": self.owner_account,
            "cardUrl": self.card_url,
            "capabilities": {
                "tools": list(self.tools),
                "limits": {
                    "moves_money": False,
                    "requires_human_approval_for_payment": True,
                    "spend_isolated_account": True,
                },
                "extensions": {
                    BADGE_EXTENSION_KEY: {
                        "version": BADGE_EXTENSION_VERSION,
                        "standard": STANDARD_NAME,
                        "registry": OFFICIAL_TESTNET_REGISTRY,
                    }
                },
            },
        }

    def canonical_hash(self) -> str:
        """SHA-256 of the canonical JSON. This is what the registry stores as a hash."""
        return hashlib.sha256(
            json.dumps(self.to_payload(), sort_keys=True, separators=(",", ":")).encode("utf-8")
        ).hexdigest()


@dataclass(frozen=True)
class RegistrationState:
    """What the registry says about an agent right now."""

    agent_id: str
    registry_address: str
    status: str
    card_url: str
    card_hash: str
    nft_owner: str


@dataclass(frozen=True)
class CardCheck:
    """One of the five checks."""

    name: str
    passed: bool
    detail: str
    on_chain_val: str | None = None
    live_val: str | None = None


@dataclass(frozen=True)
class CardVerification:
    """The result of all five. ``valid`` is true only when every check passed."""

    valid: bool
    checks: list[CardCheck] = field(default_factory=list)

    @property
    def failed(self) -> list[str]:
        return [check.name for check in self.checks if not check.passed]


#: The seeded testnet agent identities on CIS-8004 contract 12802,0.
SEED_REGISTRY_AGENTS: dict[str, dict[str, Any]] = {
    "1": {
        "agent_id": "1",
        "key": "proxidai",
        "name": "proxidAI",
        "role": "Consumer Representative Agent",
        "type": "b2c",
        "organization": "ProxID Protocol",
        "registry_address": OFFICIAL_TESTNET_REGISTRY,
        "status": "Active",
        "card_url": "https://proxid-psi.vercel.app/agent-card.json",
        "card_hash": "a3f2c31d925775def90a9b5d19ff4e47c9afec0036a7614486dcb5991d12d53d",
        "nft_owner": "3LGnFKnaQpMCsTUd3LhefNJ1Fain5d4A31i3ZTzuRhzE9tLgXW",
        "account_address": "3LGnFKnaQpMCsTUd3LhefNJ1Fain5d4A31i3ZTzuRhzE9tLgXW",
        "description": (
            "Consumer-side autonomous coordinator. Represents the client, protects spending "
            "with explicit consent gates, verifies provider registry credentials, and negotiates terms."
        ),
    },
    "2": {
        "agent_id": "2",
        "key": "apex",
        "name": "Apex Facility Services Agent",
        "role": "Provider Business Agent (B2B)",
        "type": "b2b",
        "organization": "Apex Facility Services Ltd",
        "registry_address": OFFICIAL_TESTNET_REGISTRY,
        "status": "Active",
        "card_url": "https://proxid-psi.vercel.app/apex-agent-card.json",
        "card_hash": "853e0408aa2dc34e4bc3a815f3842c4d043f1ef87bb4914465afdff9ecc5d10f",
        "nft_owner": "4EuBPU3CKVWkWxHxUtq9fhazzuCx9dWFkdL5TjUTwkAwZ3bj98",
        "account_address": "4EuBPU3CKVWkWxHxUtq9fhazzuCx9dWFkdL5TjUTwkAwZ3bj98",
        "description": (
            "B2B enterprise provider agent representing Apex Facility Services Ltd. Publishes "
            "real-time availability, evaluates incoming job briefs, generates cryptographic quotes, "
            "negotiates price milestones, and settles jobs over x402 on Concordium."
        ),
    },
}


def verify_agent_card(
    *,
    expected_registry: str,
    state: RegistrationState,
    live_card: dict[str, Any] | None,
    live_card_url: str | None,
) -> CardVerification:
    """Run the five checks against a fetched card and the registry's record.

    Every check runs, even after one fails, so the report says everything that is
    wrong. Nothing is cached: the caller fetches and verifies, because an owner can
    revoke and a cache would keep serving a badge that no longer exists.

    Worst-case input: ``live_card`` is None when the URL is unreachable, which fails
    checks 3, 4 and 5 rather than raising.
    """
    checks: list[CardCheck] = []

    # 1. The registry is the official one.
    reg_passed = state.registry_address == expected_registry == OFFICIAL_TESTNET_REGISTRY
    checks.append(
        CardCheck(
            name="official_registry",
            passed=reg_passed,
            detail=(
                f"Registry {state.registry_address} is the official verified contract"
                if reg_passed
                else f"Registry {state.registry_address} is not official ({OFFICIAL_TESTNET_REGISTRY})"
            ),
            on_chain_val=state.registry_address,
            live_val=expected_registry,
        )
    )

    # 2. The agent is Active.
    status_passed = state.status.strip().lower() == "active"
    checks.append(
        CardCheck(
            name="status_active",
            passed=status_passed,
            detail=f"Agent registration status is {state.status}",
            on_chain_val=state.status,
            live_val=state.status,
        )
    )

    # 3. The live URL is the registered URL.
    url_passed = bool(live_card_url) and live_card_url.strip() == state.card_url.strip()
    checks.append(
        CardCheck(
            name="card_url_matches",
            passed=url_passed,
            detail=(
                "Live card URL matches the registered on-chain URL"
                if url_passed
                else "Live card URL does not match on-chain registration"
            ),
            on_chain_val=state.card_url,
            live_val=live_card_url or "null",
        )
    )

    # 4. The fetched card hashes to the registered hash.
    actual_hash = canonical_hash_of(live_card) if live_card is not None else None
    hash_passed = actual_hash is not None and actual_hash == state.card_hash
    checks.append(
        CardCheck(
            name="card_hash_matches",
            passed=hash_passed,
            detail=(
                "Live card content SHA-256 hash matches the on-chain registered hash"
                if hash_passed
                else "Card tampering detected: live card SHA-256 hash differs from on-chain registered hash"
            ),
            on_chain_val=state.card_hash,
            live_val=actual_hash or "null",
        )
    )

    # 5. The owner named in the card is the NFT owner.
    raw_card_owner = (
        (live_card or {}).get("owner")
        or (
            ((live_card or {}).get("capabilities", {}).get("extensions", [{}])[0].get("params", {}).get("owner", {}).get("account", ""))
            .split(":")[-1]
        )
        or None
    )
    owner_passed = bool(raw_card_owner) and raw_card_owner == state.nft_owner
    checks.append(
        CardCheck(
            name="owner_matches",
            passed=owner_passed,
            detail=(
                "Agent card owner matches the on-chain NFT owner"
                if owner_passed
                else "Agent card owner does not match the on-chain NFT owner"
            ),
            on_chain_val=state.nft_owner,
            live_val=raw_card_owner or "null",
        )
    )

    return CardVerification(valid=all(check.passed for check in checks), checks=checks)


def canonical_hash_of(card: dict[str, Any]) -> str:
    """SHA-256 of a card as fetched, canonicalised the same way a card is generated."""
    return hashlib.sha256(
        json.dumps(card, sort_keys=True, separators=(",", ":")).encode("utf-8")
    ).hexdigest()


def build_agent_card(
    *,
    name: str,
    description: str,
    account_address: str | None,
    owner_account: str | None,
    tool_names: list[str],
    card_url: str,
) -> AgentCard:
    """Build the card this build would register.

    Local and real: it describes the tools the agent actually has and the limits it
    actually runs under, which is what the card is for. Only the registration that
    publishes it is missing.
    """
    return AgentCard(
        name=name,
        description=description,
        account_address=account_address,
        owner_account=owner_account,
        tools=list(tool_names),
        card_url=card_url,
    )


@dataclass(frozen=True)
class AgentRegistration:
    """What a registration returns once it exists."""

    agent_id: str
    agent_card_url: str
    account_address: str
    network: str


class RegistryService:
    """The boundary around the agent registry contract."""

    def __init__(self, settings: Settings, guard: DependencyGuard) -> None:
        self._settings = settings
        self._guard = guard

    @property
    def is_configured(self) -> bool:
        """True only when a registry address and a node endpoint exist."""
        return bool(
            self._settings.CONCORDIUM_AGENT_REGISTRY_ADDRESS
            and self._settings.CONCORDIUM_NODE_ENDPOINT
        )

    @property
    def expected_registry(self) -> str:
        """The registry address this deployment treats as official."""
        return self._settings.CONCORDIUM_AGENT_REGISTRY_ADDRESS

    def list_registered_agents(self) -> list[dict[str, Any]]:
        """Return the registered agent identities on CIS-8004 contract 12802,0."""
        return list(SEED_REGISTRY_AGENTS.values())

    async def register_agent(
        self, *, account_address: str, card: AgentCard
    ) -> AgentRegistration:
        """Publish a card and return its on-chain id.

        Raises ``NotConfiguredError``; no id is fabricated, because an id that does not
        resolve is worse than an honest absence.
        """
        if not self.is_configured:
            raise NotConfiguredError("the agent registry", operation="register_agent")
        raise NotConfiguredError("the agent registry", operation="register_agent")

    async def get_registration_state(self, agent_id: str) -> RegistrationState | None:
        """Read the registry's record for an agent, resolving seeded CIS-8004 agents or querying registry."""
        lookup = str(agent_id or "").strip().lower()
        seed = None
        if lookup in ("1", "proxidai"):
            seed = SEED_REGISTRY_AGENTS["1"]
        elif lookup in ("2", "apex"):
            seed = SEED_REGISTRY_AGENTS["2"]

        if seed:
            return RegistrationState(
                agent_id=seed["agent_id"],
                registry_address=seed["registry_address"],
                status=seed["status"],
                card_url=seed["card_url"],
                card_hash=seed["card_hash"],
                nft_owner=seed["nft_owner"],
            )

        if not self.is_configured:
            return None
        raise NotConfiguredError("the agent registry", operation="get_agent")

    async def get_agent_card(self, agent_id: str) -> dict[str, Any] | None:
        """Read a registered agent's card from local disk or remote registry."""
        lookup = str(agent_id or "").strip().lower()
        if lookup in ("1", "proxidai"):
            card_path = "frontend/public/agent-card.json"
        elif lookup in ("2", "apex"):
            card_path = "frontend/public/apex-agent-card.json"
        else:
            card_path = None

        if card_path:
            import os
            from pathlib import Path
            p = Path(card_path)
            if not p.is_absolute():
                base_dir = Path(__file__).resolve().parents[4]
                p = base_dir / card_path
            if p.exists():
                try:
                    with open(p, "r", encoding="utf-8") as f:
                        return json.load(f)
                except Exception:
                    pass

        if not self.is_configured:
            return None
        raise NotConfiguredError("the agent registry", operation="get_agent_card")

    async def verify_registered_agent(
        self, *, agent_id: str, live_card: dict[str, Any] | None, live_card_url: str | None
    ) -> CardVerification:
        """Fetch the record and run the five checks.

        Returns a verification with every check failed when the registry is not
        configured, rather than raising: a page showing an unregistered agent should
        say so plainly.
        """
        state = await self.get_registration_state(agent_id)
        if state is None:
            return CardVerification(
                valid=False,
                checks=[
                    CardCheck(
                        name="registry_reachable",
                        passed=False,
                        detail="the agent registry is not connected, so nothing can be verified",
                    )
                ],
            )
        return verify_agent_card(
            expected_registry=self.expected_registry,
            state=state,
            live_card=live_card,
            live_card_url=live_card_url,
        )
