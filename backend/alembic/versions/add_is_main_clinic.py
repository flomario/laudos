"""Add is_main column to clinics

Revision ID: add_is_main_clinic
Revises: add_temp_password
Create Date: 2026-01-02
"""
from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision = 'add_is_main_clinic'
down_revision = 'add_temp_password'
branch_labels = None
depends_on = None


def upgrade() -> None:
    # Add is_main column to clinics table
    op.add_column('clinics', sa.Column('is_main', sa.Boolean(), nullable=True, server_default='false'))
    op.create_index('ix_clinics_is_main', 'clinics', ['is_main'])


def downgrade() -> None:
    # Remove is_main column and index
    op.drop_index('ix_clinics_is_main', table_name='clinics')
    op.drop_column('clinics', 'is_main')
