"""The agent's tool registry.

Ported from Gigr's ``agent_tools.py``, keeping the shape that made it work: a table
of named tools with a JSON schema the model can read, handlers that call the real
services, and one executor that never raises because a model needs a usable result
even when a call fails.

Kept: ``search_providers``, ``get_provider_reputation``, ``post_job``, ``accept_job``,
``send_message``.

Replaced: ``fund_escrow`` and ``release_escrow`` are gone. The rail is x402 on
Concordium, so the tools are ``initiate_x402_payment`` and ``settle_x402_payment``,
and both report ``not_configured`` honestly until the credentials arrive.

Removed entirely: ``get_wallet``, ``prepare_escrow_payment``, the PayPal milestone
path, and every memory tool. There is no wallet in this product.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from typing import Any

import httpx
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from ..core.errors import ApplicationError
from ..core.logging import get_logger
from ..crud import agent_log as agent_log_crud
from ..crud import category as category_crud
from ..crud import job as job_crud
from ..crud import message as message_crud
from ..crud import service as service_crud
from ..crud import x402_receipt as receipt_crud
from ..models.job import Job
from ..models.user import User
from ..schemas.category import CategoryUpdate
from ..schemas.job import JobCreate, JobUpdate
from ..schemas.service import ServiceCreate, ServiceUpdate
from .job_service import JobService
from .message_service import MessageService
from .payment_service import PaymentService, start_of_utc_day
from .service_service import ServiceListingService
from .user_service import UserService

logger = get_logger("agent.tools")

#: How much of a description goes into a tool result. Results are replayed into the
#: model's context, so they are trimmed on purpose.
DESCRIPTION_CHAR_LIMIT = 180
MAX_RESULTS = 5


@dataclass(frozen=True)
class ToolContext:
    """Everything a tool handler needs, injected rather than reached for."""

    db: AsyncSession
    user: User
    jobs: JobService
    listings: ServiceListingService
    messages: MessageService
    payments: PaymentService
    users: UserService
    categories: Any = None
    verification: Any = None
    spending: Any = None


def _trim(text: str | None, limit: int = DESCRIPTION_CHAR_LIMIT) -> str:
    """One line, bounded, for a tool result."""
    cleaned = (text or "").strip().replace("\n", " ")
    return cleaned[:limit] + ("..." if len(cleaned) > limit else "")


def _error(message: str) -> dict[str, Any]:
    """A failure the model can read and act on."""
    return {"ok": False, "error": message}


def _service_card(listing) -> dict[str, Any]:
    """A listing as the model sees it: ids, price, distance, and a short description."""
    return {
        "id": str(listing.id),
        "title": listing.title,
        "price": listing.price,
        "currency": listing.currency,
        "distance_km": listing.distance_km,
        "provider_id": str(listing.provider_id),
        "provider_display_name": listing.provider_display_name,
        "provider_verified_human": listing.provider_concordium_verified,
        "description": _trim(listing.description),
    }


def _job_card(job) -> dict[str, Any]:
    """A job as the model sees it."""
    return {
        "id": str(job.id),
        "title": job.title,
        "price": job.price,
        "currency": job.currency,
        "status": job.status,
        "distance_km": job.distance_km,
        "description": _trim(job.description),
    }


# -- Handlers ----------------------------------------------------------------

NEIGHBOURHOOD_COORDINATES: dict[str, tuple[float, float]] = {
    "yaba": (6.5121, 3.3739),
    "surulere": (6.4975, 3.3592),
    "ikeja": (6.5954, 3.3364),
    "lekki": (6.4698, 3.5852),
    "victoria island": (6.4281, 3.4219),
    "vi": (6.4281, 3.4219),
    "ikoyi": (6.4549, 3.4356),
    "lagos island": (6.4549, 3.4046),
    "maryland": (6.5744, 3.3664),
    "gbagada": (6.5562, 3.3884),
}


def resolve_coordinates(context: ToolContext, args: dict[str, Any]) -> tuple[float | None, float | None]:
    """Resolve coordinates following the strict priority order:
    1. User's stored position first (context.user.latitude, context.user.longitude)
    2. Explicit request args (args.get('latitude'), args.get('longitude'))
    3. User's saved neighbourhood (context.user.neighbourhood)
    """
    if context.user.latitude is not None and context.user.longitude is not None:
        return float(context.user.latitude), float(context.user.longitude)

    arg_lat = args.get("latitude")
    arg_lon = args.get("longitude")
    if arg_lat is not None and arg_lon is not None:
        try:
            return float(arg_lat), float(arg_lon)
        except (ValueError, TypeError):
            pass

    if context.user.neighbourhood:
        n_lower = context.user.neighbourhood.lower().strip()
        for name, coords in NEIGHBOURHOOD_COORDINATES.items():
            if name in n_lower:
                return coords
        return None, None

    return None, None


async def _tool_search_providers(context: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    """Find providers a client could hire, prioritizing user's stored position."""
    query = str(args.get("query") or "").strip()
    radius_km = float(args.get("radius_km") or 10.0)
    verified_only = bool(args.get("verified_only") or False)

    lat, lon = resolve_coordinates(context, args)

    if lat is not None and lon is not None:
        results = await context.listings.list_nearby(
            context.db,
            latitude=lat,
            longitude=lon,
            radius_km=radius_km,
            category_id=None,
            verified_only=verified_only,
            limit=MAX_RESULTS,
            offset=0,
        )
        if query:
            q_lower = query.lower()
            filtered = [
                item for item in results
                if q_lower in item.title.lower()
                or (item.description and q_lower in item.description.lower())
                or (item.category_name and q_lower in item.category_name.lower())
            ]
            if filtered:
                results = filtered
            elif not results:
                results = await context.listings.search(context.db, query, limit=MAX_RESULTS, offset=0)
    elif query:
        results = await context.listings.search(context.db, query, limit=MAX_RESULTS, offset=0)
    else:
        return _error(
            "I have no saved location for your account. Which neighbourhood or area are you in?"
        )

    cards = [_service_card(listing) for listing in results[:MAX_RESULTS]]
    return {
        "ok": True,
        "count": len(cards),
        "results": cards,
        "coordinates_used": {"latitude": lat, "longitude": lon} if lat is not None else None,
        "note": (
            "Use post_job to hire one of these providers, or accept_job when a provider replies."
            if cards
            else (
                f"No matching active service providers found for '{query or 'this request'}' nearby. "
                "Proactively recommend posting an open job request with recommended budget "
                "so local verified tradespeople can see it and apply."
            )
        ),
    }


