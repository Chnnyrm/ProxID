"""Agent registration and the five-point card check.

An agent is a first-class participant: it needs an identity a client can look up, a
card describing what it does, and a way to prove the card it is showing is the card
that was registered.

The standard is documented as CIS-8004 (verified testnet registry contract ``12802,0``).
Registration queries live Concordium Testnet state via the Concordium Agent Registry MCP
server (`https://agent-registry-mcp.concordium.com/mcp`) and never invents an on-chain
token id or hash when an agent has not yet been minted.

The verifier runs the five checks the workshop specifies:

  1. the registry address is the official one (12802,0)
  2. the agent's status is Active
  3. the live card URL matches the registered URL
  4. the hash of the fetched card matches the on-chain hash
  5. the owner in the card matches the NFT owner

and it re-verifies on every load without hiding mismatches.
"""

from __future__ import annotations

import hashlib
import json
from dataclasses import dataclass, field
from pathlib import Path
from typing import Any

import httpx

from ...core.config import Settings
from ...core.errors import DependencyUnavailableError, NotConfiguredError
from ...core.logging import get_logger
from ...core.resilience import DependencyGuard

logger = get_logger("concordium.registry")

STANDARD_NAME = "CIS-8004"
OFFICIAL_TESTNET_REGISTRY = "12802,0"
REGISTRY_MCP_URL = "https://agent-registry-mcp.concordium.com/mcp"

BADGE_EXTENSION_KEY = "concordium-badge"
BADGE_EXTENSION_VERSION = "v1"

#: Canonical definitions for ProxID's two distinct agents (B2C consumer + B2B company).
#: Tokens and on-chain hashes are ALWAYS resolved live from CIS-8004; never invented.
AGENT_PROFILES: dict[str, dict[str, Any]] = {
    "proxidai": {
        "key": "proxidai",
        "name": "proxidAI",
        "role": "Consumer Representative Agent (B2C)",
        "type": "b2c",
        "organization": "ProxID Protocol",
        "card_url": "https://proxid-psi.vercel.app/agent-card.json",
        "local_card_path": "frontend/public/agent-card.json",
        "known_primary_token_id": "1421",
        "known_duplicate_token_ids": ["1422"],
        "duplicate_note": (
            "Token 1422 is a duplicate mint of proxidAI pointing to the same card URL; "
            "both tokens represent this single consumer agent."
        ),
        "description": (
            "Consumer-side autonomous coordinator. Represents the client, protects spending "
            "with explicit identity-bound consent gates, verifies provider credentials on CIS-8004, "
            "and settles over x402."
        ),
    },
    "apex": {
        "key": "apex",
        "name": "Apex Facility Services Agent",
        "role": "Provider Business Agent (B2B)",
        "type": "b2b",
        "organization": "Apex Facility Services Ltd",
        "card_url": "https://proxid-psi.vercel.app/apex-agent-card.json",
        "local_card_path": "frontend/public/apex-agent-card.json",
        "known_primary_token_id": None,
        "known_duplicate_token_ids": [],
        "duplicate_note": None,
        "description": (
            "B2B enterprise provider agent representing Apex Facility Services Ltd. Publishes "
            "real-time availability, evaluates incoming job briefs, generates cryptographic quotes, "
            "negotiates price milestones, and settles jobs over x402 on Concordium."
        ),
    },
}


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
        """The card as JSON, with the badge extension in place."""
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
        """SHA-256 of the canonical JSON."""
        return hashlib.sha256(
            json.dumps(self.to_payload(), sort_keys=True, separators=(",", ":")).encode("utf-8")
        ).hexdigest()


@dataclass(frozen=True)
class RegistrationState:
    """What the live CIS-8004 registry says about an agent right now."""

    agent_id: str | None
    registry_address: str
    status: str
    card_url: str
    card_hash: str | None
    nft_owner: str | None
    token_address: str | None = None
    registered: bool = False
    duplicate_token_ids: tuple[str, ...] = ()
    duplicate_note: str | None = None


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
    """The result of all five checks. ``valid`` is true only when every check passed."""

    valid: bool
    checks: list[CardCheck] = field(default_factory=list)

    @property
    def failed(self) -> list[str]:
        return [check.name for check in self.checks if not check.passed]


def canonical_hash_of(card: dict[str, Any]) -> str:
    """SHA-256 of canonicalised JSON when raw HTTP bytes are not available."""
    return hashlib.sha256(
        json.dumps(card, sort_keys=True, separators=(",", ":")).encode("utf-8")
    ).hexdigest()


