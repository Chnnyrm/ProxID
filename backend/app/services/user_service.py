"""User business rules: profile changes, provider cards, and who may see what.

The important rule in this file is that verification is read, never written, from
a request. A badge is granted by the identity service after a proof exists and by
nothing else.
"""

from __future__ import annotations

import uuid
from dataclasses import dataclass
from decimal import Decimal

from sqlalchemy.ext.asyncio import AsyncSession

from ..core.errors import AuthorizationError, NotFoundError, ValidationError
from ..core.geo import extract_coordinates
from ..crud import category as category_crud
from ..crud import job as job_crud
from ..crud import service as service_crud
from ..crud import user as user_crud
from ..models.user import User
from ..schemas.user import (
    MeOut,
    ProviderOut,
    ProviderServiceOut,
    PublicProfileOut,
    UserOut,
    UserUpdate,
)

#: Radius used when a provider card is built from a coordinate. Ten kilometres is
#: "my neighbourhood" for a hyper-local marketplace.
NEIGHBOURHOOD_RADIUS_KM = 10.0


@dataclass(frozen=True)
class RatingSummary:
    """The star-rating facts a provider card shows."""

    average: float | None
    count: int


def to_user_out(user: User) -> UserOut:
    """The public shape of a person."""
    return UserOut(
        id=user.id,
        display_name=user.display_name,
        username=user.username,
        role=user.role,
        avatar_url=user.avatar_url,
        bio=user.bio,
        neighbourhood=user.neighbourhood,
        concordium_verified=user.concordium_verified,
        concordium_address=getattr(user, "concordium_address", None),
        cis8004_agent_id=user.cis8004_agent_id,
        onboarded=user.onboarded,
        is_demo=user.is_demo,
        created_at=user.created_at,
    )


def to_me_out(user: User) -> MeOut:
    """The signed-in person's own shape, including what only they may see."""
    return MeOut(
        id=user.id,
        display_name=user.display_name,
        username=user.username,
        role=user.role,
        avatar_url=user.avatar_url,
        bio=user.bio,
        neighbourhood=user.neighbourhood,
        concordium_verified=user.concordium_verified,
        concordium_address=getattr(user, "concordium_address", None),
        cis8004_agent_id=user.cis8004_agent_id,
        onboarded=user.onboarded,
        is_demo=user.is_demo,
        created_at=user.created_at,
        email=user.email,
        concordium_account_address=user.concordium_account_address,
        latitude=user.latitude,
        longitude=user.longitude,
    )