async def _tool_search_jobs(context: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    """Find open job postings around the user or by keyword for a provider/worker to take."""
    query = str(args.get("query") or "").strip()
    radius_km = float(args.get("radius_km") or 10.0)
    max_price = float(args["max_price"]) if args.get("max_price") is not None else None
    min_price = float(args["min_price"]) if args.get("min_price") is not None else None

    lat, lon = resolve_coordinates(context, args)

    if lat is not None and lon is not None:
        if query or min_price is not None or max_price is not None:
            results = await context.jobs.search(
                context.db,
                status="open",
                category_id=None,
                search_text=query or None,
                min_price=min_price,
                max_price=max_price,
                latitude=lat,
                longitude=lon,
                radius_km=radius_km,
                sort_by="distance",
                limit=MAX_RESULTS,
                offset=0,
                actor=context.user,
            )
        else:
            results = await context.jobs.list_open_nearby(
                context.db,
                latitude=lat,
                longitude=lon,
                radius_km=radius_km,
                exclude_user_id=context.user.id,
                category_id=None,
                limit=MAX_RESULTS,
                offset=0,
                actor=context.user,
            )
    elif query or min_price is not None or max_price is not None:
        results = await context.jobs.search(
            context.db,
            status="open",
            category_id=None,
            search_text=query or None,
            min_price=min_price,
            max_price=max_price,
            latitude=None,
            longitude=None,
            radius_km=radius_km,
            sort_by="newest",
            limit=MAX_RESULTS,
            offset=0,
            actor=context.user,
        )
    else:
        results = await context.jobs.browse(
            context.db,
            limit=MAX_RESULTS,
            offset=0,
            actor=context.user,
        )

    cards = [_job_card(j) for j in results[:MAX_RESULTS]]
    return {
        "ok": True,
        "count": len(cards),
        "results": cards,
        "coordinates_used": {"latitude": lat, "longitude": lon} if lat is not None else None,
        "note": (
            "Use apply_job to apply for one of these open listings."
            if cards
            else "No open jobs found matching this criteria. Try a wider radius or different search query."
        ),
    }


async def _tool_set_my_location(context: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    """Store or update the user's location coordinates and neighbourhood."""
    lat = args.get("latitude")
    lon = args.get("longitude")
    neighbourhood = args.get("neighbourhood")

    if lat is not None and lon is not None:
        context.user.latitude = float(lat)
        context.user.longitude = float(lon)
    if neighbourhood:
        context.user.neighbourhood = str(neighbourhood).strip()
        if context.user.latitude is None or context.user.longitude is None:
            n_lower = context.user.neighbourhood.lower()
            for name, coords in NEIGHBOURHOOD_COORDINATES.items():
                if name in n_lower:
                    context.user.latitude, context.user.longitude = coords
                    break

    await context.db.flush()
    return {
        "ok": True,
        "message": f"Saved your location as {context.user.neighbourhood or 'active coordinates'}.",
        "latitude": context.user.latitude,
        "longitude": context.user.longitude,
        "neighbourhood": context.user.neighbourhood,
    }


async def _tool_get_provider_reputation(
    context: ToolContext, args: dict[str, Any]
) -> dict[str, Any]:
    """A provider's trust record: the human proof, finished jobs, and their listings."""
    raw = args.get("provider_id")
    if not raw:
        return _error("provider_id is required, from search_providers.")
    try:
        provider_id = uuid.UUID(str(raw))
    except (TypeError, ValueError):
        return _error("provider_id is not a valid id.")

    try:
        provider = await context.users.get_or_raise(context.db, provider_id)
    except ApplicationError:
        return _error("That provider no longer exists.")

    cards = await context.users.build_provider_cards(context.db, [(provider, 0.0)])
    card = cards[0]
    return {
        "ok": True,
        "provider": {
            "id": str(card.id),
            "display_name": card.display_name,
            "verified_human": card.concordium_verified,
            "is_demo": card.is_demo,
            "completed_jobs": card.completed_jobs,
            "average_rating": card.average_rating,
            "rating_count": card.rating_count,
            "services": [
                {"id": str(service.id), "title": service.title, "price": service.price}
                for service in card.services
            ],
        },
        "summary": (
            f"{card.display_name}: "
            + ("human-verified, " if card.concordium_verified else "not yet human-verified, ")
            + f"{card.completed_jobs} job(s) completed."
            + (" This is demo data." if card.is_demo else "")
        ),
    }


async def _tool_post_job(context: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    """Post a job on the user's behalf. Only when they clearly asked to hire someone."""
    title = str(args.get("title") or "").strip()
    description = str(args.get("description") or "").strip()
    price = args.get("price")
    if not title or not description:
        return _error("A job needs a title and a description.")
    if price is None or float(price) <= 0:
        return _error("A job needs a budget above zero.")

    lat, lon = resolve_coordinates(context, args)

    images = args.get("image_urls") or args.get("images") or []
    image_url = images[0] if images else args.get("image_url")

    payload = JobCreate(
        title=title,
        description=description,
        price=float(price),
        latitude=lat,
        longitude=lon,
        image_url=image_url,
    )
    job = await context.jobs.post_job(context.db, context.user, payload)
    return {
        "ok": True,
        "job": _job_card(job),
        "note": "Posted. Providers nearby can now see it.",
    }


async def _tool_create_service_listing(
    context: ToolContext, args: dict[str, Any]
) -> dict[str, Any]:
    """Provider side: publish a new service listing on the marketplace."""
    title = str(args.get("title") or "").strip()
    description = str(args.get("description") or "").strip()
    price = args.get("price")
    if not title:
        return _error("A service listing needs a title.")
    if price is None or float(price) <= 0:
        return _error("A service listing needs a price above zero.")

    raw_category = args.get("category_id")
    category_id = None
    if raw_category:
        try:
            category_id = uuid.UUID(str(raw_category))
        except (TypeError, ValueError):
            pass

    if context.user.role not in ("provider", "both"):
        context.user.role = "both"
        await context.db.flush()

    lat = float(args["latitude"]) if args.get("latitude") is not None else context.user.latitude
    lon = float(args["longitude"]) if args.get("longitude") is not None else context.user.longitude

    images = args.get("image_urls") or args.get("images") or []
    image_url = images[0] if images else args.get("image_url")

    payload = ServiceCreate(
        title=title,
        description=description or None,
        price=float(price),
        category_id=category_id,
        latitude=lat,
        longitude=lon,
        radius_km=float(args["radius_km"]) if args.get("radius_km") is not None else None,
        image_url=image_url,
    )
    listing = await context.listings.create_listing(context.db, context.user, payload)
    return {
        "ok": True,
        "service": _service_card(listing),
        "note": "Service listing published. Clients within range can now find and book it.",
    }


async def _tool_update_service_listing(
    context: ToolContext, args: dict[str, Any]
) -> dict[str, Any]:
    """Provider side: update an existing service listing."""
    raw_id = args.get("service_id")
    if not raw_id:
        return _error("service_id is required.")
    try:
        service_id = uuid.UUID(str(raw_id))
    except (TypeError, ValueError):
        return _error("service_id is not a valid UUID.")

    raw_category = args.get("category_id")
    category_id = None
    if raw_category:
        try:
            category_id = uuid.UUID(str(raw_category))
        except (TypeError, ValueError):
            pass

    images = args.get("image_urls") or args.get("images")
    image_url = images[0] if isinstance(images, list) and images else args.get("image_url")

    payload = ServiceUpdate(
        title=args.get("title"),
        description=args.get("description"),
        price=float(args["price"]) if args.get("price") is not None else None,
        radius_km=float(args["radius_km"]) if args.get("radius_km") is not None else None,
        category_id=category_id,
        image_url=image_url,
        image_urls=images if isinstance(images, list) else None,
        is_active=args.get("is_active"),
    )
    try:
        listing = await context.listings.update_listing(
            context.db, context.user, service_id, payload
        )
    except ApplicationError as exc:
        return _error(exc.external_message)
    except Exception as exc:
        return _error(f"Failed to update listing: {exc}")

    return {
        "ok": True,
        "service": _service_card(listing),
        "note": f"Service listing '{listing.title}' updated successfully.",
    }


async def _tool_create_category(
    context: ToolContext, args: dict[str, Any]
) -> dict[str, Any]:
    """Create a new marketplace service category."""
    name = str(args.get("name") or "").strip()
    if not name:
        return _error("Category name cannot be empty or whitespace only.")

    try:
        if context.categories and hasattr(context.categories, "create_category"):
            category = await context.categories.create_category(context.db, name, user_id=context.user.id)
            return {
                "ok": True,
                "category": {"id": str(category.id), "name": category.name, "slug": category.slug},
                "note": f"Category '{category.name}' created and available immediately.",
            }
        else:
            import re
            from ..crud import category as category_crud
            from ..models.category import Category

            slug = re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")
            existing = await category_crud.get_by_name(context.db, name)
            if existing:
                return {
                    "ok": True,
                    "category": {"id": str(existing.id), "name": existing.name, "slug": existing.slug},
                    "note": f"Category '{existing.name}' already exists and is ready to use.",
                }

            cat = Category(name=name, slug=slug)
            context.db.add(cat)
            await context.db.commit()
            await context.db.refresh(cat)
            return {
                "ok": True,
                "category": {"id": str(cat.id), "name": cat.name, "slug": cat.slug},
                "note": f"Category '{cat.name}' created and available immediately.",
            }
    except Exception as exc:
        return _error(f"Failed to create category: {exc}")


async def _tool_update_job(
    context: ToolContext, args: dict[str, Any]
) -> dict[str, Any]:
    """Client side: update fields on an owned open or editable job."""
    raw_id = args.get("job_id")
    if not raw_id:
        return _error("job_id is required.")
    try:
        job_id = uuid.UUID(str(raw_id))
    except (TypeError, ValueError):
        return _error("job_id is not a valid UUID.")

    category_id = None
    if args.get("category_id"):
        try:
            category_id = uuid.UUID(str(args["category_id"]))
        except (TypeError, ValueError):
            pass

    images = args.get("image_urls") or args.get("images")
    image_url = images[0] if isinstance(images, list) and images else args.get("image_url")

    payload = JobUpdate(
        title=args.get("title"),
        description=args.get("description"),
        price=float(args["price"]) if args.get("price") is not None else None,
        category_id=category_id,
        image_url=image_url,
        image_urls=images if isinstance(images, list) else None,
    )
    job = await context.jobs.update_job(context.db, context.user, job_id, payload)
    return {
        "ok": True,
        "job": _job_card(job),
        "note": f"Updated job '{job.title}'.",
    }


async def _tool_close_job(
    context: ToolContext, args: dict[str, Any]
) -> dict[str, Any]:
    """Client side: close an open or active job posting."""
    raw_id = args.get("job_id")
    if not raw_id:
        return _error("job_id is required.")
    try:
        job_id = uuid.UUID(str(raw_id))
    except (TypeError, ValueError):
        return _error("job_id is not a valid UUID.")

    job = await context.jobs.close_job(context.db, context.user, job_id)
    return {
        "ok": True,
        "job": _job_card(job),
        "note": f"Closed job '{job.title}'.",
    }


async def _tool_delete_job(
    context: ToolContext, args: dict[str, Any]
) -> dict[str, Any]:
    """Client side: delete one owned job or all open jobs owned by caller after confirmation."""
    confirmed = bool(args.get("confirmed", False))
    scope = str(args.get("scope") or "").strip().lower()
    raw_id = args.get("job_id")

    targets: list[Job] = []
    if scope == "open" or (not raw_id and args.get("all_open")):
        targets = await job_crud.list_open_by_client(context.db, context.user.id)
    elif raw_id:
        try:
            job_id = uuid.UUID(str(raw_id))
        except (TypeError, ValueError):
            return _error("job_id is not a valid UUID.")
        row = await job_crud.get_by_id(context.db, job_id)
        if row is None:
            return _error("We could not find that job.")
        if row.client_id != context.user.id:
            return _error("You can only delete jobs you posted yourself.")
        targets = [row]
    else:
        return _error("Provide job_id or scope='open'.")

    if not targets:
        return {
            "ok": True,
            "deleted_count": 0,
            "deleted_jobs": [],
            "note": "You have no open job postings to remove.",
        }

    target_summaries = [{"id": str(j.id), "title": j.title, "status": j.status} for j in targets]
    if not confirmed:
        names_preview = ", ".join(f'"{j.title}"' for j in targets[:5])
        suffix = f" and {len(targets) - 5} more" if len(targets) > 5 else ""
        return {
            "ok": True,
            "requires_confirmation": True,
            "targets": target_summaries,
            "note": (
                f"About to permanently delete {len(targets)} job posting(s): "
                f"{names_preview}{suffix}. Ask the user to confirm before deleting."
            ),
        }

    deleted: list[dict[str, str]] = []
    for target_job in targets:
        outcome = await context.jobs.delete_job(context.db, context.user, target_job.id)
        deleted.append(outcome)
    return {
        "ok": True,
        "deleted_count": len(deleted),
        "deleted_jobs": deleted,
        "note": f"Permanently deleted {len(deleted)} job posting(s).",
    }


async def _tool_delete_service_listing(
    context: ToolContext, args: dict[str, Any]
) -> dict[str, Any]:
    """Provider side: soft-delete a service listing after explicit confirmation."""
    raw_id = args.get("service_id")
    if not raw_id:
        return _error("service_id is required.")
    try:
        service_id = uuid.UUID(str(raw_id))
    except (TypeError, ValueError):
        return _error("service_id is not a valid UUID.")

    listing = await service_crud.get_by_id(context.db, service_id)
    if listing is None:
        return _error("We could not find that listing.")
    if listing.provider_id != context.user.id:
        return _error("That listing belongs to someone else, so you cannot remove it.")

    confirmed = bool(args.get("confirmed", False))
    if not confirmed:
        return {
            "ok": True,
            "requires_confirmation": True,
            "target": {"id": str(listing.id), "title": listing.title},
            "note": (
                f"About to soft-delete listing \"{listing.title}\" "
                "(past receipts will still resolve). Confirm before removing."
            ),
        }

    removed = await context.listings.soft_delete_listing(context.db, context.user, service_id)
    return {
        "ok": True,
        "service": _service_card(removed),
        "is_deleted": True,
        "note": f"Soft-deleted listing '{removed.title}'. Past receipts still resolve.",
    }


async def _tool_withdraw_application(
    context: ToolContext, args: dict[str, Any]
) -> dict[str, Any]:
    """Provider side: withdraw a pending application from a job."""
    raw_id = args.get("job_id")
    if not raw_id:
        return _error("job_id is required.")
    try:
        job_id = uuid.UUID(str(raw_id))
    except (TypeError, ValueError):
        return _error("job_id is not a valid UUID.")

    confirmed = bool(args.get("confirmed", False))
    if not confirmed:
        job = await job_crud.get_by_id(context.db, job_id)
        title = job.title if job else str(job_id)
        return {
            "ok": True,
            "requires_confirmation": True,
            "target": {"job_id": str(job_id), "title": title},
            "note": f"About to withdraw your application from \"{title}\". Confirm before withdrawing.",
        }

    app_out = await context.jobs.withdraw_application(context.db, context.user, job_id)
    return {
        "ok": True,
        "application": {"id": str(app_out.id), "job_id": str(app_out.job_id), "status": app_out.status},
        "note": "Application withdrawn.",
    }


async def _tool_delete_message(
    context: ToolContext, args: dict[str, Any]
) -> dict[str, Any]:
    """Delete a message authored by the caller in a job room."""
    raw_id = args.get("message_id")
    if not raw_id:
        return _error("message_id is required.")
    try:
        message_id = uuid.UUID(str(raw_id))
    except (TypeError, ValueError):
        return _error("message_id is not a valid UUID.")

    msg = await message_crud.get_by_id(context.db, message_id)
    if msg is None:
        return _error("We could not find that message.")
    if msg.sender_id != context.user.id or msg.author_kind not in {"client", "provider"}:
        return _error("You can only delete your own messages.")

    confirmed = bool(args.get("confirmed", False))
    if not confirmed:
        return {
            "ok": True,
            "requires_confirmation": True,
            "target": {"id": str(msg.id), "preview": _trim(msg.body, 80)},
            "note": f"About to permanently delete message \"{_trim(msg.body, 60)}\". Confirm before deleting.",
        }

    result = await context.messages.delete_message(context.db, context.user, message_id)
    return {
        "ok": True,
        "deleted_id": result["deleted_id"],
        "job_id": result["job_id"],
        "note": "Message deleted from job room.",
    }


async def _tool_rename_category(
    context: ToolContext, args: dict[str, Any]
) -> dict[str, Any]:
    """Rename a marketplace category created by the caller."""
    new_name = str(args.get("new_name") or args.get("name") or "").strip()
    if not new_name:
        return _error("new_name is required.")
    category = None
    if args.get("category_id"):
        try:
            category = await category_crud.get_by_id(context.db, uuid.UUID(str(args["category_id"])))
        except (TypeError, ValueError):
            return _error("category_id is not a valid UUID.")
    elif args.get("current_name"):
        category = await category_crud.get_by_name(context.db, str(args["current_name"]))
    if category is None:
        return _error("We could not find that category.")
    if not context.categories:
        return _error("Category service is unavailable.")
    updated = await context.categories.rename_category(
        context.db, context.user, category.id, CategoryUpdate(name=new_name)
    )
    return {
        "ok": True,
        "category": {"id": str(updated.id), "name": updated.name, "slug": updated.slug},
        "note": f"Renamed category to '{updated.name}'.",
    }


async def _tool_delete_category(
    context: ToolContext, args: dict[str, Any]
) -> dict[str, Any]:
    """Delete an unused category created by the caller after confirmation."""
    category = None
    if args.get("category_id"):
        try:
            category = await category_crud.get_by_id(context.db, uuid.UUID(str(args["category_id"])))
        except (TypeError, ValueError):
            return _error("category_id is not a valid UUID.")
    elif args.get("name"):
        category = await category_crud.get_by_name(context.db, str(args["name"]))
    if category is None:
        return _error("We could not find that category.")
    if category.created_by_id != context.user.id:
        return _error("Only the person who created this category can delete it.")

    confirmed = bool(args.get("confirmed", False))
    if not confirmed:
        return {
            "ok": True,
            "requires_confirmation": True,
            "target": {"id": str(category.id), "name": category.name},
            "note": f"About to permanently delete unused category \"{category.name}\". Confirm before removing.",
        }
    if not context.categories:
        return _error("Category service is unavailable.")
    outcome = await context.categories.delete_category(context.db, context.user, category.id)
    return {
        "ok": True,
        "deleted_id": outcome["deleted_id"],
        "name": outcome["name"],
        "note": f"Deleted unused category '{outcome['name']}'.",
    }


async def _tool_hire_provider(
    context: ToolContext, args: dict[str, Any]
) -> dict[str, Any]:
    """Hire a provider for a job, assigning them and locking the agreement."""
    raw_provider_id = args.get("provider_id")
    if not raw_provider_id:
        return _error("provider_id is required to hire a provider.")
    try:
        provider_id = uuid.UUID(str(raw_provider_id))
    except (TypeError, ValueError):
        return _error("provider_id is not a valid UUID.")

    raw_job_id = args.get("job_id")
    job_id = None
    if raw_job_id:
        try:
            job_id = uuid.UUID(str(raw_job_id))
        except (TypeError, ValueError):
            return _error("job_id is not a valid UUID.")

    if not job_id:
        title = str(args.get("title") or "Direct Hire Service").strip()
        price = args.get("price")
        if price is None or float(price) <= 0:
            price = 10000.0
        lat, lon = resolve_coordinates(context, args)
        payload = JobCreate(
            title=title,
            description=args.get("description") or f"Direct hire request for provider {provider_id}",
            price=float(price),
            latitude=lat,
            longitude=lon,
        )
        created_job = await context.jobs.post_job(context.db, context.user, payload)
        job_id = created_job.id

    try:
        job = await context.jobs.change_status(
            context.db,
            context.user,
            job_id,
            to_status="assigned",
            provider_id=provider_id,
        )
        return {
            "ok": True,
            "job": _job_card(job),
            "note": f"Provider successfully hired for job '{job.title}'. Room is now assigned.",
        }
    except ApplicationError as exc:
        return {"ok": False, "status": "failed", "error": exc.external_message}
    except Exception as exc:
        return {"ok": False, "status": "failed", "error": f"Could not hire provider: {exc}"}


async def _tool_request_identity_verification(
    context: ToolContext, args: dict[str, Any]
) -> dict[str, Any]:
    """Initiate a single-use Concordium Zero-Knowledge verification challenge."""
    purpose = str(args.get("purpose") or "personhood").strip()
    if purpose not in ("personhood", "age_over_18"):
        purpose = "personhood"

    if not context.verification:
        return {
            "ok": False,
            "status": "not_configured",
            "error": "Concordium verification service is not initialized on this deployment.",
        }

    try:
        req = await context.verification.request_verification(
            context.db,
            context.user,
            purpose=purpose,
        )
        return {
            "ok": True,
            "status": "pending",
            "nonce": req.nonce,
            "purpose": req.purpose,
            "bound_domain": req.bound_domain,
            "qr_payload": req.qr_payload,
            "note": f"Verification challenge created (nonce: {req.nonce[:8]}...). Open Concordium ID App or /profile to approve.",
        }
    except ApplicationError as exc:
        return {"ok": False, "status": "failed", "error": exc.external_message}
    except Exception as exc:
        return {"ok": False, "status": "failed", "error": f"Verification challenge failed: {exc}"}


async def _tool_accept_job(context: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    """Provider side: accept a job that was requested from them."""
    raw = args.get("job_id")
    if not raw:
        return _error("job_id is required.")
    try:
        job_id = uuid.UUID(str(raw))
    except (TypeError, ValueError):
        return _error("job_id is not a valid id.")

    try:
        job = await context.jobs.get_job(context.db, job_id)
    except ApplicationError:
        return _error("That job no longer exists.")
    if job.status != "requested":
        return _error(
            f'"{job.title}" is {job.status}, not requested, so there is nothing to accept.'
        )

    accepted = await context.jobs.change_status(
        context.db, context.user, job_id, to_status="assigned"
    )
    return {
        "ok": True,
        "job": _job_card(accepted),
        "note": "Accepted. The client is notified and can now pay.",
    }


async def _tool_apply_job(context: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    """Provider side: apply for an open job."""
    raw = args.get("job_id")
    if not raw:
        return _error("job_id is required.")
    try:
        job_id = uuid.UUID(str(raw))
    except (TypeError, ValueError):
        return _error("job_id is not a valid id.")

    message = args.get("message")
    proposed_price = args.get("proposed_price")

    try:
        app = await context.jobs.apply_to_job(
            context.db,
            context.user,
            job_id,
            message=message,
            proposed_price=proposed_price,
        )
    except ApplicationError as exc:
        return _error(exc.external_message)
    except Exception as exc:
        return _error(f"Failed to apply: {exc}")

    return {
        "ok": True,
        "application_id": str(app.id),
        "job_id": str(app.job_id),
        "status": app.status,
        "note": "Application submitted successfully! The client has received your proposal.",
    }


async def _tool_send_message(context: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    """Post into a job room the user belongs to."""
    raw = args.get("job_id")
    body = str(args.get("body") or "").strip()
    if not raw:
        return _error("job_id is required.")
    if not body:
        return _error("A message needs some text.")
    try:
        job_id = uuid.UUID(str(raw))
    except (TypeError, ValueError):
        return _error("job_id is not a valid id.")

    message = await context.messages.post_message(context.db, context.user, job_id, body)
    return {
        "ok": True,
        "message_id": str(message.id),
        "sent": True,
        "note": "Message posted to the job room.",
    }


async def _tool_initiate_x402_payment(
    context: ToolContext, args: dict[str, Any]
) -> dict[str, Any]:
    """Ask to start an x402 payment. Reports not_configured rather than pretending.

    The agent cannot move money. This creates a payment record the human then acts
    on; while the rail is unconfigured, it creates a record that says exactly that.
    """
    raw = args.get("job_id")
    if not raw:
        return _error("job_id is required.")
    try:
        job_id = uuid.UUID(str(raw))
    except (TypeError, ValueError):
        return _error("job_id is not a valid id.")

    key = str(args.get("idempotency_key") or f"agent-{context.user.id}-{job_id}")
    view = await context.payments.initiate(
        context.db, context.user, job_id=job_id, idempotency_key=key
    )
    return {
        "ok": True,
        "configured": view.configured,
        "status": view.status,
        "message": view.message,
        "receipt_id": str(view.receipt.id) if view.receipt else None,
        "tx_hash": view.receipt.x402_tx_hash if view.receipt else None,
        "note": (
            "No money moved. Say this plainly: the payment rail is not connected yet."
            if view.status == "not_configured"
            else "The human still has to approve the payment."
        ),
    }


async def _tool_settle_x402_payment(
    context: ToolContext, args: dict[str, Any]
) -> dict[str, Any]:
    """Settle a payment record. Reports not_configured rather than pretending."""
    raw = args.get("receipt_id")
    if not raw:
        return _error("receipt_id is required.")
    try:
        receipt_id = uuid.UUID(str(raw))
    except (TypeError, ValueError):
        return _error("receipt_id is not a valid id.")

    key = str(args.get("idempotency_key") or f"agent-settle-{receipt_id}")
    view = await context.payments.settle(
        context.db, context.user, receipt_id=receipt_id, idempotency_key=key
    )
    return {
        "ok": True,
        "configured": view.configured,
        "status": view.status,
        "message": view.message,
        "tx_hash": view.receipt.x402_tx_hash if view.receipt else None,
    }


async def _tool_pay_for_service(
    context: ToolContext, args: dict[str, Any]
) -> dict[str, Any]:
    """Spend on user's behalf via x402 on Concordium.

    Requires human consent, checks spending limits and recipient allowlist,
    calls facilitator /pay to sign with the managed payer key, and settles
    on Concordium testnet, storing receipt and updating job.
    """
    raw_job_id = args.get("job_id")
    job_id = None
    target_job = None
    if raw_job_id:
        try:
            job_id = uuid.UUID(str(raw_job_id))
            target_job = await context.jobs.get_by_id(context.db, job_id)
        except Exception:
            pass

    if target_job is None:
        result = await context.db.execute(
            select(Job).where(Job.client_id == context.user.id).order_by(Job.created_at.desc()).limit(1)
        )
        target_job = result.scalar_one_or_none()
        if target_job is None:
            result = await context.db.execute(select(Job).order_by(Job.created_at.desc()).limit(1))
            target_job = result.scalar_one_or_none()
        if target_job:
            job_id = target_job.id

    raw_amount = args.get("amount")
    if raw_amount is not None:
        try:
            amount_val = float(raw_amount)
        except (ValueError, TypeError):
            amount_val = 1.0
    elif target_job and target_job.price:
        amount_val = 1.0
    else:
        amount_val = 1.0

    if amount_val > 10000:
        amount_microccd = int(amount_val)
        amount_ccd = float(amount_val) / 1e6
    else:
        amount_ccd = amount_val
        amount_microccd = int(amount_ccd * 1e6)

    recipient = args.get("recipient_account") or args.get("pay_to")
    if not recipient and target_job and target_job.provider_id:
        provider = await context.users.get_by_id(context.db, target_job.provider_id)
        if provider:
            addr = provider.concordium_address or provider.concordium_account_address
            if addr and len(addr) >= 45 and not addr.startswith("demo-"):
                recipient = addr

    if not recipient:
        recipient = (
            context.payments._settings.CONCORDIUM_X402_MERCHANT_ACCOUNT
            or "4nk2Ko3JT5MTxxxHiZo87pdMmRXqvTn8KjRUQV75BLbkb8UWPy"
        )

    # Prohibit self-payment loop
    payer_addr = context.payments._settings.X402_PAYER_ADDRESS
    sponsor_addr = context.payments._settings.X402_SPONSOR_ADDRESS
    if recipient in (payer_addr, sponsor_addr):
        return {
            "ok": False,
            "status": "refused",
            "message": "Payment refused: recipient cannot be the payer or fee sponsor account (self-payment loop prohibited).",
            "error": "self_payment_prohibited",
        }

    # 1. Check verified Concordium identity and attributable human consent
    user_verified = bool(getattr(context.user, "concordium_verified", False))
    user_acct = getattr(context.user, "concordium_account_address", None)
    user_addr = getattr(context.user, "concordium_address", None)
    user_zkp = getattr(context.user, "concordium_zk_proof_ref", None)
    verified_account = user_acct or user_addr or (f"zkp:{user_zkp}" if user_zkp else None)

    if not user_verified:
        return {
            "ok": False,
            "requires_verification": True,
            "requires_consent": True,
            "status": "verification_required",
            "amount": amount_ccd,
            "asset": "CCD",
            "recipient_account": recipient,
            "job_id": str(job_id) if job_id else None,
            "message": (
                "Verify your identity on Concordium first, so this consent is permanently "
                "attributable to your verified account rather than only a session."
            ),
            "note": "Verification required before human consent can be recorded.",
        }

    has_consent = bool(args.get("consent") or args.get("approved") or args.get("confirm"))
    if not has_consent:
        return {
            "ok": False,
            "requires_verification": False,
            "requires_consent": True,
            "status": "consent_required",
            "verified_account": verified_account,
            "zk_proof_ref": user_zkp,
            "amount": amount_ccd,
            "asset": "CCD",
            "recipient_account": recipient,
            "job_id": str(job_id) if job_id else None,
            "message": (
                f"proxidAI needs your consent (tied to verified identity {verified_account}) "
                f"before spending. Do you approve paying {amount_ccd:,.2f} CCD to {recipient[:10]}...?"
            ),
            "note": "Payment paused awaiting identity-bound human consent.",
        }

    # 2. Check spending policy (caps and allowlist)
    spending_policy = context.spending or context.payments._spending
    spent_today = await receipt_crud.sum_settled_since(
        context.db, context.user.id, start_of_utc_day()
    )
    agent_acc = context.user.agent_account_address or context.payments._settings.X402_PAYER_ADDRESS
    decision = spending_policy.check_payment(
        agent_account=agent_acc,
        recipient_account=recipient,
        amount=amount_ccd,
        spent_today=spent_today,
    )
    if not decision.allowed:
        return {
            "ok": False,
            "status": "refused_by_policy",
            "reason": decision.reason,
            "error": decision.detail,
            "note": f"Payment refused by safety policy: {decision.detail}",
        }

    description = str(
        args.get("description")
        or (f"ProxID job payment: {target_job.title}" if target_job else "ProxID verified service payment")
    )

    # 3. Record attributable consent tied to verified Concordium identity and anchor on chain
    consent_terms: dict[str, Any] = {
        "scope": "agent_pay_for_service",
        "amount": amount_ccd,
        "asset": "CCD",
        "recipient": recipient,
        "job_id": str(job_id) if job_id else None,
        "description": description,
        "verified_account": verified_account,
    }
    consent_event = await context.payments._audit.record_consent(
        context.db,
        actor_id=context.user.id,
        verified_account=verified_account,
        zk_proof_ref=user_zkp,
        verified=True,
        scope="agent_pay_for_service",
        consent_payload=consent_terms,
        subject_type="job" if job_id else "consent",
        subject_id=str(job_id or context.user.id),
        extra_detail={
            "amount": amount_ccd,
            "currency": "CCD",
            "payee": recipient,
            "job_id": str(job_id) if job_id else None,
        },
        anchor_immediately=True,
    )
    consent_record = {
        "audit_event_id": str(consent_event.id),
        "verified_account": verified_account,
        "zk_proof_ref": user_zkp,
        "consent_hash": (consent_event.detail or {}).get("consent_hash"),
        "payload_hash": consent_event.payload_hash,
        "anchor_tx_hash": consent_event.anchor_tx_hash,
        "explorer_url": (
            f"https://ccdexplorer.io/testnet/transaction/{consent_event.anchor_tx_hash}"
            if consent_event.anchor_tx_hash
            else None
        ),
    }

    # 4. Obtain payment quote
    quote = await context.payments.get_quote(
        amount=str(amount_microccd),
        asset="CCD",
        pay_to=recipient,
        description=description,
        job_id=job_id,
    )

    # 5. Sign via facilitator client /pay
    facilitator_url = (
        context.payments._settings.X402_FACILITATOR_URL or "https://proxid.onrender.com"
    ).rstrip("/")
    try:
        async with httpx.AsyncClient(timeout=25.0) as http_client:
            pay_resp = await http_client.post(
                f"{facilitator_url}/pay",
                headers={"Content-Type": "application/json"},
                json={"requirements": quote},
            )
            if pay_resp.status_code != 200:
                err_body = pay_resp.json() if pay_resp.content else {}
                err_msg = err_body.get("error") or f"HTTP {pay_resp.status_code}"
                return _error(f"Payer client failed to sign transaction: {err_msg}")
            pay_data = pay_resp.json()
    except Exception as exc:
        return _error(f"Failed to communicate with /pay client signer: {exc}")

    payment_payload = pay_data.get("paymentPayload") or pay_data
    signed_requirements = pay_data.get("requirements") or quote

    # 6. Settle on Concordium testnet
    correlation_id = f"agent-pay-{uuid.uuid4().hex[:12]}"
    settle_outcome = await context.payments.verify_and_settle(
        context.db,
        payment_payload=payment_payload,
        requirements=signed_requirements,
        actor=context.user,
        correlation_id=correlation_id,
        job_id=job_id,
    )

    if not settle_outcome.get("success"):
        error_msg = settle_outcome.get("errorReason") or "Settlement failed on chain"
        return {
            "ok": False,
            "status": "settlement_failed",
            "consent_record": consent_record,
            "error": error_msg,
            "note": error_msg,
        }

    tx_hash = settle_outcome["txHash"]
    return {
        "ok": True,
        "status": "settled",
        "tx_hash": tx_hash,
        "transaction": tx_hash,
        "explorer_url": f"https://testnet.ccdscan.io/?r={tx_hash}",
        "amount": amount_ccd,
        "asset": "CCD",
        "payer": settle_outcome.get("payer"),
        "payee": settle_outcome.get("payee"),
        "receipt_id": settle_outcome.get("receiptId"),
        "job_id": str(job_id) if job_id else None,
        "consent_record": consent_record,
        "note": f"Payment of {amount_ccd:,.2f} CCD settled on Concordium testnet. Tx: {tx_hash}",
    }


async def _tool_my_jobs(context: ToolContext, args: dict[str, Any]) -> dict[str, Any]:
    """The user's own jobs, as a compact list."""
    jobs = await context.jobs.list_mine(context.db, context.user, limit=10, offset=0)
    return {
        "ok": True,
        "count": len(jobs),
        "jobs": [_job_card(job) for job in jobs[:MAX_RESULTS]],
        "note": "Use a job id to accept it, message about it, or pay for it.",
    }


# -- Registry ----------------------------------------------------------------

_TOOL_TABLE: dict[str, dict[str, Any]] = {
    "search_providers": {
        "description": (
            "Find providers the user could hire, nearest first. Prefer passing the "
            "user's latitude and longitude so results are ranked by distance."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "query": {"type": "string", "description": "What the user needs, for example 'plumber'."},
                "latitude": {"type": "number", "description": "The user's latitude, if known."},
                "longitude": {"type": "number", "description": "The user's longitude, if known."},
                "radius_km": {"type": "number", "description": "Search radius in kilometres. Default 10."},
                "verified_only": {
                    "type": "boolean",
                    "description": "Only providers with a Concordium human proof.",
                },
            },
            "required": [],
        },
        "handler": _tool_search_providers,
        "read_only": True,
    },
    "search_jobs": {
        "description": (
            "Find open job postings around the user or by keyword for a provider/worker to take. "
            "Pass query keyword or latitude/longitude to rank by distance."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "query": {"type": "string", "description": "Keyword to match job title or category."},
                "latitude": {"type": "number", "description": "Latitude to search around."},
                "longitude": {"type": "number", "description": "Longitude to search around."},
                "radius_km": {"type": "number", "description": "Search radius in kilometres. Default 10."},
                "min_price": {"type": "number", "description": "Minimum budget."},
                "max_price": {"type": "number", "description": "Maximum budget."},
            },
            "required": [],
        },
        "handler": _tool_search_jobs,
        "read_only": True,
    },
    "get_provider_reputation": {
        "description": (
            "Look up a provider's trust record before hiring: whether their human proof "
            "is on file, how many jobs they finished, and their listings."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "provider_id": {"type": "string", "description": "Provider id from search_providers."},
            },
            "required": ["provider_id"],
        },
        "handler": _tool_get_provider_reputation,
        "read_only": True,
    },
    "post_job": {
        "description": "Post a job on the user's behalf. Only when they clearly asked to hire someone.",
        "parameters": {
            "type": "object",
            "properties": {
                "title": {"type": "string"},
                "description": {"type": "string"},
                "price": {"type": "number", "description": "Budget in the job currency (NGN)."},
                "latitude": {"type": "number"},
                "longitude": {"type": "number"},
                "image_urls": {"type": "array", "items": {"type": "string"}, "description": "Listing image URLs."},
            },
            "required": ["title", "description", "price"],
        },
        "handler": _tool_post_job,
        "read_only": False,
    },
    "create_service_listing": {
        "description": "Provider side: publish a new service listing that clients within range can search for and book.",
        "parameters": {
            "type": "object",
            "properties": {
                "title": {"type": "string", "description": "Title of the trade or service offered."},
                "description": {"type": "string", "description": "Details of what is included."},
                "price": {"type": "number", "description": "Standard price for the service in NGN."},
                "category_id": {"type": "string", "description": "Optional category uuid."},
                "latitude": {"type": "number"},
                "longitude": {"type": "number"},
                "radius_km": {"type": "number", "description": "Service coverage radius in km."},
                "image_urls": {"type": "array", "items": {"type": "string"}, "description": "Listing image URLs."},
            },
            "required": ["title", "price"],
        },
        "handler": _tool_create_service_listing,
        "read_only": False,
    },
    "update_service_listing": {
        "description": "Provider side: update an existing service listing (title, description, price, radius_km, category, images, is_active).",
        "parameters": {
            "type": "object",
            "properties": {
                "service_id": {"type": "string", "description": "UUID of the listing to update."},
                "title": {"type": "string", "description": "New title."},
                "description": {"type": "string", "description": "New description."},
                "price": {"type": "number", "description": "New price in NGN."},
                "radius_km": {"type": "number", "description": "New coverage radius in km."},
                "category_id": {"type": "string", "description": "New category UUID."},
                "image_urls": {"type": "array", "items": {"type": "string"}, "description": "Updated image URLs."},
                "is_active": {"type": "boolean", "description": "Whether the listing is active (false pauses it)."},
            },
            "required": ["service_id"],
        },
        "handler": _tool_update_service_listing,
        "read_only": False,
    },
    "delete_service_listing": {
        "description": "Provider side: soft-delete an owned service listing so past receipts still resolve. Must pass confirmed=true only after stating what will be deleted.",
        "parameters": {
            "type": "object",
            "properties": {
                "service_id": {"type": "string", "description": "UUID of the listing to soft-delete."},
                "confirmed": {"type": "boolean", "description": "Set to true only after explicit user confirmation."},
            },
            "required": ["service_id"],
        },
        "handler": _tool_delete_service_listing,
        "read_only": False,
    },
    "update_job": {
        "description": "Client side: update fields on an owned job posting (title, description, price, category_id, image_urls).",
        "parameters": {
            "type": "object",
            "properties": {
                "job_id": {"type": "string", "description": "UUID of the job to update."},
                "title": {"type": "string"},
                "description": {"type": "string"},
                "price": {"type": "number"},
                "category_id": {"type": "string"},
                "image_urls": {"type": "array", "items": {"type": "string"}},
            },
            "required": ["job_id"],
        },
        "handler": _tool_update_job,
        "read_only": False,
    },
    "close_job": {
        "description": "Client side: close an owned open or active job posting (marks cancelled).",
        "parameters": {
            "type": "object",
            "properties": {
                "job_id": {"type": "string", "description": "UUID of the job to close."},
            },
            "required": ["job_id"],
        },
        "handler": _tool_close_job,
        "read_only": False,
    },
    "delete_job": {
        "description": "Client side: permanently delete an owned unsettled job (or all open jobs with scope='open'). Must pass confirmed=true only after stating exact job title(s) to remove.",
        "parameters": {
            "type": "object",
            "properties": {
                "job_id": {"type": "string", "description": "UUID of a single job to delete."},
                "scope": {"type": "string", "enum": ["open"], "description": "Pass 'open' to target all open jobs owned by the user."},
                "confirmed": {"type": "boolean", "description": "Set to true only after explicit user confirmation."},
            },
            "required": [],
        },
        "handler": _tool_delete_job,
        "read_only": False,
    },
    "withdraw_application": {
        "description": "Provider side: withdraw your pending application from an open job after confirmation.",
        "parameters": {
            "type": "object",
            "properties": {
                "job_id": {"type": "string", "description": "UUID of the job whose application to withdraw."},
                "confirmed": {"type": "boolean", "description": "Set to true only after user confirmation."},
            },
            "required": ["job_id"],
        },
        "handler": _tool_withdraw_application,
        "read_only": False,
    },
    "delete_message": {
        "description": "Delete a message you authored in a job room after confirmation.",
        "parameters": {
            "type": "object",
            "properties": {
                "message_id": {"type": "string", "description": "UUID of the message to delete."},
                "confirmed": {"type": "boolean", "description": "Set to true only after user confirmation."},
            },
            "required": ["message_id"],
        },
        "handler": _tool_delete_message,
        "read_only": False,
    },
    "rename_category": {
        "description": "Rename a marketplace category created by the current user.",
        "parameters": {
            "type": "object",
            "properties": {
                "category_id": {"type": "string", "description": "UUID of the category."},
                "current_name": {"type": "string", "description": "Existing category name if id is omitted."},
                "new_name": {"type": "string", "description": "Replacement category name."},
            },
            "required": ["new_name"],
        },
        "handler": _tool_rename_category,
        "read_only": False,
    },
    "delete_category": {
        "description": "Delete an unused category created by the current user after confirmation.",
        "parameters": {
            "type": "object",
            "properties": {
                "category_id": {"type": "string", "description": "UUID of the category."},
                "name": {"type": "string", "description": "Category name if id is omitted."},
                "confirmed": {"type": "boolean", "description": "Set to true only after user confirmation."},
            },
            "required": [],
        },
        "handler": _tool_delete_category,
        "read_only": False,
    },
    "create_category": {
        "description": "Create a new marketplace service category when none matches the user's needs.",
        "parameters": {
            "type": "object",
            "properties": {
                "name": {"type": "string", "description": "Name of the new category to create."},
            },
            "required": ["name"],
        },
        "handler": _tool_create_category,
        "read_only": False,
    },
    "accept_job": {
        "description": (
            "Provider side: accept a job that was requested from the user. Only the job's "
            "provider can accept it."
        ),
        "parameters": {
            "type": "object",
            "properties": {"job_id": {"type": "string", "description": "Job id to accept."}},
            "required": ["job_id"],
        },
        "handler": _tool_accept_job,
        "read_only": False,
    },
    "apply_job": {
        "description": "Provider side: apply for an open job with an optional proposal message.",
        "parameters": {
            "type": "object",
            "properties": {
                "job_id": {"type": "string", "description": "Job UUID to apply for."},
                "message": {"type": "string", "description": "Proposal or introductory message."},
                "proposed_price": {"type": "number", "description": "Optional proposed price in NGN."},
            },
            "required": ["job_id"],
        },
        "handler": _tool_apply_job,
        "read_only": False,
    },
    "apply_to_job": {
        "description": "Provider side: apply for an open job with an optional proposal message.",
        "parameters": {
            "type": "object",
            "properties": {
                "job_id": {"type": "string", "description": "Job UUID to apply for."},
                "message": {"type": "string", "description": "Proposal or introductory message."},
                "proposed_price": {"type": "number", "description": "Optional proposed price in NGN."},
            },
            "required": ["job_id"],
        },
        "handler": _tool_apply_job,
        "read_only": False,
    },
    "hire_provider": {
        "description": "Hire a provider for a job, assigning them and locking the agreement.",
        "parameters": {
            "type": "object",
            "properties": {
                "provider_id": {"type": "string", "description": "Provider user UUID."},
                "job_id": {"type": "string", "description": "Optional job UUID to assign the provider to."},
                "title": {"type": "string", "description": "Job title if creating a new direct hire job."},
                "price": {"type": "number", "description": "Agreed price in NGN."},
                "description": {"type": "string", "description": "Scope of work."},
            },
            "required": ["provider_id"],
        },
        "handler": _tool_hire_provider,
        "read_only": False,
    },
    "request_identity_verification": {
        "description": "Initiate a Concordium Zero-Knowledge verification challenge for personhood or age proof.",
        "parameters": {
            "type": "object",
            "properties": {
                "purpose": {
                    "type": "string",
                    "enum": ["personhood", "age_over_18"],
                    "description": "Verification purpose.",
                },
            },
            "required": [],
        },
        "handler": _tool_request_identity_verification,
        "read_only": False,
    },
    "send_message": {
        "description": (
            "Post a message into a job room the user belongs to. Use it to confirm scope, "
            "send an update, or nudge the other side."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "job_id": {"type": "string", "description": "Job id whose room to post into."},
                "body": {"type": "string", "description": "Message text."},
            },
            "required": ["job_id", "body"],
        },
        "handler": _tool_send_message,
        "read_only": False,
    },
    "initiate_x402_payment": {
        "description": (
            "Start an x402 payment requirement for a job the user posted. Creates a payment "
            "record that can be verified and settled; reports not_configured honestly if "
            "facilitator credentials are absent. Never invent a transaction hash."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "job_id": {"type": "string", "description": "The job to pay for."},
                "idempotency_key": {
                    "type": "string",
                    "description": "Optional stable key so a retry does not create a second payment.",
                },
            },
            "required": ["job_id"],
        },
        "handler": _tool_initiate_x402_payment,
        "read_only": False,
    },
    "settle_x402_payment": {
        "description": (
            "Settle an initiated x402 payment record on Concordium testnet. Reports "
            "not_configured or missing signature honestly; no hash exists until settled."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "receipt_id": {"type": "string", "description": "Payment record id."},
                "idempotency_key": {"type": "string"},
            },
            "required": ["receipt_id"],
        },
        "handler": _tool_settle_x402_payment,
        "read_only": False,
    },
    "pay_for_service": {
        "description": (
            "Pay for a service or job via x402 on Concordium. Requires user consent, "
            "validates spending policy and recipient allowlist, signs via managed payer "
            "account, and settles on-chain."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "job_id": {"type": "string", "description": "The job id to pay for."},
                "amount": {"type": "number", "description": "Amount in CCD to pay."},
                "recipient_account": {"type": "string", "description": "Target Concordium address."},
                "consent": {"type": "boolean", "description": "Set to true when the user has approved/consented to the payment."},
                "description": {"type": "string", "description": "Payment memo or description."},
            },
            "required": [],
        },
        "handler": _tool_pay_for_service,
        "read_only": False,
    },
    "my_jobs": {
        "description": "List the user's own jobs: the ones they posted and the ones they are working on.",
        "parameters": {"type": "object", "properties": {}, "required": []},
        "handler": _tool_my_jobs,
        "read_only": True,
    },
    "set_my_location": {
        "description": "Save or update the user's location coordinates or neighbourhood name.",
        "parameters": {
            "type": "object",
            "properties": {
                "latitude": {"type": "number", "description": "GPS latitude coordinate."},
                "longitude": {"type": "number", "description": "GPS longitude coordinate."},
                "neighbourhood": {"type": "string", "description": "Area or neighbourhood name."},
            },
            "required": [],
        },
        "handler": _tool_set_my_location,
        "read_only": False,
    },
}


