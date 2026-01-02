"""Add temp_password column to users

Revision ID: add_temp_password
Revises: 5428522c5c20
Create Date: 2026-01-02
"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'add_temp_password'
down_revision = '5428522c5c20'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Add temp_password column to users table
    op.add_column('users', sa.Column('temp_password', sa.String(255), nullable=True))


def downgrade() -> None:
    # Remove temp_password column
    op.drop_column('users', 'temp_password')
