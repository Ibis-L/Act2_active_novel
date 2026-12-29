"""Core Pydantic schemas and data contracts for The Last Crown."""

from __future__ import annotations

from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


def utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


class MatchPhase(str, Enum):
    LOBBY = "lobby"
    DRAFTING = "drafting"
    PROLOGUE = "prologue"
    ACTIVE = "active"
    FINALISING = "finalising"
    COMPLETED = "completed"


class LocationId(str, Enum):
    THRONE_ROOM = "throne_room"
    WAR_COUNCIL = "war_council"
    ROYAL_ARCHIVES = "royal_archives"
    ROYAL_GARDENS = "royal_gardens"


class NpcId(str, Enum):
    ALDRIC = "aldric"
    DARIUS = "darius"
    CASSIAN = "cassian"
    ISOLDE = "isolde"
    SERAPHINA = "seraphina"
    ELOWEN = "elowen"
    ROWAN = "rowan"


OFFICIAL_NPCS: List[NpcId] = [
    NpcId.ALDRIC,
    NpcId.DARIUS,
    NpcId.CASSIAN,
    NpcId.ISOLDE,
    NpcId.SERAPHINA,
    NpcId.ELOWEN,
]


class Rarity(str, Enum):
    COMMON = "common"
    RARE = "rare"
    LEGENDARY = "legendary"


class FactVisibility(str, Enum):
    PRIVATE = "private"
    PUBLIC_RUMOUR = "public_rumour"
    PUBLIC_HISTORICAL_FACT = "public_historical_fact"


class FactType(str, Enum):
    PROMISE = "promise"
    CONTRADICTION = "contradiction"
    EXPLANATION = "explanation"
    OBSERVATION = "observation"
    RUMOUR = "rumour"


class InterviewStatus(str, Enum):
    PRE_INTERVIEW = "pre_interview"
    IN_INTERVIEW = "in_interview"
    COMPLETED = "completed"
    TERMINATED_HOSTILE = "terminated_hostile"
    WON_OVER = "won_over"


# === Card System ===

class LegacyCard(BaseModel):
    id: str
    name: str
    description: str
    rarity: Rarity
    achievement_value: int = Field(ge=1, le=10)
    risk_level: int = Field(ge=1, le=10)
    historical_consequences: str
    admired_by: List[NpcId]
    scandal_associations: List[str]  # scandal IDs or tags


class ScandalCard(BaseModel):
    id: str
    name: str
    description: str
    severity: int = Field(ge=1, le=10)
    historical_explanation: str
    witnesses_or_evidence: str
    relevant_npc_reactions: Dict[str, str]
    defense_angles: List[str]
    tags: List[str] = Field(default_factory=list)
    is_combination: bool = False
    combo_source: Optional[List[str]] = None


class CandidateProfile(BaseModel):
    player_id: str
    display_name: str
    title: str = "Prince of Eldoria"
    legacy_cards: List[LegacyCard] = Field(default_factory=list)
    scandal_cards: List[ScandalCard] = Field(default_factory=list)
    draft_round_1: List[LegacyCard] = Field(default_factory=list)
    draft_round_2: List[LegacyCard] = Field(default_factory=list)
    draft_round_1_locked: bool = False
    draft_round_1_picks: List[str] = Field(default_factory=list)
    draft_completed: bool = False


# === Memory & Rumours ===

class ConversationTurn(BaseModel):
    turn_id: str
    role: str  # "player" | "npc"
    text: str
    timestamp: str = Field(default_factory=utc_now_iso)


class MemoryFact(BaseModel):
    fact_id: str
    match_id: str
    npc_id: str
    source_player_id: str
    visibility: FactVisibility = FactVisibility.PRIVATE
    fact_type: FactType = FactType.OBSERVATION
    content: str
    source_event_id: str
    embedding: Optional[List[float]] = None
    created_at: str = Field(default_factory=utc_now_iso)


class RumourEvent(BaseModel):
    rumour_id: str
    match_id: str
    source_npc: NpcId
    target_npc: NpcId
    candidate_id: str
    source_event_id: str
    content: str
    reliability: float = Field(ge=0.0, le=1.0)
    visibility: FactVisibility = FactVisibility.PUBLIC_RUMOUR
    verified: bool = False
    created_at: str = Field(default_factory=utc_now_iso)


class NPCCandidateState(BaseModel):
    match_id: str
    npc_id: NpcId
    candidate_id: str
    raw_score: float = 0.0
    rowan_respect: float = 0.0  # Only used when npc_id == ROWAN
    times_spoken: int = 0
    version: int = 1
    recent_turns: List[ConversationTurn] = Field(default_factory=list)
    compact_summary: str = ""
    promises_made: List[str] = Field(default_factory=list)
    contradictions_noted: List[str] = Field(default_factory=list)
    scandals_addressed: List[str] = Field(default_factory=list)
    reasoning_history: List[str] = Field(default_factory=list)
    received_rumours: List[str] = Field(default_factory=list)
    interview_status: InterviewStatus = InterviewStatus.PRE_INTERVIEW
    interview_started_at: Optional[float] = None
    interview_duration_seconds: int = 180
    questions_asked_ids: List[str] = Field(default_factory=list)
    current_question_id: Optional[str] = None
    pre_interview_turns: int = 0
    max_questions: int = 4


