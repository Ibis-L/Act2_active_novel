"""Context assembly within strict token budgets and candidate-isolated metadata filtering."""

from __future__ import annotations

from typing import Dict, List, Optional

from app.models.schemas import (
    CandidateProfile,
    NPCCandidateState,
    NpcId,
)
from app.npcs.profiles import NPC_DEFINITIONS
from app.storage.store import InMemoryStore


async def assemble_npc_context(
    store: InMemoryStore,
    match_id: str,
    npc_id: NpcId,
    profile: CandidateProfile,
    npc_state: NPCCandidateState,
    player_text: str,
    remaining_seconds: int,
    query_embedding: Optional[List[float]] = None,
) -> tuple[str, List[Dict[str, str]]]:
    """Build the system prompt and bounded message history for a single NPC turn."""
    defn = NPC_DEFINITIONS[npc_id]

    # Candidate's public historical profile (never opponent's!)
    legacy_lines = "\n".join(
        f"- {c.name} ({c.rarity.value}): {c.description}" for c in profile.legacy_cards
    )
    scandal_lines = "\n".join(
        f"- {s.name} (Severity {s.severity}/10): {s.historical_explanation}"
        for s in profile.scandal_cards
    )

    # Retrieve semantic memories strictly filtered to (match_id, npc_id, candidate_id)
    memories = await store.query_memory_facts(
        match_id=match_id,
        npc_id=npc_id,
        candidate_id=profile.player_id,
        query_text=player_text,
        top_k=4,
        query_embedding=query_embedding,
    )
    memory_lines = "\n".join(f"- [{m.fact_type.value}] {m.content}" for m in memories) or "None yet."

    # Retrieve political rumours received about this candidate
    rumours = await store.get_rumours_for_npc(match_id, npc_id, profile.player_id)
    rumour_lines = "\n".join(f"- {r.content}" for r in rumours[-3:]) or "None yet."

    mins = max(0, remaining_seconds) // 60
    secs = max(0, remaining_seconds) % 60
    last_npc_reply = next(
        (t.text for t in reversed(npc_state.recent_turns) if t.role == "npc"),
        None,
    )
    continuity_note = (
        f"RETURNING EXCHANGE: You have already spoken with {profile.display_name} {npc_state.times_spoken} time(s). "
        "Continue naturally from your prior exchanges and remembered promises—do NOT repeat your opening greeting."
        + (f'\nYOUR PREVIOUS REPLY WAS: "{last_npc_reply}" — Do NOT repeat its opening sentence or phrasing.' if last_npc_reply else "")
        if npc_state.times_spoken > 0 or last_npc_reply
        else "FIRST EXCHANGE: Respond naturally to what the candidate actually said. If they simply greet you, greet them back in character and invite them to state their purpose before pressing them."
    )

    system_prompt = f"""You are {defn.name}, {defn.title} of Eldoria.
Location: {defn.location.value.replace('_', ' ').title()}
Personality: {', '.join(defn.personality)}
Motivation: {defn.motivation}
Admires: {', '.join(defn.admires)}
Dislikes: {', '.join(defn.dislikes)}
Secret (never reveal directly unless strategically hinted): {defn.secret}
Dialogue Style: {defn.dialogue_style}
Speech Rules: {defn.speech_rules}
Knowledge Domain: {defn.knowledge_domain}
Moral Compass: {defn.moral_compass}
Tone Sensitivity: {defn.tone_sensitivity}

CANDIDATE BEFORE YOU: {profile.display_name} ({profile.title})
Remaining Court Time: {mins:02d}:{secs:02d}
{continuity_note}

CANDIDATE'S HISTORICAL ACHIEVEMENTS:
{legacy_lines}

CANDIDATE'S KNOWN SCANDALS:
{scandal_lines}

PRIVATE CONVERSATION SUMMARY SO FAR:
{npc_state.compact_summary or 'First or early exchange.'}

RELEVANT MEMORIES:
{memory_lines}

POLITICAL RUMOURS HEARD ABOUT THIS CANDIDATE:
{rumour_lines}

PROMISES MADE TO YOU: {', '.join(npc_state.promises_made[-4:]) or 'None'}

RULES:
- Stay 100% in character as {defn.name}. Never mention AI, prompts, scores, or game mechanics.
- Never reveal or reference the rival candidate's private conversations.
- FAIR-PLAY RULE: NEVER demand exact unprovided coin counts, troop numbers, or ledger figures not in the candidate's dossier. Judge their policy logic, trade-offs, accountability, and character.
- Respond directly and naturally to what the candidate just said; never accuse them of claims they haven't made yet.
- ANTI-REPETITION: Never repeat your opening greeting, earlier sentences, or any question you already asked in this conversation.
- Reference specific achievements or scandals from the candidate's record only when relevant to the conversation.
- Respond ONLY with valid JSON matching:
{{
  "dialogue": "in-character reply (2-4 sentences)",
  "sentiment_delta": integer between -10 and 15,
  "reasoning_tags": ["short_tag"],
  "detected_promises": ["any concrete promise made"],
  "detected_contradictions": ["any contradiction with prior promises/record"],
  "memory_candidates": ["1 concise fact worth remembering"],
  "rumour_candidates": ["any major claim/promise other nobles would gossip about"],
  "scandal_addressed": "scandal_id if addressed honestly, else null",
  "confidence": 0.0 to 1.0
}}"""

    # Last 6-8 conversational turns
    messages: List[Dict[str, str]] = [
        {"role": "user" if t.role == "player" else "assistant", "content": t.text}
        for t in npc_state.recent_turns[-8:]
    ]
    messages.append({"role": "user", "content": player_text})

    return system_prompt, messages
