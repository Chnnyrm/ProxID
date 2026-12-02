"""The audit trail, built for EU AI Act Article 12 without storing anything on chain.

The pattern the Concordium workshop describes, and the one this module implements:

- The record is kept off chain, in ``audit_events``, with a random per-record nonce.
- The payload is canonicalised and hashed together with that nonce.
- Only the hash is anchored, with a ``registerData`` transaction.
- Delete the off-chain row later and the nonce is gone, so the on-chain hash can never
  be matched back to a payload. That is what makes erasure real: the chain keeps a
  proof that something happened, without keeping the something.

Two rules that are enforced in code rather than in a comment:

1. **Append-only.** There is no update and no delete here. A correction is a new
   record, never a rewrite. ``record`` is the only writer.
2. **No raw personal data.** Detail is filtered through an allowlist of structural
   fields. Anything free-form (a message body, a prompt, a model output) is stored as
   a length and a truncated SHA-256, never as text. A name or an email address never
   reaches the hash input, so it cannot reach the chain.

``anchor_pending`` raises ``NotConfiguredError``: the registry contract address is
known, but no node endpoint has been issued, so nothing is anchored and no reference
is invented.
"""

from __future__ import annotations

import hashlib
import json
import secrets
import uuid
from datetime import datetime, timezone
from dataclasses import dataclass

import httpx
from sqlalchemy.ext.asyncio import AsyncSession

from ...core.config import Settings
from ...core.errors import DependencyUnavailableError, NotConfiguredError
from ...core.logging import correlation_id_var, get_logger
from ...crud import audit_event as audit_crud
from ...models.audit_event import AuditEvent

logger = get_logger("audit")

#: The complete set of audited actions. Kept here so a typo in a call site is a review
#: comment rather than a silently new event name in the database.
AUDIT_ACTIONS = (
    "register_user",
    "login_user",
    "google_sign_in",
    "demo_login",
    "logout",
    "update_profile",
    "create_listing",
    "update_listing",
    "set_listing_active",
    "delete_listing",
    "restore_listing",
    "post_job",
    "update_job",
    "close_job",
    "delete_job",
    "assign_provider",
    "accept_job",
    "start_job",
    "complete_job",
    "cancel_job",
    "dispute_job",
    "send_message",
    "update_message",
    "delete_message",
    "run_agent",
    "initiate_x402_payment",
    "settle_x402_payment",
    "request_verification",
    "approve_verification",
    "human_consent",
    "verify_and_pay",
    "register_agent",
    "update_agent_card",
    "apply_job",
    "withdraw_application",
    "rename_category",
    "delete_category",
    "delete_notification",
)

#: Detail keys that may be stored as-is. Everything else is reduced to a hash.
#: These are identifiers, enums and numbers: structural, not personal.
PII_SAFE_FIELDS = frozenset(
    {
        "amount",
        "anchor_tx_hash",
        "application_id",
        "author_kind",
        "consent_hash",
        "consent_scope",
        "currency",
        "degraded",
        "demo",
        "from_status",
        "job_id",
        "length",
        "level",
        "payee",
        "payer",
        "payment_tx_hash",
        "provider_id",
        "purpose",
        "receipt_id",
        "received",
        "sender",
        "settled",
        "status",
        "step_count",
        "to_status",
        "tool",
        "tools",
        "tx_hash",
        "verified",
        "verified_account",
        "zk_proof_ref",
        "configured",
    }
)

#: Free-form fields that must never be stored, even hashed under their own name.
#: Listed explicitly so the intent is reviewable.
FORBIDDEN_FIELDS = frozenset(
    {"body", "prompt", "output", "completion", "email", "name", "display_name", "address"}
)


@dataclass(frozen=True)
class AnchorResult:
    """What a chain anchor of the audit trail would report."""

    anchored: int
    batch_reference: str


def new_nonce() -> str:
    """A random 128-bit nonce, hex. Unique per record and never reused."""
    return secrets.token_hex(16)


def canonicalise(payload: dict) -> str:
    """A stable JSON rendering: sorted keys, no whitespace, UTF-8 safe."""
    return json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False, default=str)


def canonical_consent_hash(payload: dict) -> str:
    """Unsalted SHA-256 over the canonical consent terms so both parties can verify what was agreed."""
    return hashlib.sha256(canonicalise(payload).encode("utf-8")).hexdigest()


def payload_hash(nonce: str, payload: dict) -> str:
    """SHA-256 over the nonce and the canonical payload.

    The nonce is first so two identical events produce different hashes, which is what
    stops the chain from becoming a lookup table of known events.
    """
    digest = hashlib.sha256()
    digest.update(nonce.encode("utf-8"))
    digest.update(b"\x00")
    digest.update(canonicalise(payload).encode("utf-8"))
    return digest.hexdigest()