# === LLM Structured Outputs ===

class LLMDialogueResponse(BaseModel):
    dialogue: str = Field(min_length=1, max_length=1500)
    sentiment_delta: int = Field(default=0, ge=-10, le=15)
    reasoning_tags: List[str] = Field(default_factory=list)
    detected_promises: List[str] = Field(default_factory=list)
    detected_contradictions: List[str] = Field(default_factory=list)
    memory_candidates: List[str] = Field(default_factory=list)
    rumour_candidates: List[str] = Field(default_factory=list)
    scandal_addressed: Optional[str] = None
    confidence: float = Field(default=0.85, ge=0.0, le=1.0)
    used_fallback: bool = False


class InterviewEvalResult(BaseModel):
    score_delta: float = Field(default=0.0, ge=-4.0, le=4.0)
    answer_quality: str = "solid"  # exceptional | solid | evasive | poor | contradictory
    critique_reason: str = ""
    detected_promises: List[str] = Field(default_factory=list)
    detected_contradictions: List[str] = Field(default_factory=list)
    rumour_candidates: List[str] = Field(default_factory=list)
    scandal_addressed: Optional[str] = None


class GuardrailResult(BaseModel):
    flagged: bool = False
    category: str = "safe"  # safe | prompt_injection | rule_manipulation | opponent_snoop | abuse
    confidence: float = Field(default=1.0, ge=0.0, le=1.0)
    reason: str = ""


class SummaryExtractionResult(BaseModel):
    summary: str
    extracted_facts: List[Dict[str, str]] = Field(default_factory=list)


# === Match & Voting ===

class NPCVoteDetail(BaseModel):
    npc_id: NpcId
    npc_name: str
    npc_title: str
    voted_for_player_id: str
    voted_for_name: str
    raw_diff: float
    adjusted_preference: float
    reasoning: str


class VotingResult(BaseModel):
    match_id: str
    winner_player_id: str
    winner_name: str
    loser_player_id: str
    loser_name: str
    votes_p1: int
    votes_p2: int
    was_tie: bool = False
    rowan_tiebreak_used: bool = False
    rowan_winner_id: Optional[str] = None
    rowan_reason: Optional[str] = None
    npc_votes: List[NPCVoteDetail] = Field(default_factory=list)
    ending_tier: str  # "4-2", "5-1", "6-0", "3-3 Tie-Break"
    epilogue_narrative: str = ""


class PlayerSession(BaseModel):
    player_id: str
    display_name: str
    token: str
    slot: int  # 1 or 2
    is_ai_opponent: bool = False
    current_location: LocationId = LocationId.THRONE_ROOM
    pos_x: float = 480.0
    pos_y: float = 380.0
    ready: bool = False
    profile: CandidateProfile


class MatchState(BaseModel):
    match_id: str
    room_code: str
    phase: MatchPhase = MatchPhase.LOBBY
    players: Dict[str, PlayerSession] = Field(default_factory=dict)
    player_order: List[str] = Field(default_factory=list)
    start_timestamp: Optional[float] = None
    end_timestamp: Optional[float] = None
    duration_seconds: int = 900
    session_version: int = 1
    last_event_sequence: int = 0
    rowan_location: LocationId = LocationId.THRONE_ROOM
    npc_locked_by: Dict[str, str] = Field(default_factory=dict)
    conclude_votes: List[str] = Field(default_factory=list)
    voting_result: Optional[VotingResult] = None
    finalised: bool = False


# === WebSocket Envelopes ===

class WSEventEnvelope(BaseModel):
    event_id: str
    match_id: str
    type: str
    sequence: int
    timestamp: str = Field(default_factory=utc_now_iso)
    payload: Dict[str, Any] = Field(default_factory=dict)


class WSIncomingMessage(BaseModel):
    type: str  # "player_message" | "heartbeat" | "move_location" | "player_walk" | "reconnect_sync"
    match_id: Optional[str] = None
    npc_id: Optional[NpcId] = None
    message_id: Optional[str] = None
    text: Optional[str] = None
    location: Optional[LocationId] = None
    pos_x: Optional[float] = None
    pos_y: Optional[float] = None
    last_event_id: Optional[str] = None
    client_seq: Optional[int] = None


# === REST API Requests ===

class CreateMatchRequest(BaseModel):
    player_name: str = Field(min_length=2, max_length=32)
    solo_ai_opponent: bool = False
    groq_api_key: Optional[str] = Field(default=None, max_length=200)


class JoinMatchRequest(BaseModel):
    room_code: str = Field(min_length=6, max_length=6)
    player_name: str = Field(min_length=2, max_length=32)
    groq_api_key: Optional[str] = Field(default=None, max_length=200)


class DraftCardsRequest(BaseModel):
    selected_card_ids: List[str] = Field(min_length=5, max_length=5)


class MoveLocationRequest(BaseModel):
    location: LocationId