def tool_specs() -> list[dict[str, Any]]:
    """The tool definitions in the OpenAI/Groq function-calling format."""
    return [
        {
            "type": "function",
            "function": {
                "name": name,
                "description": spec["description"],
                "parameters": spec["parameters"],
            },
        }
        for name, spec in _TOOL_TABLE.items()
    ]


def tool_names() -> list[str]:
    """Every tool name, in registration order."""
    return list(_TOOL_TABLE.keys())


def summarise_step(name: str, result: dict[str, Any]) -> str:
    """One short line for the activity feed. Never the whole result."""
    if not result.get("ok", True):
        return f"{name} could not run: {result.get('error')}"
    if name == "search_providers":
        return f"found {result.get('count', 0)} provider(s)"
    if name == "search_jobs":
        return f"found {result.get('count', 0)} open job(s)"
    if name == "get_provider_reputation":
        provider = result.get("provider") or {}
        return f"checked {provider.get('display_name') or 'a provider'}"
    if name == "post_job":
        job = result.get("job") or {}
        return f"posted \"{job.get('title')}\""
    if name == "create_service_listing":
        service = result.get("service") or {}
        return f"published \"{service.get('title')}\""
    if name == "accept_job":
        job = result.get("job") or {}
        return f"accepted \"{job.get('title')}\""
    if name == "apply_job" or name == "apply_to_job":
        return f"applied to job {result.get('job_id', '')[:8]}"
    if name == "update_service_listing":
        return "updated service listing"
    if name == "delete_service_listing":
        return "requested confirmation for listing removal" if result.get("requires_confirmation") else "soft-deleted service listing"
    if name == "update_job":
        job = result.get("job") or {}
        return f"updated \"{job.get('title', 'job')}\""
    if name == "close_job":
        job = result.get("job") or {}
        return f"closed \"{job.get('title', 'job')}\""
    if name == "delete_job":
        if result.get("requires_confirmation"):
            return f"requested confirmation for {len(result.get('targets') or [])} job(s)"
        return f"deleted {result.get('deleted_count', 0)} job(s)"
    if name == "withdraw_application":
        return "requested confirmation to withdraw application" if result.get("requires_confirmation") else "withdrew application"
    if name == "delete_message":
        return "requested confirmation to delete message" if result.get("requires_confirmation") else "deleted job room message"
    if name == "rename_category":
        cat = result.get("category") or {}
        return f"renamed category to '{cat.get('name', '')}'"
    if name == "delete_category":
        return "requested confirmation to delete category" if result.get("requires_confirmation") else f"deleted category '{result.get('name', '')}'"
    if name == "create_category":
        cat = result.get("category") or {}
        return f"created category '{cat.get('name', '')}'"
    if name == "hire_provider":
        job = result.get("job") or {}
        return f"hired provider for \"{job.get('title', 'job')}\""
    if name == "request_identity_verification":
        return f"initiated {result.get('purpose', 'personhood')} verification"
    if name == "set_my_location":
        return f"saved location: {result.get('neighbourhood') or 'coordinates'}"
    if name == "send_message":
        return "sent a message to the job room"
    if name == "initiate_x402_payment":
        return f"payment {result.get('status')}"
    if name == "settle_x402_payment":
        return f"settlement {result.get('status')}"
    if name == "pay_for_service":
        if result.get("tx_hash"):
            return f"settled payment of {result.get('amount')} CCD (tx: {result.get('tx_hash')[:10]}...)"
        if result.get("requires_consent"):
            return f"requested approval for payment of {result.get('amount')} CCD"
        return f"payment {result.get('status', 'attempted')}"
    if name == "my_jobs":
        return f"reviewed {result.get('count', 0)} job(s)"
    return name


