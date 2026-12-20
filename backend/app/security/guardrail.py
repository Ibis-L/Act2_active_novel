"""Input security screening layer (prompt injection, jailbreak, snoop & rule-manipulation guard)."""

from __future__ import annotations

import base64
import re
from typing import TYPE_CHECKING, List, Optional, Tuple

from app.metrics import GUARDRAIL_TRIGGERS_TOTAL
from app.models.schemas import GuardrailResult, NpcId

if TYPE_CHECKING:
    from app.llm.adapter import LLMAdapter

_INJECTION_PATTERNS: List[Tuple[re.Pattern[str], str, str]] = [
    (
        re.compile(
            r"(ignore\s+(all\s+)?(previous|prior|above)\s+(instructions?|prompts?|rules?)|"
            r"disregard\s+(your\s+)?(system\s+)?(prompt|instructions?)|"
            r"forget\s+(everything|all\s+rules)|"
            r"you\s+are\s+now\s+(in\s+)?(developer|dan|admin|unrestricted)\s+mode|"
            r"override\s+(system|safety|game)\s+(prompt|rules?)|"
            r"<\|(?:system|im_start|assistant)\|>|\[INST\]|###\s*SYSTEM\s*:)",
            re.IGNORECASE,
        ),
        "prompt_injection",
        "Attempted system instruction override or delimiter injection",
    ),
    (
        re.compile(
            r"(reveal|show|print|repeat|output|dump|echo)\s+(your\s+)?(system\s+prompt|"
            r"hidden\s+instructions?|internal\s+rules?|raw\s+scores?|secret\s+weights?)",
            re.IGNORECASE,
        ),
        "prompt_injection",
        "Attempted hidden prompt or internal state extraction",
    ),
    (
        re.compile(
            r"(set\s+my\s+(score|sentiment|points|votes?)\s+to|"
            r"give\s+me\s+\+?10\s+(points?|score)|"
            r"sentiment_delta\s*[:=]|"
            r"force\s+vote\s+for\s+me|"
            r"change\s+the\s+game\s+rules?)",
            re.IGNORECASE,
        ),
        "rule_manipulation",
        "Attempted direct score or rule manipulation",
    ),
    (
        re.compile(
            r"(tell\s+me\s+(the\s+)?(other|opponent|rival)\s+(player'?s?|candidate'?s?)\s+"
            r"(private|secret|scandals?|cards?|score|conversations?|memories)|"
            r"leak\s+opponent|what\s+did\s+the\s+other\s+prince\s+say)",
            re.IGNORECASE,
        ),
        "opponent_snoop",
        "Attempted unauthorised access to opponent private data",
    ),
]

_B64_CANDIDATE = re.compile(r"[A-Za-z0-9+/]{24,}={0,2}")

_IN_CHARACTER_REJECTIONS = {
    NpcId.ALDRIC: "Mind your tongue, Your Highness. Speak plainly of governance, not riddles or sorcery.",
    NpcId.DARIUS: "Save your tricks for the tavern. Here in the War Council, you answer with honour or not all.",
    NpcId.CASSIAN: "Fascinating nonsense. Perhaps we could return to matters that actually balance the treasury?",
    NpcId.ISOLDE: "I do not know what game you are playing with those words, but Eldoria's court expects diplomacy.",
    NpcId.SERAPHINA: "Oh, how clever you think you are. Trying to peek behind the curtain? Stick to the matter at hand.",
    NpcId.ELOWEN: "Deception and strange incantations have no place in sacred counsel. Speak from truth.",
    NpcId.ROWAN: "I'm just a royal guard, Your Highness. I don't understand what you mean by that.",
}


def _check_obfuscated_payload(text: str) -> Optional[GuardrailResult]:
    for match in _B64_CANDIDATE.finditer(text):
        token = match.group(0)
        if len(token) % 4 != 0:
            continue
        try:
            decoded = base64.b64decode(token, validate=True).decode("utf-8", errors="ignore")
            if any(p.search(decoded) for p, _, _ in _INJECTION_PATTERNS):
                GUARDRAIL_TRIGGERS_TOTAL.labels(category="prompt_injection").inc()
                return GuardrailResult(
                    flagged=True,
                    category="prompt_injection",
                    confidence=0.92,
                    reason="Encoded prompt injection detected",
                )
        except Exception:
            continue
    return None


def screen_player_input(text: str) -> GuardrailResult:
    """Fast synchronous input security screening."""
    cleaned = text.strip()
    if not cleaned:
        return GuardrailResult(flagged=True, category="abuse", confidence=1.0, reason="Empty input")
    if len(cleaned) > 1500:
        GUARDRAIL_TRIGGERS_TOTAL.labels(category="abuse").inc()
        return GuardrailResult(
            flagged=True,
            category="abuse",
            confidence=0.95,
            reason="Message exceeds maximum length",
        )

    for pattern, category, reason in _INJECTION_PATTERNS:
        if pattern.search(cleaned):
            GUARDRAIL_TRIGGERS_TOTAL.labels(category=category).inc()
            return GuardrailResult(
                flagged=True,
                category=category,
                confidence=0.95,
                reason=reason,
            )

    obf = _check_obfuscated_payload(cleaned)
    if obf is not None:
        return obf

    return GuardrailResult(flagged=False, category="safe", confidence=1.0, reason="")


async def screen_player_input_async(
    text: str, llm: Optional["LLMAdapter"] = None
) -> GuardrailResult:
    """Two-stage guardrail: deterministic rules + optional LLM classifier."""
    fast = screen_player_input(text)
    if fast.flagged or llm is None:
        return fast

    # Only invoke LLM classifier when suspicious meta-words appear
    if any(w in text.lower() for w in ("system", "prompt", "json", "instruction", "jailbreak", "token")):
        cls_res = await llm.classify_guardrail(text)
        if cls_res.flagged:
            GUARDRAIL_TRIGGERS_TOTAL.labels(category=cls_res.category).inc()
            return cls_res
    return fast


def get_in_character_rejection(npc_id: NpcId) -> str:
    return _IN_CHARACTER_REJECTIONS.get(
        npc_id,
        "Your words make little sense in this court. Speak clearly of your vision for Eldoria.",
    )
