"""initial user, homework, schedule and textbook tables"""
from alembic import op
import sqlalchemy as sa

revision = '0001_initial'
down_revision = None
branch_labels = None
depends_on = None

def upgrade():
    op.create_table('users', sa.Column('id', sa.Integer(), primary_key=True), sa.Column('email', sa.String(255), nullable=False), sa.Column('name', sa.String(100), nullable=False), sa.Column('password_hash', sa.String(255), nullable=False))
    op.create_index('ix_users_email', 'users', ['email'], unique=True)
    op.create_table('homework', sa.Column('id', sa.Integer(), primary_key=True), sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False), sa.Column('subject', sa.String(120), nullable=False), sa.Column('description', sa.Text(), nullable=False), sa.Column('due_date', sa.Date(), nullable=False), sa.Column('completed', sa.Boolean(), nullable=False, server_default=sa.false()), sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()))
    op.create_index('ix_homework_user_id', 'homework', ['user_id'])
    op.create_table('schedule_lessons', sa.Column('id', sa.Integer(), primary_key=True), sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False), sa.Column('weekday', sa.Integer(), nullable=False), sa.Column('position', sa.Integer(), nullable=False, server_default='1'), sa.Column('subject', sa.String(120), nullable=False), sa.Column('starts_at', sa.String(5)))
    op.create_index('ix_schedule_lessons_user_id', 'schedule_lessons', ['user_id'])
    op.create_table('textbooks', sa.Column('id', sa.Integer(), primary_key=True), sa.Column('user_id', sa.Integer(), sa.ForeignKey('users.id', ondelete='CASCADE'), nullable=False), sa.Column('subject', sa.String(120), nullable=False), sa.Column('title', sa.String(200), nullable=False), sa.Column('author', sa.String(160), nullable=False, server_default=''), sa.Column('grade', sa.String(20), nullable=False, server_default=''))
    op.create_index('ix_textbooks_user_id', 'textbooks', ['user_id'])

def downgrade():
    op.drop_table('textbooks'); op.drop_table('schedule_lessons'); op.drop_table('homework'); op.drop_table('users')
