"""add concordium_address to users

Revision ID: 7a4c91d8e20f
Revises: 6f3b82c91d4e
Create Date: 2026-11-29 18:40:00.000000
Pure ASCII.
"""

from __future__ import annotations

from alembic import op
import sqlalchemy as sa


revision = '7a4c91d8e20f'
down_revision = '6f3b82c91d4e'
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        'users',
        sa.Column('concordium_address', sa.String(64), nullable=True),
    )


def downgrade() -> None:
    op.drop_column('users', 'concordium_address')