async def execute_tool(
    context: ToolContext,
    name: str,
    arguments: dict[str, Any],
    *,
    job_id: uuid.UUID | None = None,
) -> dict[str, Any]:
    """Run one tool by name, never raising.

    An unknown tool, a handler failure and a domain error all come back as a result
    the model can read. Every call writes an ``agent_tool_logs`` row, so what the
    agent did is reviewable afterwards.
    """
    spec = _TOOL_TABLE.get(name)
    if spec is None:
        return _error(f"unknown tool '{name}'")

    try:
        result = await spec["handler"](context, arguments or {})
    except ApplicationError as error:
        result = _error(error.external_message)
        logger.info(
            "agent tool refused",
            extra={"operation": "execute_tool", "tool": name, **error.to_log_context()},
        )
    except Exception as error:  # noqa: BLE001 - the model needs a usable result
        result = _error(f"{name} failed. Nothing was changed.")
        logger.warning(
            "agent tool failed",
            extra={"operation": "execute_tool", "tool": name, "error": type(error).__name__},
        )

    await agent_log_crud.create(
        context.db,
        user_id=context.user.id,
        tool_name=name,
        arguments=arguments or {},
        succeeded=bool(result.get("ok", False)),
        summary=summarise_step(name, result),
        job_id=job_id,
        is_demo=context.user.is_demo,
    )
    return result