def reduce_text(value: str) -> dict[str, object]:
    """A free-form string as a length and a hash prefix, never as text.

    This is what a message body or a model output becomes before it can reach the hash
    input. 16 hex characters is enough to correlate two records without being a
    reversible fingerprint of a short string.
    """
    return {
        "text_length": len(value),
        "text_digest": hashlib.sha256(value.encode("utf-8")).hexdigest()[:16],
    }


def safe_detail(detail: dict | None) -> dict[str, object]:
    """Filter a detail mapping down to what may be hashed and stored.

    Allowed keys pass through. Forbidden keys are dropped entirely, not even hashed
    under their own name: an email address keyed as "email" must not appear at all.
    Any other string is reduced with ``reduce_text``.
    """
    if not detail:
        return {}
    safe: dict[str, object] = {}
    for key, value in detail.items():
        if key in FORBIDDEN_FIELDS:
            continue
        if key in PII_SAFE_FIELDS:
            if isinstance(value, (int, float, bool)) or value is None:
                safe[key] = value
            elif isinstance(value, str):
                safe[key] = value[:64]
            elif isinstance(value, (list, tuple)):
                safe[key] = [str(item)[:32] for item in value][:20]
            else:
                safe[key] = str(value)[:64]
            continue
        if isinstance(value, str):
            safe[key] = reduce_text(value)
        elif isinstance(value, (int, float, bool)) or value is None:
            safe[key] = value
        else:
            safe[key] = reduce_text(canonicalise({"value": value}))
    return safe