class UserService:
    """Reads and writes one person, and enforces object-level access to them."""

    async def get_or_raise(self, db: AsyncSession, user_id: uuid.UUID) -> User:
        """One user, or a NotFoundError that reveals nothing about existence."""
        user = await user_crud.get_by_id(db, user_id)
        if user is None:
            raise NotFoundError(
                f"get_user failed: user_id={user_id} not found (layer=crud)",
                operation="get_user",
                external_message="We could not find that profile. It may have been removed.",
            )
        return user

    async def update_profile(
        self, db: AsyncSession, user: User, payload: UserUpdate
    ) -> User:
        """Apply the fields the person actually sent.

        A coordinate pair is written as a point and as floats together, and a lone
        coordinate is rejected: a half-updated position would rank the person in
        the wrong place.
        """
        if (payload.latitude is None) != (payload.longitude is None):
            raise ValidationError(
                f"update_profile refused: partial coordinates latitude={payload.latitude} "
                f"longitude={payload.longitude} (layer=service)",
                operation="update_profile",
                external_message="Send both a latitude and a longitude, or neither, so we can place you correctly.",
            )

        if payload.latitude is not None and payload.longitude is not None:
            await user_crud.update_location(db, user, payload.latitude, payload.longitude)

        if payload.username is not None:
            clean_username = payload.username.strip().lower()
            existing = await user_crud.get_by_username(db, clean_username)
            if existing is not None and existing.id != user.id:
                raise ValidationError(
                    f"update_profile refused: username={clean_username} already taken (layer=service)",
                    operation="update_profile",
                    external_message="That username is already taken. Please pick another.",
                )
            user.username = clean_username

        for field, value in payload.model_dump(exclude_unset=True).items():
            if field in ("latitude", "longitude", "username"):
                continue
            if value is not None:
                setattr(user, field, value)
        await db.flush()
        return user

    async def update_agent_card_metadata(
        self,
        db: AsyncSession,
        user: User,
        *,
        name: str | None = None,
        description: str | None = None,
        card_url: str | None = None,
    ) -> User:
        """Update editable CIS-8004 agent card metadata owned by this user."""
        if name is not None:
            cleaned_name = name.strip()
            if len(cleaned_name) < 2:
                raise ValidationError(
                    "update_agent_card refused: short name",
                    operation="update_agent_card",
                    external_message="Agent card name must be at least 2 characters.",
                )
            user.agent_name = cleaned_name
        if description is not None:
            cleaned_desc = description.strip()
            if len(cleaned_desc) < 4:
                raise ValidationError(
                    "update_agent_card refused: short description",
                    operation="update_agent_card",
                    external_message="Agent card description must be at least 4 characters.",
                )
            user.agent_description = cleaned_desc
        if card_url is not None:
            user.agent_card_url = card_url.strip() or None
        await db.flush()
        return user

    async def get_public_profile(
        self, db: AsyncSession, username: str
    ) -> PublicProfileOut:
        """The unauthenticated public portfolio for /u/:username."""
        user = await user_crud.get_by_username(db, username)
        if user is None:
            raise NotFoundError(
                f"get_public_profile failed: username={username} not found (layer=service)",
                operation="get_public_profile",
                external_message="We could not find that user profile. It may have been removed or does not exist.",
            )
        listings = await service_crud.list_by_provider(db, user.id, limit=20)
        category_ids = [l.category_id for l in listings if l.category_id is not None]
        names = await category_crud.names_by_ids(db, category_ids)
        completed = await job_crud.count_completed_for_provider(db, user.id)
        vouches = completed if user.concordium_verified else 0
        return PublicProfileOut(
            id=user.id,
            display_name=user.display_name,
            username=user.username or username,
            avatar_url=user.avatar_url,
            bio=user.bio,
            neighbourhood=user.neighbourhood,
            concordium_verified=user.concordium_verified,
            concordium_address=getattr(user, "concordium_address", None),
            completed_jobs=completed,
            vouches_count=vouches,
            average_rating=None,
            member_since=user.created_at,
            services=[
                ProviderServiceOut(
                    id=l.id,
                    title=l.title,
                    price=float(l.price),
                    category_name=names.get(l.category_id) if l.category_id else None,
                    image_url=l.image_url,
                )
                for l in listings
            ],
        )

    def require_self(self, actor: User, subject_id: uuid.UUID) -> None:
        """Deny access to anyone else's private profile."""
        if actor.id != subject_id:
            raise AuthorizationError(
                f"read_private_profile denied: actor={actor.id} subject={subject_id} (layer=service)",
                operation="read_private_profile",
                external_message="You can only view your own account details.",
            )

    async def build_provider_cards(
        self,
        db: AsyncSession,
        providers: list[tuple[User, float]],
        *,
        include_services: bool = True,
    ) -> list[ProviderOut]:
        """Turn ``(user, distance_metres)`` pairs into provider cards.

        Listings are fetched one provider at a time on purpose: the number of
        providers on a page is bounded, each fetch is a small indexed query, and
        the alternative is a join whose pagination would duplicate provider rows.
        """
        cards: list[ProviderOut] = []
        for provider, distance_metres in providers:
            listings = (
                await service_crud.list_by_provider(db, provider.id, limit=5)
                if include_services
                else []
            )
            category_ids = [
                listing.category_id for listing in listings if listing.category_id is not None
            ]
            names = await category_crud.names_by_ids(db, category_ids)
            completed = await job_crud.count_completed_for_provider(db, provider.id)
            lat, lon = provider.latitude, provider.longitude
            if lat is None or lon is None:
                lat, lon = extract_coordinates(provider.last_location)
            cards.append(
                ProviderOut(
                    **to_user_out(provider).model_dump(),
                    distance_km=round(distance_metres / 1000.0, 2),
                    latitude=lat,
                    longitude=lon,
                    completed_jobs=completed,
                    average_rating=None,
                    rating_count=0,
                    services=[
                        ProviderServiceOut(
                            id=listing.id,
                            title=listing.title,
                            price=float(listing.price),
                            category_name=names.get(listing.category_id)
                            if listing.category_id
                            else None,
                            image_url=listing.image_url,
                        )
                        for listing in listings
                    ],
                )
            )
        return cards

    async def list_nearby_providers(
        self,
        db: AsyncSession,
        *,
        latitude: float,
        longitude: float,
        radius_km: float,
        verified_only: bool,
        limit: int,
        offset: int,
    ) -> list[ProviderOut]:
        """Providers around a point, nearest first, verified ones included honestly."""
        providers = await user_crud.list_providers_near(
            db,
            latitude,
            longitude,
            radius_km,
            require_verified=verified_only,
            limit=limit,
            offset=offset,
        )
        return await self.build_provider_cards(db, providers)

    async def search_providers(
        self, db: AsyncSession, query: str, *, limit: int, offset: int
    ) -> list[ProviderOut]:
        """Providers matching a free-text query, most relevant first."""
        providers = await user_crud.list_providers_by_text(db, query, limit=limit, offset=offset)
        return await self.build_provider_cards(db, [(user, 0.0) for user in providers])


def money(value: Decimal | float | int | None) -> float:
    """A money column as the float the wire format carries.

    The database stores an exact Decimal; the transport speaks a number. The
    conversion happens once, here, rather than in every caller.
    """
    return float(value) if value is not None else 0.0
