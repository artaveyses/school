"""add per-user AI request history"""
from alembic import op
import sqlalchemy as sa

revision = '0002_ai_requests'
down_revision = '0001_initial'
branch_labels = None
depends_on = None

def upgrade():
    op.create_table('ai_requests', sa.Column('id', sa.Integer(), primary_key=True), sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False), sa.Column('kind', sa.String(40), nullable=False), sa.Column('prompt', sa.Text(), nullable=False), sa.Column('answer', sa.Text(), nullable=False), sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()))
    op.create_index('ix_ai_requests_user_id', 'ai_requests', ['user_id'])

def downgrade():
    op.drop_table('ai_requests')
