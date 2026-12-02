"""Category business rules: read and manage the vocabulary the marketplace shares."""

from __future__ import annotations

import re
import uuid

from sqlalchemy.ext.asyncio import AsyncSession

from ..core.errors import AuthorizationError, ConflictError, NotFoundError, ValidationError
from ..crud import category as category_crud
from ..models.category import Category
from ..models.user import User
from ..schemas.category import CategoryCreate, CategoryOut, CategoryUpdate


def slugify(text: str) -> str:
    text = text.lower().strip()
    text = re.sub(r"[^\w\s-]", "", text)
    text = re.sub(r"[\s_-]+", "-", text)
    return text.strip("-")


class CategoryService:
    """Reads and creates categories."""

    async def list_categories(self, db: AsyncSession) -> list[CategoryOut]:
        """Every category, alphabetically.

        A bounded lookup table, so no pagination. The service exists rather than the
        router reading the crud layer, so the transport layer keeps its one job.
        """
        categories = await category_crud.list_all(db)
        return [CategoryOut.model_validate(category) for category in categories]

    async def create_category(
        self,
        db: AsyncSession,
        name_or_payload: str | CategoryCreate,
        user_id: uuid.UUID | None = None,
        actor: User | None = None,
        description: str | None = None,
    ) -> CategoryOut:
        """Create a new marketplace category with uniqueness and slug rules."""
        if isinstance(name_or_payload, CategoryCreate):
            name = name_or_payload.name
            desc = name_or_payload.description
        else:
            name = name_or_payload
            desc = description

        creator_id = actor.id if actor else user_id

        clean_name = (name or "").strip()
        if not clean_name:
            raise ValidationError(
                "create_category refused: whitespace-only or empty name",
                operation="create_category",
                external_message="Provide a valid category name.",
            )

        existing = await category_crud.get_by_name(db, clean_name)
        if existing is not None:
            raise ConflictError(
                f"create_category conflict: category '{clean_name}' already exists (id={existing.id})",
                operation="create_category",
                external_message=f"Category '{existing.name}' already exists.",
            )

        slug = slugify(clean_name)
        if not slug:
            slug = f"cat-{uuid.uuid4().hex[:8]}"

        existing_slug = await category_crud.get_by_slug(db, slug)
        if existing_slug is not None:
            slug = f"{slug}-{uuid.uuid4().hex[:6]}"

        category = await category_crud.create(
            db,
            name=clean_name,
            slug=slug,
            description=desc,
            created_by_id=creator_id,
        )
        return CategoryOut.model_validate(category)

    async def rename_category(
        self,
        db: AsyncSession,
        actor: User,
        category_id: uuid.UUID,
        payload: CategoryUpdate | str,
    ) -> CategoryOut:
        """Rename a category created by the caller."""
        category = await category_crud.get_by_id(db, category_id)
        if category is None:
            raise NotFoundError(
                f"rename_category failed: category_id={category_id} not found",
                operation="rename_category",
                external_message="We could not find that category.",
            )
        if category.created_by_id != actor.id:
            raise AuthorizationError(
                f"rename_category denied: actor={actor.id} does not own category_id={category_id}",
                operation="rename_category",
                external_message="Only the person who created this category can rename it.",
            )
        new_name = (payload.name if isinstance(payload, CategoryUpdate) else payload).strip()
        new_desc = payload.description if isinstance(payload, CategoryUpdate) else None
        if not new_name:
            raise ValidationError(
                "rename_category refused: empty name",
                operation="rename_category",
                external_message="Provide a valid category name.",
            )
        existing = await category_crud.get_by_name(db, new_name)
        if existing is not None and existing.id != category.id:
            raise ConflictError(
                f"rename_category conflict: '{new_name}' already exists",
                operation="rename_category",
                external_message=f"Category '{existing.name}' already exists.",
            )
        slug = slugify(new_name) or f"cat-{uuid.uuid4().hex[:8]}"
        existing_slug = await category_crud.get_by_slug(db, slug)
        if existing_slug is not None and existing_slug.id != category.id:
            slug = f"{slug}-{uuid.uuid4().hex[:6]}"
        updated = await category_crud.update_category(
            db, category, name=new_name, slug=slug, description=new_desc
        )
        return CategoryOut.model_validate(updated)

    async def delete_category(
        self, db: AsyncSession, actor: User, category_id: uuid.UUID
    ) -> dict[str, str]:
        """Delete an unused category created by the caller."""
        category = await category_crud.get_by_id(db, category_id)
        if category is None:
            raise NotFoundError(
                f"delete_category failed: category_id={category_id} not found",
                operation="delete_category",
                external_message="We could not find that category.",
            )
        if category.created_by_id != actor.id:
            raise AuthorizationError(
                f"delete_category denied: actor={actor.id} does not own category_id={category_id}",
                operation="delete_category",
                external_message="Only the person who created this category can delete it.",
            )
        ref_count = await category_crud.count_references(db, category_id)
        if ref_count > 0:
            raise ConflictError(
                f"delete_category refused: category_id={category_id} still has {ref_count} references",
                operation="delete_category",
                external_message=f"Cannot delete '{category.name}' because {ref_count} job(s) or listing(s) still use it.",
            )
        deleted_name = category.name
        await category_crud.delete_category(db, category)
        return {"deleted_id": str(category_id), "name": deleted_name}
