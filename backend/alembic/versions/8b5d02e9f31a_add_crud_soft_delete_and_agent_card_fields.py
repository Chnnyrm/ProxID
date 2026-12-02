"""add deleted_at to service_listings, edited_at to job_messages, agent card metadata to users

Revision ID: 8b5d02e9f31a
Revises: 7a4c91d8e20f
Create Date: 2026-12-02 11:30:00.000000
Pure ASCII.
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa


revision = "8b5d02e9f31a"
down_revision = "7a4c91d8e20f"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "service_listings",
        sa.Column("deleted_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_service_listings_deleted_at", "service_listings", ["deleted_at"])
    op.add_column(
        "job_messages",
        sa.Column("edited_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.add_column(
        "users",
        sa.Column("agent_name", sa.String(120), nullable=True),
    )
    op.add_column(
        "users",
        sa.Column("agent_description", sa.Text(), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("users", "agent_description")
    op.drop_column("users", "agent_name")
    op.drop_column("job_messages", "edited_at")
    op.drop_index("ix_service_listings_deleted_at", table_name="service_listings")
    op.drop_column("service_listings", "deleted_at")
