"""Job room messages, and the one rule that matters: only the two people talk.

The author kind is derived from the sender's relationship to the job, never sent by
the client, so a message cannot claim to be from the agent or the other side.

Posting a message is a critical action by the house standard (it sends something
to someone else), so it writes an audit row, and the room's message count is
incremented in the same transaction as the insert.
"""

from __future__ import annotations

import uuid
from datetime import datetime, timedelta, timezone

from sqlalchemy.ext.asyncio import AsyncSession

from ..core.errors import AuthorizationError, ConflictError, NotFoundError, ValidationError
from ..crud import job as job_crud
from ..crud import message as message_crud
from ..crud import user as user_crud
from ..models.user import User
from ..schemas.message import MessageOut
from .concordium.audit_service import AuditService
from .user_service import to_user_out


class MessageService:
    """Reading and writing job room messages."""

    def __init__(self, audit: AuditService) -> None:
        self._audit = audit

    async def post_message(
        self, db: AsyncSession, actor: User, job_id: uuid.UUID, body: str
    ) -> MessageOut:
        """Post into a room the caller belongs to.

        An empty body is refused before the database sees it. A body over 4000
        characters is refused by the schema. A stranger gets the same answer as a
        missing room.
        """
        cleaned = (body or "").strip()
        if not cleaned:
            raise ValidationError(
                f"send_message refused: empty body for job_id={job_id} (layer=service)",
                operation="send_message",
                external_message="Type a message before sending.",
            )

        job = await job_crud.get_by_id(db, job_id)
        if job is None:
            raise NotFoundError(
                f"send_message failed: job_id={job_id} not found (layer=crud)",
                operation="send_message",
                external_message="We could not find that job room. It may have been removed.",
            )

        if actor.id == job.client_id:
            author_kind = "client"
        elif job.provider_id is not None and actor.id == job.provider_id:
            author_kind = "provider"
        else:
            raise NotFoundError(
                f"send_message denied: actor={actor.id} is not a participant of job_id={job_id} (layer=service)",
                operation="send_message",
                external_message="We could not find that job room. It may have been removed.",
            )

        message = await message_crud.create(
            db,
            job_id=job.id,
            sender_id=actor.id,
            author_kind=author_kind,
            body=cleaned,
            is_demo=job.is_demo,
        )
        # Denormalised so the browse ranking can order by activity without a join.
        job.message_count = (job.message_count or 0) + 1
        await db.flush()

        await self._audit.record(
            db,
            action="send_message",
            subject_type="job",
            subject_id=str(job.id),
            outcome="success",
            actor_id=actor.id,
            detail={"author_kind": author_kind, "length": len(cleaned)},
        )

        try:
            from ..core.config import get_settings
            from .notification_service import dispatch_notification

            recipient_id = job.provider_id if actor.id == job.client_id else job.client_id
            if recipient_id:
                reply_title = f"{actor.display_name} Replied"[:32]
                reply_body = cleaned.replace("\n", " ").strip()
                if len(reply_body) > 120:
                    reply_body = reply_body[:117] + "..."
                actions = [
                    {
                        "action": "reply",
                        "title": "Reply",
                        "type": "text",
                        "placeholder": f"Reply to {actor.display_name}...",
                    },
                    {
                        "action": "open",
                        "title": "Open",
                        "type": "open",
                        "link": f"/jobs/{job.id}",
                    },
                ]
                await dispatch_notification(
                    db,
                    get_settings(),
                    user_id=recipient_id,
                    title=reply_title,
                    message=reply_body,
                    link=f"/jobs/{job.id}",
                    type="message",
                    actions=actions,
                )
        except Exception:
            pass

        return MessageOut(
            id=message.id,
            job_id=message.job_id,
            sender_id=message.sender_id,
            author_kind=message.author_kind,
            body=message.body,
            sender_display_name=actor.display_name,
            is_demo=message.is_demo,
            edited_at=getattr(message, "edited_at", None),
            created_at=message.created_at,
        )

    async def list_messages(
        self, db: AsyncSession, actor: User, job_id: uuid.UUID, *, limit: int, offset: int
    ) -> list[MessageOut]:
        """The thread of a room the caller belongs to."""
        job = await job_crud.get_by_id(db, job_id)
        if job is None or actor.id not in {job.client_id, job.provider_id}:
            raise NotFoundError(
                f"list_messages denied or missing: job_id={job_id} actor={actor.id} (layer=service)",
                operation="list_messages",
                external_message="We could not find that job room. It may have been removed.",
            )
        messages = await message_crud.list_by_job(db, job.id, limit=limit, offset=offset)
        senders = await user_crud.get_many_by_ids(
            db, [message.sender_id for message in messages if message.sender_id is not None]
        )
        return [
            MessageOut(
                id=message.id,
                job_id=message.job_id,
                sender_id=message.sender_id,
                author_kind=message.author_kind,
                body=message.body,
                sender_display_name=(
                    senders[message.sender_id].display_name
                    if message.sender_id and message.sender_id in senders
                    else None
                ),
                is_demo=message.is_demo,
                edited_at=getattr(message, "edited_at", None),
                created_at=message.created_at,
            )
            for message in messages
        ]

    async def update_message(
        self,
        db: AsyncSession,
        actor: User,
        message_id: uuid.UUID,
        body: str,
        *,
        edit_window_minutes: int = 15,
    ) -> MessageOut:
        """Edit the caller's own message within the allowed window."""
        cleaned = (body or "").strip()
        if not cleaned:
            raise ValidationError(
                f"update_message refused: empty body for message_id={message_id}",
                operation="update_message",
                external_message="Message text cannot be empty.",
            )
        message = await message_crud.get_by_id(db, message_id)
        if message is None:
            raise NotFoundError(
                f"update_message failed: message_id={message_id} not found",
                operation="update_message",
                external_message="We could not find that message.",
            )
        if message.sender_id != actor.id or message.author_kind not in {"client", "provider"}:
            raise AuthorizationError(
                f"update_message denied: actor={actor.id} is not author of message_id={message_id}",
                operation="update_message",
                external_message="You can only edit your own messages.",
            )
        if message.created_at is not None:
            created_utc = (
                message.created_at
                if message.created_at.tzinfo is not None
                else message.created_at.replace(tzinfo=timezone.utc)
            )
            if datetime.now(timezone.utc) - created_utc > timedelta(minutes=edit_window_minutes):
                raise ConflictError(
                    f"update_message refused: edit window expired for message_id={message_id}",
                    operation="update_message",
                    external_message=f"Messages can only be edited within {edit_window_minutes} minutes of sending.",
                )
        updated = await message_crud.update_body(db, message, cleaned)
        await self._audit.record(
            db,
            action="update_message",
            subject_type="job",
            subject_id=str(updated.job_id),
            outcome="success",
            actor_id=actor.id,
            detail={"message_id": str(updated.id), "length": len(cleaned)},
        )
        return MessageOut(
            id=updated.id,
            job_id=updated.job_id,
            sender_id=updated.sender_id,
            author_kind=updated.author_kind,
            body=updated.body,
            sender_display_name=actor.display_name,
            is_demo=updated.is_demo,
            edited_at=updated.edited_at,
            created_at=updated.created_at,
        )

    async def delete_message(
        self, db: AsyncSession, actor: User, message_id: uuid.UUID
    ) -> dict[str, str]:
        """Delete a message authored by the caller."""
        message = await message_crud.get_by_id(db, message_id)
        if message is None:
            raise NotFoundError(
                f"delete_message failed: message_id={message_id} not found",
                operation="delete_message",
                external_message="We could not find that message.",
            )
        if message.sender_id != actor.id or message.author_kind not in {"client", "provider"}:
            raise AuthorizationError(
                f"delete_message denied: actor={actor.id} is not author of message_id={message_id}",
                operation="delete_message",
                external_message="You can only delete your own messages.",
            )
        job = await job_crud.get_by_id(db, message.job_id)
        deleted_job_id = str(message.job_id)
        deleted_id = str(message.id)
        await message_crud.delete_message(db, message)
        if job is not None and (job.message_count or 0) > 0:
            await job_crud.update_fields(db, job, message_count=max(0, job.message_count - 1))
        await self._audit.record(
            db,
            action="delete_message",
            subject_type="job",
            subject_id=deleted_job_id,
            outcome="success",
            actor_id=actor.id,
            detail={"message_id": deleted_id},
        )
        return {"deleted_id": deleted_id, "job_id": deleted_job_id}

    def to_participant(self, user: User):
        """The public shape of a room participant."""
        return to_user_out(user)
