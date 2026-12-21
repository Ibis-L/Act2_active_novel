"""Deterministic scoring, influence network, and final voting engine."""

from __future__ import annotations

import hashlib
from typing import Dict, List, Tuple

from app.config import Settings
from app.models.schemas import (
    CandidateProfile,
    LLMDialogueResponse,
    MatchState,
    NPCCandidateState,
    NPCVoteDetail,
    NpcId,
    OFFICIAL_NPCS,
    VotingResult,
)
from app.npcs.profiles import NPC_DEFINITIONS


def clamp(value: float, low: float, high: float) -> float:
    return max(low, min(high, value))


def compute_initial_npc_score(npc_id: NpcId, profile: CandidateProfile) -> float:
    """Compute a balanced starting raw score [-4.0, +4.0] from a candidate's cards."""
    if npc_id == NpcId.ROWAN:
        return 0.0  # Sir Rowan judges purely by how the candidate treats him

    score = 0.0
    for card in profile.legacy_cards:
        if npc_id in card.admired_by:
            score += 0.75 + (card.achievement_value - 6) * 0.15

    for scandal in profile.scandal_cards:
        if npc_id.value in scandal.relevant_npc_reactions:
            score -= 0.45 + (scandal.severity - 4) * 0.12

    return round(clamp(score, -4.0, 4.0), 2)


def apply_deterministic_delta(
    state: NPCCandidateState,
    llm_output: LLMDialogueResponse,
    player_text: str,
    settings: Settings,
) -> Tuple[NPCCandidateState, float]:
    """Validate and apply bounded sentiment delta with diminishing returns & repetition guard."""
    raw_delta = float(
        clamp(
            llm_output.sentiment_delta,
            settings.sentiment_delta_min,
            settings.sentiment_delta_max,
        )
    )

    # Detect repetitive player messages against recent turns
    norm_text = " ".join(player_text.lower().split())
    recent_player_texts = [
        " ".join(t.text.lower().split())
        for t in state.recent_turns[-6:]
        if t.role == "player"
    ]
    if norm_text in recent_player_texts and raw_delta > 0:
        raw_delta = 0.0  # No double-farming positive sentiment with identical text

    # Diminishing returns after many turns with the same NPC
    if state.times_spoken >= 6 and raw_delta > 0:
        raw_delta *= 0.65
    elif state.times_spoken >= 10 and raw_delta > 0:
        raw_delta *= 0.4

    # Scale LLM [-10, +15] delta into [-2.0, +2.5] raw score adjustment per turn
    scaled = raw_delta * 0.16

    # Bonus for addressing an unaddressed scandal honestly
    if llm_output.scandal_addressed and llm_output.scandal_addressed not in state.scandals_addressed:
        state.scandals_addressed.append(llm_output.scandal_addressed)
        if scaled > 0:
            scaled += 0.4

    # Penalty for detected contradictions
    if llm_output.detected_contradictions:
        for c in llm_output.detected_contradictions:
            if c not in state.contradictions_noted:
                state.contradictions_noted.append(c)
        scaled -= 0.75 * len(llm_output.detected_contradictions)

    # Record promises
    for p in llm_output.detected_promises:
        if p not in state.promises_made:
            state.promises_made.append(p)

    # Record reasoning tags
    for tag in llm_output.reasoning_tags:
        if tag not in state.reasoning_history:
            state.reasoning_history.append(tag)

    if state.npc_id == NpcId.ROWAN:
        before = state.rowan_respect
        state.rowan_respect = round(
            clamp(before + scaled, settings.raw_score_min, settings.raw_score_max), 2
        )
        applied = round(state.rowan_respect - before, 2)
    else:
        before = state.raw_score
        state.raw_score = round(
            clamp(before + scaled, settings.raw_score_min, settings.raw_score_max), 2
        )
        applied = round(state.raw_score - before, 2)

    state.times_spoken += 1
    return state, applied