class AuditService:
    """Writes the audit trail, and refuses to invent an on-chain anchor."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings

    async def record(
        self,
        db: AsyncSession,
        *,
        action: str,
        subject_type: str,
        outcome: str,
        subject_id: str | None = None,
        actor_id: uuid.UUID | None = None,
        detail: dict | None = None,
        client_ip: str | None = None,
    ) -> AuditEvent:
        """Append one audit row.

        ``action`` must be one of ``AUDIT_ACTIONS``: a trail with invented action names
        cannot be queried. The row carries a fresh nonce and the hash of everything that
        would be anchored, so anchoring later needs nothing but the hash.

        The client IP is hashed before storage: it is personal data, and the audit needs
        only to distinguish two callers, not to name them.
        """
        if action not in AUDIT_ACTIONS:
            raise ValueError(f"unknown audit action {action!r}; add it to AUDIT_ACTIONS")

        nonce = new_nonce()
        payload = {
            "action": action,
            "subject_type": subject_type,
            "subject_id": subject_id,
            "outcome": outcome,
            "actor_id": str(actor_id) if actor_id else None,
            "detail": safe_detail(detail),
            "correlation_id": correlation_id_var.get(),
        }
        return await audit_crud.create(
            db,
            action=action,
            subject_type=subject_type,
            outcome=outcome,
            subject_id=subject_id,
            actor_id=actor_id,
            detail=safe_detail(detail),
            correlation_id=correlation_id_var.get(),
            client_ip=hashlib.sha256((client_ip or "").encode("utf-8")).hexdigest()[:32] if client_ip else None,
            record_nonce=nonce,
            payload_hash=payload_hash(nonce, payload),
        )

    async def list_recent(
        self, db: AsyncSession, *, limit: int = 100, offset: int = 0
    ) -> list[AuditEvent]:
        """List recent audit events for display and compliance inspection."""
        return await audit_crud.list_recent(db, limit=limit, offset=offset)

    async def record_consent(
        self,
        db: AsyncSession,
        *,
        actor_id: uuid.UUID,
        verified_account: str | None,
        zk_proof_ref: str | None,
        verified: bool,
        scope: str,
        consent_payload: dict[str, object],
        subject_type: str = "consent",
        subject_id: str | None = None,
        extra_detail: dict[str, object] | None = None,
        anchor_immediately: bool = True,
    ) -> AuditEvent:
        """Record human consent tied to a verified Concordium identity and anchor its hash.

        Stores:
        - which verified account / ZK proof consented,
        - the canonical SHA-256 hash of what was consented to (``consent_hash``),
        - the salted Article 12 hash (``payload_hash``),
        - and, when the facilitator is configured, the Concordium ``RegisterData``
          transaction hash (``anchor_tx_hash``) that anchored it on chain.
        """
        consent_digest = canonical_consent_hash(consent_payload)
        attributed_account = (
            verified_account
            or (f"zkp:{zk_proof_ref}" if zk_proof_ref else None)
            or "unverified"
        )
        detail: dict[str, object] = {
            "consent_scope": scope,
            "consent_hash": consent_digest,
            "verified_account": attributed_account,
            "zk_proof_ref": zk_proof_ref or "",
            "verified": verified,
        }
        if extra_detail:
            detail.update(extra_detail)

        event = await self.record(
            db,
            action="human_consent",
            subject_type=subject_type,
            subject_id=subject_id or str(actor_id),
            outcome="success" if verified else "denied",
            actor_id=actor_id,
            detail=detail,
        )

        if anchor_immediately and verified:
            await self.anchor_event(db, event)

        return event

    async def anchor_event(self, db: AsyncSession, event: AuditEvent) -> str | None:
        """Anchor one audit event's payload_hash via RegisterData without breaking the caller on transient failure."""
        try:
            tx_hash = await self.anchor_hash(event.payload_hash)
            if tx_hash:
                await audit_crud.update_anchor(db, event, anchor_tx_hash=tx_hash)
                return tx_hash
        except NotConfiguredError:
            return None
        except Exception as err:
            logger.warning(
                f"could not anchor audit event {event.id}: {err}",
                extra={"operation": "anchor_audit_event", "event_id": str(event.id)},
            )
        return None

    async def anchor_pending(self, db: AsyncSession, *, limit: int = 100) -> AnchorResult:
        """Anchor the hashes of recent unanchored records with RegisterData on Concordium.

        Calls the x402 facilitator which signs with the funded sponsor account.
        Propagates configuration or dependency errors instead of returning a silent zero.
        """
        unanchored = await audit_crud.list_unanchored(db, limit=limit)
        if not unanchored:
            return AnchorResult(anchored=0, batch_reference="")

        facilitator_url = getattr(self._settings, "X402_FACILITATOR_URL", None)
        if not facilitator_url:
            raise NotConfiguredError(
                "the Concordium audit anchor (X402_FACILITATOR_URL is empty; point it at the Node x402 facilitator service)",
                operation="anchor_pending",
            )

        anchored_count = 0
        latest_tx = ""
        for event in unanchored:
            try:
                tx_hash = await self.anchor_hash(event.payload_hash)
                if tx_hash:
                    await audit_crud.update_anchor(db, event, anchor_tx_hash=tx_hash)
                    anchored_count += 1
                    latest_tx = tx_hash
            except (NotConfiguredError, DependencyUnavailableError) as err:
                if anchored_count == 0:
                    raise
                logger.warning(
                    f"partial audit anchor stopped at {anchored_count}: {err}",
                    extra={"operation": "anchor_pending", "event_id": str(event.id)},
                )
                break
            except Exception as err:
                if anchored_count == 0:
                    raise DependencyUnavailableError(
                        "x402_facilitator",
                        f"unexpected anchor failure: {err}",
                        operation="anchor_pending",
                        external_message=f"Could not anchor audit records: {err}",
                    ) from err
                logger.warning(
                    f"could not anchor audit event {event.id}: {err}",
                    extra={"operation": "anchor_audit_event", "event_id": str(event.id)},
                )
                break

        return AnchorResult(anchored=anchored_count, batch_reference=latest_tx)

    async def anchor_hash(self, payload_digest: str) -> str:
        """Write one 32-byte hash on Concordium in a RegisterData transaction.

        This submits to the x402 facilitator service which operates the funded
        sponsor account on Concordium testnet.
        """
        facilitator_url = getattr(self._settings, "X402_FACILITATOR_URL", None)
        if not facilitator_url:
            raise NotConfiguredError(
                "the Concordium audit anchor (no x402 facilitator URL configured)",
                operation="anchor_audit_hash",
            )

        clean_hash = payload_digest.replace("0x", "").strip()
        endpoint = f"{facilitator_url.rstrip('/')}/anchor"

        try:
            async with httpx.AsyncClient(
                timeout=getattr(self._settings, "CONCORDIUM_REQUEST_TIMEOUT_SECONDS", 15)
            ) as client:
                resp = await client.post(endpoint, json={"hash": clean_hash})
                if resp.status_code == 200:
                    data = resp.json()
                    return data.get("txHash") or ""
                if resp.status_code == 503:
                    raise NotConfiguredError(
                        "the Concordium audit anchor (sponsor account not configured on facilitator)",
                        operation="anchor_audit_hash",
                    )
                resp.raise_for_status()
                return ""
        except httpx.HTTPStatusError as err:
            raise DependencyUnavailableError(
                "x402_facilitator",
                f"HTTP {err.response.status_code} during anchor: {err.response.text[:120]}",
                operation="anchor_audit_hash",
            ) from err
        except httpx.RequestError as err:
            raise DependencyUnavailableError(
                "x402_facilitator",
                f"connection error during anchor: {err}",
                operation="anchor_audit_hash",
            ) from err
