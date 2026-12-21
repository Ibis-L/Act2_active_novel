"""Initial schema with pgvector extension and NPC candidate state table."""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "0001_initial"
down_revision = None
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.execute("CREATE EXTENSION IF NOT EXISTS vector")
    op.create_table(
        "matches",
        sa.Column("match_id", sa.String(64), primary_key=True),
        sa.Column("room_code", sa.String(12), unique=True, nullable=False),
        sa.Column("phase", sa.String(32), nullable=False),
        sa.Column("start_timestamp", sa.Float(), nullable=True),
        sa.Column("end_timestamp", sa.Float(), nullable=True),
        sa.Column("duration_seconds", sa.Integer(), nullable=False, server_default="900"),
        sa.Column("state_json", postgresql.JSONB(), nullable=False),
        sa.Column("voting_result_json", postgresql.JSONB(), nullable=True),
        sa.Column("finalised", sa.Boolean(), nullable=False, server_default="false"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_table(
        "npc_candidate_states",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("match_id", sa.String(64), nullable=False),
        sa.Column("npc_id", sa.String(32), nullable=False),
        sa.Column("candidate_id", sa.String(64), nullable=False),
        sa.Column("version", sa.Integer(), nullable=False, server_default="1"),
        sa.Column("state_json", postgresql.JSONB(), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_npc_cand_scope", "npc_candidate_states", ["match_id", "npc_id", "candidate_id"], unique=True)
    op.create_table(
        "memory_facts",
        sa.Column("fact_id", sa.String(64), primary_key=True),
        sa.Column("match_id", sa.String(64), nullable=False),
        sa.Column("npc_id", sa.String(32), nullable=False),
        sa.Column("source_player_id", sa.String(64), nullable=False),
        sa.Column("visibility", sa.String(32), nullable=False),
        sa.Column("fact_type", sa.String(32), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("source_event_id", sa.String(64), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.execute("ALTER TABLE memory_facts ADD COLUMN IF NOT EXISTS embedding vector(64)")
    op.create_index("ix_memory_scope", "memory_facts", ["match_id", "npc_id", "source_player_id", "visibility"])


def downgrade() -> None:
    op.drop_table("memory_facts")
    op.drop_table("npc_candidate_states")
    op.drop_table("matches")