def compute_final_voting(
    match: MatchState,
    npc_states: Dict[Tuple[str, str], NPCCandidateState],
) -> VotingResult:
    """Execute deterministic political influence network & final 6-NPC voting (+ Rowan tie-break)."""
    if len(match.player_order) < 2:
        raise ValueError("Match requires two candidates to compute final voting")

    p1_id, p2_id = match.player_order[0], match.player_order[1]
    p1 = match.players[p1_id]
    p2 = match.players[p2_id]

    # Step 1: Raw preference differences D_i = RawScore_i,P1 - RawScore_i,P2
    raw_diffs: Dict[NpcId, float] = {}
    for npc_id in OFFICIAL_NPCS:
        s1 = npc_states[(npc_id.value, p1_id)].raw_score
        s2 = npc_states[(npc_id.value, p2_id)].raw_score
        raw_diffs[npc_id] = round(s1 - s2, 3)

    # Step 2: Apply Political Influence Network weights
    adjusted: Dict[NpcId, float] = {
        NpcId.ALDRIC: raw_diffs[NpcId.ALDRIC],
        NpcId.DARIUS: raw_diffs[NpcId.DARIUS],
        NpcId.CASSIAN: raw_diffs[NpcId.CASSIAN]
        + 0.7 * raw_diffs[NpcId.ALDRIC]
        + 0.3 * raw_diffs[NpcId.SERAPHINA],
        NpcId.ISOLDE: raw_diffs[NpcId.ISOLDE]
        + 0.7 * raw_diffs[NpcId.DARIUS]
        + 0.3 * raw_diffs[NpcId.ELOWEN],
        NpcId.SERAPHINA: raw_diffs[NpcId.SERAPHINA]
        + 0.3 * raw_diffs[NpcId.ALDRIC]
        + 0.3 * raw_diffs[NpcId.ELOWEN],
        NpcId.ELOWEN: raw_diffs[NpcId.ELOWEN]
        + 0.3 * raw_diffs[NpcId.DARIUS]
        + 0.3 * raw_diffs[NpcId.SERAPHINA],
    }

    npc_votes: List[NPCVoteDetail] = []
    votes_p1 = 0
    votes_p2 = 0

    for npc_id in OFFICIAL_NPCS:
        pref = round(clamp(adjusted[npc_id], -10.0, 10.0), 3)
        # Deterministic neutral rule if exactly 0: check raw_diff, then deterministic hash
        if pref > 0:
            voted_id = p1_id
        elif pref < 0:
            voted_id = p2_id
        else:
            if raw_diffs[npc_id] > 0:
                voted_id = p1_id
            elif raw_diffs[npc_id] < 0:
                voted_id = p2_id
            else:
                digest = hashlib.sha256(f"{match.match_id}:{npc_id.value}".encode()).hexdigest()
                voted_id = p1_id if int(digest[0], 16) % 2 == 0 else p2_id

        if voted_id == p1_id:
            votes_p1 += 1
        else:
            votes_p2 += 1

        defn = NPC_DEFINITIONS[npc_id]
        voted_player = match.players[voted_id]
        win_state = npc_states[(npc_id.value, voted_id)]
        reasons: List[str] = []
        if win_state.promises_made:
            reasons.append(f"remembered their pledge (\"{win_state.promises_made[-1][:70]}\")")
        if win_state.scandals_addressed:
            reasons.append("respected their candour on past scandals")
        if win_state.reasoning_history:
            reasons.append(f"valued their {', '.join(win_state.reasoning_history[:2]).replace('_', ' ')}")
        lose_id = p2_id if voted_id == p1_id else p1_id
        lose_state = npc_states[(npc_id.value, lose_id)]
        if lose_state.contradictions_noted:
            reasons.append("noted contradictions in their rival's counsel")
        detail_text = (
            f"{defn.name} {', '.join(reasons)}."
            if reasons
            else f"{defn.name} weighed {voted_player.display_name}'s historical record and bearing above their rival."
        )
        npc_votes.append(
            NPCVoteDetail(
                npc_id=npc_id,
                npc_name=defn.name,
                npc_title=defn.title,
                voted_for_player_id=voted_id,
                voted_for_name=voted_player.display_name,
                raw_diff=raw_diffs[npc_id],
                adjusted_preference=pref,
                reasoning=detail_text,
            )
        )

    was_tie = votes_p1 == 3 and votes_p2 == 3
    rowan_tiebreak_used = False
    rowan_winner_id: str | None = None
    rowan_reason: str | None = None

    if was_tie:
        rowan_tiebreak_used = True
        r1 = npc_states[(NpcId.ROWAN.value, p1_id)].rowan_respect
        r2 = npc_states[(NpcId.ROWAN.value, p2_id)].rowan_respect
        if r1 > r2:
            winner_id, loser_id = p1_id, p2_id
            rowan_reason = (
                f"Sir Rowan stepped forward and spoke for {p1.display_name}, remembering how "
                f"the prince treated an ordinary guard with genuine respect."
            )
        elif r2 > r1:
            winner_id, loser_id = p2_id, p1_id
            rowan_reason = (
                f"Sir Rowan stepped forward and spoke for {p2.display_name}, remembering how "
                f"the prince treated an ordinary guard with genuine respect."
            )
        else:
            # Predefined fair deterministic tie-break when Rowan's respect is equal
            digest = hashlib.sha256(f"{match.match_id}:rowan_tiebreak".encode()).hexdigest()
            if int(digest[0], 16) % 2 == 0:
                winner_id, loser_id = p1_id, p2_id
            else:
                winner_id, loser_id = p2_id, p1_id
            rowan_reason = (
                f"Sir Rowan weighed both princes equally and cast the King's deciding seal for "
                f"{match.players[winner_id].display_name}."
            )
        rowan_winner_id = winner_id
        ending_tier = "3-3 Tie-Break"
    else:
        if votes_p1 > votes_p2:
            winner_id, loser_id = p1_id, p2_id
            hi, lo = votes_p1, votes_p2
        else:
            winner_id, loser_id = p2_id, p1_id
            hi, lo = votes_p2, votes_p1
        ending_tier = f"{hi}-{lo}"

    winner = match.players[winner_id]
    loser = match.players[loser_id]

    if ending_tier == "6-0":
        epilogue = (
            f"Unanimous thunder echoes through the Throne Room! All six pillars of Eldoria's court "
            f"kneel before {winner.display_name}. {loser.display_name} is stripped of royal titles "
            f"and escorted beyond the Silver Gate into exile."
        )
    elif ending_tier == "5-1":
        epilogue = (
            f"A commanding 5–1 majority seals the succession. {winner.display_name} receives the Last Crown "
            f"amid ringing bells, while {loser.display_name} departs Eldoria in quiet exile."
        )
    elif ending_tier == "4-2":
        epilogue = (
            f"By a hard-fought 4–2 court vote, {winner.display_name} claims the throne of Eldoria. "
            f"{loser.display_name} accepts the King's decree and rides into exile at dawn."
        )
    else:
        epilogue = (
            f"Deadlocked at 3–3, the Throne Room falls silent as the King summons Sir Rowan, an ordinary "
            f"royal guard. {rowan_reason} {winner.display_name} inherits the Last Crown; "
            f"{loser.display_name} is exiled."
        )

    return VotingResult(
        match_id=match.match_id,
        winner_player_id=winner_id,
        winner_name=winner.display_name,
        loser_player_id=loser_id,
        loser_name=loser.display_name,
        votes_p1=votes_p1,
        votes_p2=votes_p2,
        was_tie=was_tie,
        rowan_tiebreak_used=rowan_tiebreak_used,
        rowan_winner_id=rowan_winner_id,
        rowan_reason=rowan_reason,
        npc_votes=npc_votes,
        ending_tier=ending_tier,
        epilogue_narrative=epilogue,
    )
