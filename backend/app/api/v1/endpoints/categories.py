"""Category routes."""

from __future__ import annotations

import uuid

from fastapi import APIRouter, Depends, status
from sqlalchemy.ext.asyncio import AsyncSession

from ....core.container import Container
from ....schemas.category import CategoryCreate, CategoryOut, CategoryUpdate
from ...deps import CurrentUser, get_container, get_current_user, get_db

router = APIRouter()


@router.get("", response_model=list[CategoryOut])
async def list_categories(
    db: AsyncSession = Depends(get_db),
    container: Container = Depends(get_container),
) -> list[CategoryOut]:
    """Every category, for a picker or a filter."""
    return await container.categories.list_categories(db)


@router.post("", response_model=CategoryOut, status_code=status.HTTP_201_CREATED)
async def create_category(
    payload: CategoryCreate,
    db: AsyncSession = Depends(get_db),
    container: Container = Depends(get_container),
    current_user: CurrentUser = Depends(get_current_user),
) -> CategoryOut:
    """Create a new marketplace category for authenticated users."""
    return await container.categories.create_category(
        db, payload, actor=current_user
    )


@router.patch("/{category_id}", response_model=CategoryOut)
async def rename_category(
    category_id: uuid.UUID,
    payload: CategoryUpdate,
    db: AsyncSession = Depends(get_db),
    container: Container = Depends(get_container),
    current_user: CurrentUser = Depends(get_current_user),
) -> CategoryOut:
    """Rename a category created by the caller."""
    return await container.categories.rename_category(db, current_user, category_id, payload)


@router.delete("/{category_id}")
async def delete_category(
    category_id: uuid.UUID,
    db: AsyncSession = Depends(get_db),
    container: Container = Depends(get_container),
    current_user: CurrentUser = Depends(get_current_user),
) -> dict[str, str]:
    """Delete an unused category created by the caller."""
    return await container.categories.delete_category(db, current_user, category_id)
