"""Persistence for job room messages."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from ..models.message import JobMessage


async def get_by_id(db: AsyncSession, message_id: uuid.UUID) -> JobMessage | None:
    """Fetch one job message by primary key, or None."""
    result = await db.execute(select(JobMessage).where(JobMessage.id == message_id))
    return result.scalar_one_or_none()


async def update_body(db: AsyncSession, message: JobMessage, body: str) -> JobMessage:
    """Update a message body and stamp edited_at."""
    message.body = body.strip()
    message.edited_at = datetime.now(timezone.utc)
    await db.flush()
    return message


async def delete_message(db: AsyncSession, message: JobMessage) -> None:
    """Delete a message row permanently."""
    await db.delete(message)
    await db.flush()


async def list_by_job(
    db: AsyncSession, job_id: uuid.UUID, *, limit: int = 100, offset: int = 0
) -> list[JobMessage]:
    """One job room's messages, oldest first.

    Oldest first because a conversation reads that way; the limit is bounded by the
    router so a room cannot return an unbounded list.
    """
    result = await db.execute(
        select(JobMessage)
        .where(JobMessage.job_id == job_id)
        .order_by(JobMessage.created_at.asc(), JobMessage.id.asc())
        .limit(limit)
        .offset(offset)
    )
    return list(result.scalars().all())


async def create(
    db: AsyncSession,
    *,
    job_id: uuid.UUID,
    sender_id: uuid.UUID | None,
    author_kind: str,
    body: str,
    is_demo: bool = False,
) -> JobMessage:
    """Insert one message and flush."""
    message = JobMessage(
        job_id=job_id,
        sender_id=sender_id,
        author_kind=author_kind,
        body=body.strip(),
        is_demo=is_demo,
    )
    db.add(message)
    await db.flush()
    return message


async def count_by_job(db: AsyncSession, job_id: uuid.UUID) -> int:
    """How many messages one job room holds, counted in the query."""
    result = await db.execute(
        select(func.count(JobMessage.id)).where(JobMessage.job_id == job_id)
    )
    return int(result.scalar_one() or 0)