def raw_bytes_hash(raw_bytes: bytes) -> str:
    """SHA-256 of the exact raw bytes served by the card URL (CIS-8004 specification)."""
    return hashlib.sha256(raw_bytes).hexdigest()


def verify_agent_card(
    *,
    expected_registry: str,
    state: RegistrationState,
    live_card: dict[str, Any] | None,
    live_card_url: str | None,
    live_card_bytes: bytes | None = None,
) -> CardVerification:
    """Run the five checks against a fetched card and the live registry's record.

    Every check runs, even after one fails, so the report says everything that is
    wrong without hiding mismatches.
    """
    checks: list[CardCheck] = []

    if not state.registered or not state.agent_id:
        return CardVerification(
            valid=False,
            checks=[
                CardCheck(
                    name="official_registry",
                    passed=state.registry_address == expected_registry == OFFICIAL_TESTNET_REGISTRY,
                    detail=f"Target registry is {state.registry_address}",
                    on_chain_val=state.registry_address,
                    live_val=expected_registry,
                ),
                CardCheck(
                    name="status_active",
                    passed=False,
                    detail="Agent has not been minted on CIS-8004 testnet yet (no token ID assigned)",
                    on_chain_val=state.status,
                    live_val="Unregistered",
                ),
                CardCheck(
                    name="card_url_matches",
                    passed=False,
                    detail="No on-chain agent_uri recorded yet",
                    on_chain_val=None,
                    live_val=live_card_url or state.card_url,
                ),
                CardCheck(
                    name="card_hash_matches",
                    passed=False,
                    detail="No on-chain metadata_hash recorded yet",
                    on_chain_val=None,
                    live_val=(
                        raw_bytes_hash(live_card_bytes)
                        if live_card_bytes is not None
                        else (canonical_hash_of(live_card) if live_card is not None else None)
                    ),
                ),
                CardCheck(
                    name="owner_matches",
                    passed=False,
                    detail="No on-chain NFT owner recorded yet",
                    on_chain_val=None,
                    live_val=_extract_card_owner(live_card),
                ),
            ],
        )

    # 1. The registry is the official one.
    reg_passed = state.registry_address == expected_registry == OFFICIAL_TESTNET_REGISTRY
    checks.append(
        CardCheck(
            name="official_registry",
            passed=reg_passed,
            detail=(
                f"Registry {state.registry_address} is the official verified contract (token {state.agent_id})"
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
            detail=f"On-chain CIS-8004 status for token {state.agent_id} is {state.status}",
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
                "Live card URL matches the registered on-chain agent_uri"
                if url_passed
                else "Live card URL does not match on-chain registration"
            ),
            on_chain_val=state.card_url,
            live_val=live_card_url or "null",
        )
    )

    # 4. The fetched card raw bytes (or canonical fallback) match the on-chain metadata_hash.
    if live_card_bytes is not None:
        actual_hash = raw_bytes_hash(live_card_bytes)
    elif live_card is not None:
        actual_hash = canonical_hash_of(live_card)
    else:
        actual_hash = None

    on_chain_hash = (state.card_hash or "").lower() or None
    hash_passed = bool(actual_hash and on_chain_hash and actual_hash.lower() == on_chain_hash)
    checks.append(
        CardCheck(
            name="card_hash_matches",
            passed=hash_passed,
            detail=(
                "Served card SHA-256 matches the on-chain CIS-8004 metadata_hash byte-for-byte"
                if hash_passed
                else "Hash mismatch: served card SHA-256 differs from on-chain metadata_hash"
            ),
            on_chain_val=on_chain_hash,
            live_val=actual_hash or "null",
        )
    )

    # 5. The owner named in the card matches the NFT owner.
    raw_card_owner = _extract_card_owner(live_card)
    owner_passed = bool(raw_card_owner and state.nft_owner and raw_card_owner == state.nft_owner)
    checks.append(
        CardCheck(
            name="owner_matches",
            passed=owner_passed,
            detail=(
                "Agent card owner matches the on-chain CIS-8004 NFT owner"
                if owner_passed
                else "Agent card owner does not match the on-chain NFT owner"
            ),
            on_chain_val=state.nft_owner,
            live_val=raw_card_owner or "null",
        )
    )

    return CardVerification(valid=all(check.passed for check in checks), checks=checks)


