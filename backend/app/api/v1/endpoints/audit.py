"""Audit trail endpoints: on-chain anchored events, Article 12 compliance, and verification."""

from __future__ import annotations

from typing import Any
from fastapi import APIRouter, Depends, Query
from fastapi.responses import JSONResponse
from sqlalchemy.ext.asyncio import AsyncSession

from ....core.container import Container
from ....core.errors import DependencyUnavailableError, NotConfiguredError
from ...deps import CurrentUser, get_container, get_current_user, get_db

router = APIRouter()

ARTICLE_12_EXPLANATION = (
    "EU AI Act Article 12 & GDPR Right-to-Erasure Architecture: Operational personal data is stored "
    "off-chain in PostgreSQL. Consequential actions (consent, spending, verification, job agreements) "
    "are salted with a unique per-record nonce and hashed (SHA-256). Only the 32-byte hash is permanently "
    "anchored to the Concordium blockchain via a RegisterData transaction. When an off-chain row is deleted "
    "under GDPR Article 17, the on-chain hash becomes an un-invertible 32-byte blob that reveals zero personal "
    "data, while mathematically proving an immutable event occurred at that block height and timestamp."
)


@router.get("/trail")
async def get_audit_trail(
    limit: int = Query(default=50, ge=1, le=100),
    offset: int = Query(default=0, ge=0),
    db: AsyncSession = Depends(get_db),
    container: Container = Depends(get_container),
) -> dict[str, Any]:
    """Retrieve the auditable action trail with Concordium RegisterData anchor links."""
    events = await container.concordium.audit.list_recent(db, limit=limit, offset=offset)

    records = []
    for ev in events:
        ev_detail = ev.detail if isinstance(ev.detail, dict) else {}
        records.append({
            "id": str(ev.id),
            "action": ev.action,
            "subject_type": ev.subject_type,
            "subject_id": ev.subject_id,
            "outcome": ev.outcome,
            "created_at": ev.created_at.isoformat() if ev.created_at else None,
            "payload_hash": ev.payload_hash,
            "anchor_tx_hash": ev.anchor_tx_hash,
            "anchored_at": ev.anchored_at.isoformat() if ev.anchored_at else None,
            "explorer_url": (
                f"https://ccdexplorer.io/testnet/transaction/{ev.anchor_tx_hash}"
                if ev.anchor_tx_hash
                else None
            ),
            "tamper_evident": bool(ev.anchor_tx_hash),
            "verified_account": ev_detail.get("verified_account"),
            "zk_proof_ref": ev_detail.get("zk_proof_ref"),
            "consent_hash": ev_detail.get("consent_hash"),
            "payment_tx_hash": ev_detail.get("payment_tx_hash") or ev_detail.get("tx_hash"),
            "receipt_id": ev_detail.get("receipt_id"),
            "detail": ev_detail,
        })

    return {
        "article_12_architecture": ARTICLE_12_EXPLANATION,
        "total": len(records),
        "records": records,
    }


@router.post("/anchor-pending")
async def anchor_pending_audit(
    limit: int = Query(default=50, ge=1, le=100),
    db: AsyncSession = Depends(get_db),
    container: Container = Depends(get_container),
    current_user: CurrentUser = Depends(get_current_user),
) -> Any:
    """Anchor unanchored audit event hashes onto Concordium testnet via RegisterData transactions."""
    try:
        result = await container.concordium.audit.anchor_pending(db, limit=limit)
    except (NotConfiguredError, DependencyUnavailableError) as exc:
        await db.rollback()
        return JSONResponse(
            status_code=exc.http_status,
            content={
                "anchored": 0,
                "configured": False,
                "reason": exc.external_message,
                "error": {
                    "code": exc.code,
                    "message": exc.external_message,
                },
            },
        )
    await db.commit()
    return {
        "anchored": result.anchored,
        "configured": True,
        "batch_reference": result.batch_reference,
        "explorer_url": (
            f"https://ccdexplorer.io/testnet/transaction/{result.batch_reference}"
            if result.batch_reference
            else None
        ),
    }
