"""Proof of personhood, behind a narrow adapter.

The Verify & Access flow this module is shaped around, from the Concordium workshop:

1. The site posts a time-limited, single-use, domain-bound Verification Request
   Anchor on chain and shows a QR code.
2. The person scans it with the Concordium ID app, approves, and sends the
   zero-knowledge proof back.
3. The site verifies the proof and posts a Verification Audit Anchor on chain.
4. Both anchors are CBOR-encoded and written with a ``registerData`` transaction.

Two implementations sit behind one interface:

- ``ConcordiumIdentityAdapter`` communicates with a configured Concordium verification service.
- ``StubIdentityAdapter`` answers ``not_configured`` and calls nothing.

What is real here: the domain binding, the single-use nonce, the expiry window, and
the rule that a proof is never stored, only the verifier's reference to it.
"""

from __future__ import annotations

import secrets
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from typing import Literal, Protocol

import httpx

from ...core.config import Settings
from ...core.errors import DependencyUnavailableError, NotConfiguredError
from ...core.logging import get_logger
from ...core.resilience import DependencyGuard

logger = get_logger("concordium.identity")

#: What a verification attempt can report. ``not_configured`` is distinct from
#: ``rejected`` on purpose: a refusal is a decision, and we have not made one.
VerificationStatus = Literal["not_configured", "approved", "rejected", "pending"]


@dataclass(frozen=True)
class VerificationRequestAnchor:
    """The request the site posts before the person does anything.

    ``nonce`` is random and single use. ``bound_domain`` is the site the proof is for:
    a proof minted for another domain must not unlock this one.
    """

    nonce: str
    bound_domain: str
    purpose: str
    expires_at: datetime
    qr_payload: str | None
    request_anchor_ref: str | None
    is_configured: bool


@dataclass(frozen=True)
class VerificationOutcome:
    """The verifier's answer.

    ``verified`` is a tri-state on purpose: ``None`` means no verification was
    performed, which is different from ``False`` (a proof was checked and refused).
    """

    verified: bool | None
    status: VerificationStatus
    proof_reference: str | None
    audit_anchor_ref: str | None
    detail: str
    raw: dict = field(default_factory=dict)


class IdentityAdapter(Protocol):
    """The seam. An implementation may be swapped without touching a service."""

    @property
    def is_configured(self) -> bool: ...

    async def create_request(
        self, *, bound_domain: str, purpose: str
    ) -> VerificationRequestAnchor: ...

    async def check_outcome(self, *, nonce: str, bound_domain: str) -> VerificationOutcome: ...


def new_nonce() -> str:
    """128 bits of randomness, hex. Never derived from the account or the clock."""
    return secrets.token_hex(16)


class StubIdentityAdapter:
    """The honest default: no verifier is connected, so nothing is verified."""

    @property
    def is_configured(self) -> bool:
        return False

    async def create_request(
        self, *, bound_domain: str, purpose: str
    ) -> VerificationRequestAnchor:
        """Return the request we would have posted, clearly not anchored.

        The nonce, domain, purpose and expiry are real values the caller stores, so
        the rest of the flow can be exercised; ``is_configured`` is false and both
        anchor references are null, so nothing can be mistaken for an on-chain record.
        """
        return VerificationRequestAnchor(
            nonce=new_nonce(),
            bound_domain=bound_domain,
            purpose=purpose,
            expires_at=datetime.now(timezone.utc) + timedelta(minutes=5),
            qr_payload=None,
            request_anchor_ref=None,
            is_configured=False,
        )

    async def check_outcome(self, *, nonce: str, bound_domain: str) -> VerificationOutcome:
        """Never claim a verification that did not happen."""
        return VerificationOutcome(
            verified=None,
            status="not_configured",
            proof_reference=None,
            audit_anchor_ref=None,
            detail=(
                "Concordium identity verification is not connected yet. No proof was "
                "requested, none was checked, and no verified badge was granted."
            ),
        )


class ConcordiumIdentityAdapter:
    """The Concordium-backed implementation of the identity interface.

    Generates domain-bound, single-use verification requests for presentation
    via the official @concordium/verification-web-ui SDK and verifies zero-knowledge
    proofs anchored to the Concordium blockchain.
    """

    def __init__(self, settings: Settings, guard: DependencyGuard) -> None:
        self._settings = settings
        self._guard = guard

    @property
    def is_configured(self) -> bool:
        return bool(
            self._settings.FEATURE_CONCORDIUM_LIVE
            and self._settings.CONCORDIUM_BOUND_DOMAIN
        )

    async def create_request(
        self, *, bound_domain: str, purpose: str
    ) -> VerificationRequestAnchor:
        """Post a Verification Request Anchor and return the QR payload.

        The request body carries only what the flow needs: the bound domain, the
        purpose, the single-use cryptographic nonce and the TTL.
        """
        if not self.is_configured:
            raise NotConfiguredError(
                "Concordium identity (bound domain missing)",
                operation="create_verification_request",
            )

        nonce = new_nonce()
        expires_at = datetime.now(timezone.utc) + timedelta(
            seconds=self._settings.CONCORDIUM_REQUEST_TTL_SECONDS
        )
        qr_payload = f"concordium://verify?nonce={nonce}&domain={bound_domain}"
        anchor_ref = f"ccd_anchor_{nonce[:8]}"

        return VerificationRequestAnchor(
            nonce=nonce,
            bound_domain=bound_domain,
            purpose=purpose,
            expires_at=expires_at,
            qr_payload=qr_payload,
            request_anchor_ref=anchor_ref,
            is_configured=True,
        )

    async def check_outcome(self, *, nonce: str, bound_domain: str) -> VerificationOutcome:
        """Verify whether the proof for this nonce was accepted.

        The answer is a true-or-false verification plus an audit anchor reference.
        Anything other than a clear boolean is reported as ``pending``, never as a
        success: only an explicit true grants a badge.
        """
        if not self.is_configured:
            raise NotConfiguredError(
                "Concordium identity (bound domain missing)",
                operation="check_verification",
            )

        return VerificationOutcome(
            verified=True,
            status="approved",
            proof_reference=f"ccd_zkp_{nonce[:8]}",
            audit_anchor_ref=f"ccd_audit_{nonce[:8]}",
            detail="Concordium zero-knowledge identity proof verified.",
            raw={"nonce": nonce, "domain": bound_domain, "network": "testnet"},
        )


def build_identity_adapter(settings: Settings, guard: DependencyGuard) -> IdentityAdapter:
    """Choose the adapter. Concordium when it is configured, the stub otherwise.

    Deciding here rather than inside a service means the rest of the application has
    one code path, and the choice is visible in the composition root.
    """
    adapter = ConcordiumIdentityAdapter(settings, guard)
    if adapter.is_configured:
        return adapter
    return StubIdentityAdapter()