def _extract_card_owner(card: dict[str, Any] | None) -> str | None:
    if not card:
        return None
    direct_owner = card.get("owner")
    if isinstance(direct_owner, str) and direct_owner:
        return direct_owner.split(":")[-1]
    if isinstance(direct_owner, dict) and direct_owner.get("account"):
        return str(direct_owner["account"]).split(":")[-1]

    extensions = (card.get("capabilities") or {}).get("extensions") or []
    if isinstance(extensions, list) and extensions:
        params = (extensions[0] or {}).get("params") or {}
        ext_owner = (params.get("owner") or {}).get("account") or ""
        if ext_owner:
            return str(ext_owner).split(":")[-1]
    return None


def build_agent_card(
    *,
    name: str,
    description: str,
    account_address: str | None,
    owner_account: str | None,
    tool_names: list[str],
    card_url: str,
) -> AgentCard:
    """Build an agent card JSON payload."""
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
    """What a live registration returns once minted on chain."""

    agent_id: str
    agent_card_url: str
    account_address: str
    network: str
    tx_hash: str | None = None
    token_address: str | None = None
    metadata_hash_hex: str | None = None


class RegistryService:
    """Queries live Concordium CIS-8004 registry state (12802,0) via Concordium MCP."""

    def __init__(self, settings: Settings, guard: DependencyGuard) -> None:
        self._settings = settings
        self._guard = guard

    @property
    def is_configured(self) -> bool:
        return bool(self._settings.CONCORDIUM_AGENT_REGISTRY_ADDRESS)

    @property
    def expected_registry(self) -> str:
        return self._settings.CONCORDIUM_AGENT_REGISTRY_ADDRESS or OFFICIAL_TESTNET_REGISTRY

    async def _call_mcp(
        self, tool_name: str, arguments: dict[str, Any]
    ) -> dict[str, Any] | None:
        """Invoke a read-only tool on Concordium Agent Registry MCP."""
        rpc_body = {
            "jsonrpc": "2.0",
            "id": 1,
            "method": "tools/call",
            "params": {"name": tool_name, "arguments": arguments},
        }
        try:
            async with httpx.AsyncClient(
                timeout=getattr(self._settings, "CONCORDIUM_REQUEST_TIMEOUT_SECONDS", 15)
            ) as client:
                resp = await client.post(
                    REGISTRY_MCP_URL,
                    headers={"Content-Type": "application/json", "Accept": "application/json"},
                    json=rpc_body,
                )
                if resp.status_code != 200:
                    return None
                rpc_payload = resp.json()
                text_content = (
                    (rpc_payload.get("result") or {}).get("content") or [{}]
                )[0].get("text")
                if not text_content or (rpc_payload.get("result") or {}).get("isError"):
                    return None
                return json.loads(text_content)
        except Exception as err:
            logger.warning(
                f"registry MCP call {tool_name} failed: {err}",
                extra={"operation": f"mcp_{tool_name}"},
            )
            return None

    async def _fetch_live_card(
        self, card_url: str
    ) -> tuple[int | None, bytes | None, str | None, dict[str, Any] | None]:
        """Fetch raw card bytes from public URL and compute exact SHA-256."""
        try:
            async with httpx.AsyncClient(
                timeout=getattr(self._settings, "CONCORDIUM_REQUEST_TIMEOUT_SECONDS", 15),
                follow_redirects=True,
            ) as client:
                resp = await client.get(card_url)
                if resp.status_code != 200:
                    return resp.status_code, None, None, None
                raw_bytes = resp.content
                parsed = json.loads(raw_bytes.decode("utf-8"))
                return resp.status_code, raw_bytes, raw_bytes_hash(raw_bytes), parsed
        except Exception as err:
            logger.warning(
                f"failed fetching live agent card {card_url}: {err}",
                extra={"operation": "fetch_agent_card"},
            )
            return None, None, None, None

    def _read_local_card(self, rel_path: str) -> tuple[bytes | None, dict[str, Any] | None]:
        p = Path(rel_path)
        if not p.is_absolute():
            base_dir = Path(__file__).resolve().parents[4]
            p = base_dir / rel_path
        if not p.exists():
            return None, None
        try:
            raw_bytes = p.read_bytes()
            return raw_bytes, json.loads(raw_bytes.decode("utf-8"))
        except Exception:
            return None, None

    async def _query_owner_agents(self) -> list[dict[str, Any]]:
        sponsor = self._settings.X402_SPONSOR_ADDRESS or "3LGnFKnaQpMCsTUd3LhefNJ1Fain5d4A31i3ZTzuRhzE9tLgXW"
        owner_result = await self._call_mcp(
            "agents_by_owner",
            {"network": "testnet", "owner_account": sponsor, "limit": 100},
        )
        agents = (owner_result or {}).get("agents")
        if isinstance(agents, list):
            return agents

        # Fallback to direct on-chain agent_of(1421) if indexer is momentarily unavailable
        direct = await self._call_mcp("agent_of", {"network": "testnet", "token_id": 1421})
        if direct:
            return [direct]
        return []

    async def list_registered_agents(self) -> list[dict[str, Any]]:
        """List ProxID's two distinct agents backed by live Concordium CIS-8004 lookups."""
        owner_agents = await self._query_owner_agents()
        output: list[dict[str, Any]] = []

        for key in ("proxidai", "apex"):
            profile = AGENT_PROFILES[key]
            target_uri = profile["card_url"]
            matches = [a for a in owner_agents if a.get("agent_uri") == target_uri]

            # For proxidAI, pick canonical token 1421 and flag 1422 as duplicate;
            # for Apex, pick newest minted token if present on chain.
            chosen: dict[str, Any] | None = None
            duplicates: list[str] = list(profile.get("known_duplicate_token_ids") or [])
            if matches:
                if key == "proxidai":
                    primary_1421 = next(
                        (m for m in matches if str(m.get("token_id")) == "1421"), None
                    )
                    chosen = primary_1421 or sorted(matches, key=lambda m: int(m["token_id"]))[0]
                    duplicates = [
                        str(m["token_id"])
                        for m in matches
                        if str(m.get("token_id")) != str(chosen.get("token_id"))
                    ]
                else:
                    matches_sorted = sorted(matches, key=lambda m: int(m["token_id"]), reverse=True)
                    chosen = matches_sorted[0]
                    duplicates = [str(m["token_id"]) for m in matches_sorted[1:]]

            token_id_str = str(chosen["token_id"]) if chosen and chosen.get("token_id") is not None else None
            token_addr: str | None = chosen.get("token_address") if chosen else None
            if token_id_str and not token_addr:
                tok_res = await self._call_mcp(
                    "token_address",
                    {"contract_index": 12802, "contract_subindex": 0, "token_id": int(token_id_str)},
                )
                if tok_res:
                    token_addr = tok_res.get("token_address")

            output.append(
                {
                    "agent_id": token_id_str,
                    "token_id": token_id_str,
                    "token_address": token_addr,
                    "registered": bool(chosen),
                    "key": profile["key"],
                    "name": profile["name"],
                    "role": profile["role"],
                    "type": profile["type"],
                    "organization": profile["organization"],
                    "registry_address": self.expected_registry,
                    "status": chosen.get("status", "Active") if chosen else "Unregistered",
                    "card_url": chosen.get("agent_uri") if chosen else target_uri,
                    "card_hash": chosen.get("metadata_hash_hex") if chosen else None,
                    "nft_owner": chosen.get("owner_account") if chosen else None,
                    "account_address": (chosen.get("agent_wallet") or chosen.get("owner_account")) if chosen else None,
                    "registered_at": chosen.get("registered_at") if chosen else None,
                    "duplicate_token_ids": duplicates,
                    "duplicate_note": profile["duplicate_note"] if duplicates else None,
                    "description": profile["description"],
                }
            )

        return output

    async def register_agent_via_facilitator(
        self, *, agent_uri: str
    ) -> dict[str, Any]:
        """Submit CIS-8004 build_register via x402 facilitator POST /register-agent."""
        facilitator_url = (self._settings.X402_FACILITATOR_URL or "").strip().rstrip("/")
        if not facilitator_url:
            raise NotConfiguredError(
                "X402_FACILITATOR_URL is not configured for on-chain agent registration",
                operation="register_agent",
            )
        try:
            async with httpx.AsyncClient(timeout=120.0) as client:
                resp = await client.post(
                    f"{facilitator_url}/register-agent",
                    headers={"Content-Type": "application/json"},
                    json={"agentUri": agent_uri},
                )
                payload = resp.json() if resp.content else {}
                if resp.status_code == 503:
                    raise NotConfiguredError(
                        str(payload.get("error") or "Sponsor credentials absent on facilitator"),
                        operation="register_agent",
                    )
                if resp.status_code != 200:
                    raise DependencyUnavailableError(
                        "x402_facilitator",
                        str(payload.get("error") or f"HTTP {resp.status_code}"),
                        operation="register_agent",
                    )
                return payload
        except (NotConfiguredError, DependencyUnavailableError):
            raise
        except Exception as err:
            raise DependencyUnavailableError(
                "x402_facilitator",
                f"Failed to register agent via facilitator: {err}",
                operation="register_agent",
            ) from err

    async def register_agent(
        self, *, account_address: str, card: AgentCard
    ) -> AgentRegistration:
        """Publish an agent card on CIS-8004 via the facilitator's /register-agent route."""
        result = await self.register_agent_via_facilitator(agent_uri=card.card_url)
        return AgentRegistration(
            agent_id=str(result.get("tokenId") or ""),
            agent_card_url=str(result.get("agentUri") or card.card_url),
            account_address=str(result.get("owner") or account_address),
            network="testnet",
            tx_hash=result.get("txHash"),
            token_address=result.get("tokenAddress"),
            metadata_hash_hex=result.get("metadataHashHex"),
        )

    async def get_registration_state(self, agent_id: str) -> RegistrationState | None:
        """Read the live CIS-8004 registry record for ``proxidai``, ``apex``, or numeric token id."""
        lookup = str(agent_id or "").strip().lower()
        if lookup in ("proxidai", "1421"):
            target_key = "proxidai"
        elif lookup in ("apex", "apex-facility"):
            target_key = "apex"
        elif lookup.isdigit():
            direct = await self._call_mcp(
                "agent_of", {"network": "testnet", "token_id": int(lookup)}
            )
            if not direct:
                return None
            return RegistrationState(
                agent_id=str(direct["token_id"]),
                registry_address=self.expected_registry,
                status=str(direct.get("status") or "Active"),
                card_url=str(direct.get("agent_uri") or ""),
                card_hash=direct.get("metadata_hash_hex"),
                nft_owner=direct.get("owner_account"),
                token_address=direct.get("token_address"),
                registered=True,
            )
        else:
            return None

        agents = await self.list_registered_agents()
        match = next((a for a in agents if a["key"] == target_key), None)
        if not match:
            return None

        return RegistrationState(
            agent_id=match["agent_id"],
            registry_address=match["registry_address"],
            status=match["status"],
            card_url=match["card_url"],
            card_hash=match["card_hash"],
            nft_owner=match["nft_owner"],
            token_address=match.get("token_address"),
            registered=bool(match.get("registered")),
            duplicate_token_ids=tuple(match.get("duplicate_token_ids") or ()),
            duplicate_note=match.get("duplicate_note"),
        )

    async def get_agent_card_with_bytes(
        self, agent_id: str
    ) -> tuple[dict[str, Any] | None, bytes | None, str | None, str]:
        """Fetch live card from URL (returning JSON, raw bytes, url, source)."""
        lookup = str(agent_id or "").strip().lower()
        profile_key = "apex" if lookup in ("apex", "apex-facility") else "proxidai" if lookup in ("proxidai", "1421") else None

        card_url: str | None = AGENT_PROFILES[profile_key]["card_url"] if profile_key else None
        if not card_url and lookup.isdigit():
            direct = await self._call_mcp("agent_of", {"network": "testnet", "token_id": int(lookup)})
            card_url = (direct or {}).get("agent_uri")

        if card_url:
            status_code, raw_bytes, _sha, parsed = await self._fetch_live_card(card_url)
            if status_code == 200 and parsed is not None and raw_bytes is not None:
                return parsed, raw_bytes, card_url, "live_url"

        if profile_key:
            rel_path = AGENT_PROFILES[profile_key]["local_card_path"]
            raw_bytes, parsed = self._read_local_card(rel_path)
            if parsed is not None:
                return parsed, raw_bytes, card_url, "local_fallback"

        return None, None, card_url, "unavailable"

    async def get_agent_card(self, agent_id: str) -> dict[str, Any] | None:
        """Read an agent's card JSON from its public URL (falling back to local disk when offline)."""
        parsed, _raw, _url, _source = await self.get_agent_card_with_bytes(agent_id)
        return parsed

    async def verify_registered_agent(
        self,
        *,
        agent_id: str,
        live_card: dict[str, Any] | None,
        live_card_url: str | None,
        live_card_bytes: bytes | None = None,
    ) -> CardVerification:
        """Fetch the live registry record and run all five checks."""
        state = await self.get_registration_state(agent_id)
        if state is None:
            return CardVerification(
                valid=False,
                checks=[
                    CardCheck(
                        name="registry_reachable",
                        passed=False,
                        detail="The agent registry could not resolve this agent.",
                    )
                ],
            )
        return verify_agent_card(
            expected_registry=self.expected_registry,
            state=state,
            live_card=live_card,
            live_card_url=live_card_url,
            live_card_bytes=live_card_bytes,
        )
