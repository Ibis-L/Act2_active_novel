"""Legacy & Scandal card catalog, Ambition-Risk weighted assignment, and combination scandals."""

from __future__ import annotations

import random
from typing import Dict, List, Optional, Tuple

from app.models.schemas import LegacyCard, NpcId, Rarity, ScandalCard

LEGACY_CARDS: Dict[str, LegacyCard] = {
    "conqueror": LegacyCard(
        id="conqueror",
        name="The Conqueror",
        description="Led the royal army to a decisive victory during the Ashen Reach campaign.",
        rarity=Rarity.LEGENDARY,
        achievement_value=9,
        risk_level=8,
        historical_consequences="Secured the eastern border for a decade, though at heavy cost to frontier villages.",
        admired_by=[NpcId.DARIUS, NpcId.ALDRIC],
        scandal_associations=["defeated_commander", "cowards_retreat", "lost_province"],
    ),
    "scholar": LegacyCard(
        id="scholar",
        name="The Scholar",
        description="Graduated with highest honours from the prestigious Royal Academy of Eldoria.",
        rarity=Rarity.COMMON,
        achievement_value=6,
        risk_level=3,
        historical_consequences="Authored treaties on constitutional law and statecraft studied by the Chancellery.",
        admired_by=[NpcId.ALDRIC, NpcId.ISOLDE, NpcId.CASSIAN],
        scandal_associations=["failed_scholar", "broken_oath"],
    ),
    "dragon_slayer": LegacyCard(
        id="dragon_slayer",
        name="The Dragon Slayer",
        description="Slew the legendary Wyrm-Knight Vaelgor in single combat before the Silver Gate.",
        rarity=Rarity.LEGENDARY,
        achievement_value=9,
        risk_level=7,
        historical_consequences="Became a living legend among soldiers, though bards dispute who struck the final blow.",
        admired_by=[NpcId.DARIUS, NpcId.ELOWEN],
        scandal_associations=["humiliated_knight", "royal_scandal", "cowards_retreat"],
    ),
    "diplomat": LegacyCard(
        id="diplomat",
        name="The Diplomat",
        description="Negotiated the Tri-Crown Accord, averting a devastating three-kingdom war.",
        rarity=Rarity.RARE,
        achievement_value=8,
        risk_level=6,
        historical_consequences="Preserved northern trade routes and earned quiet respect in foreign courts.",
        admired_by=[NpcId.ISOLDE, NpcId.ALDRIC, NpcId.SERAPHINA],
        scandal_associations=["betrayal", "broken_oath", "lost_province"],
    ),
    "peoples_champion": LegacyCard(
        id="peoples_champion",
        name="The People's Champion",
        description="Opened the royal granaries and saved thousands of citizens during the Great Famine.",
        rarity=Rarity.RARE,
        achievement_value=8,
        risk_level=5,
        historical_consequences="Adored by commoners; resented by certain nobles whose grain tariffs were suspended.",
        admired_by=[NpcId.ELOWEN, NpcId.ISOLDE],
        scandal_associations=["drunkard", "tax_disaster", "royal_scandal"],
    ),
    "master_strategist": LegacyCard(
        id="master_strategist",
        name="Master Strategist",
        description="Planned the Winter Bastion encirclement that broke a superior invading force.",
        rarity=Rarity.RARE,
        achievement_value=8,
        risk_level=6,
        historical_consequences="Transformed royal military doctrine and halved garrison casualties.",
        admired_by=[NpcId.DARIUS, NpcId.ALDRIC, NpcId.SERAPHINA],
        scandal_associations=["defeated_commander", "betrayal"],
    ),
    "royal_treasurer": LegacyCard(
        id="royal_treasurer",
        name="Royal Treasurer",
        description="Stabilised the kingdom's silver reserves during the Merchant Guild collapse.",
        rarity=Rarity.RARE,
        achievement_value=8,
        risk_level=6,
        historical_consequences="Prevented sovereign default through strict customs audits and harbour tariffs.",
        admired_by=[NpcId.CASSIAN, NpcId.ALDRIC],
        scandal_associations=["debt_of_honour", "tax_disaster"],
    ),
    "architect": LegacyCard(
        id="architect",
        name="The Architect",
        description="Built the Grand Aqueduct and paved the King's Trade Highway across three provinces.",
        rarity=Rarity.COMMON,
        achievement_value=7,
        risk_level=4,
        historical_consequences="Boosted regional commerce and brought clean water to the lower wards.",
        admired_by=[NpcId.CASSIAN, NpcId.ELOWEN, NpcId.ALDRIC],
        scandal_associations=["debt_of_honour", "tax_disaster"],
    ),
    "liberator": LegacyCard(
        id="liberator",
        name="The Liberator",
        description="Freed the oppressed valley of Mirehold from tyrannical border warlords.",
        rarity=Rarity.RARE,
        achievement_value=8,
        risk_level=6,
        historical_consequences="Restored local courts in Mirehold, though displaced warlords still plot vengeance.",
        admired_by=[NpcId.ELOWEN, NpcId.DARIUS, NpcId.ISOLDE],
        scandal_associations=["broken_oath", "lost_province"],
    ),
    "naval_commander": LegacyCard(
        id="naval_commander",
        name="Naval Commander",
        description="Commanded the Royal Armada to victory against the Corsair League at Cape Veridian.",
        rarity=Rarity.COMMON,
        achievement_value=7,
        risk_level=5,
        historical_consequences="Reopened sea-lanes for Cassian's merchant convoys and secured coastal towns.",
        admired_by=[NpcId.DARIUS, NpcId.CASSIAN, NpcId.ISOLDE],
        scandal_associations=["defeated_commander", "cowards_retreat"],
    ),
    "kings_confidant": LegacyCard(
        id="kings_confidant",
        name="The King's Confidant",
        description="Served as trusted private adviser to the ageing King during the Regency Crisis.",
        rarity=Rarity.LEGENDARY,
        achievement_value=9,
        risk_level=7,
        historical_consequences="Witnessed state secrets firsthand, stirring envy among senior councillors.",
        admired_by=[NpcId.ALDRIC, NpcId.SERAPHINA],
        scandal_associations=["betrayal", "royal_scandal", "broken_oath"],
    ),
}

SCANDAL_CARDS: Dict[str, ScandalCard] = {
    "drunkard": ScandalCard(
        id="drunkard",
        name="The Drunkard",
        description="Frequently became intoxicated during formal royal banquets and council vigils.",
        severity=5,
        historical_explanation="During the Solstice Banquet of 412, you overturned the High Steward's table in front of foreign envoys.",
        witnesses_or_evidence="Three court chroniclers and the Envoy of Vaelen recorded the incident.",
        relevant_npc_reactions={
            "aldric": "Questions your self-discipline under pressure.",
            "elowen": "Fears you indulge while citizens starve.",
            "isolde": "Recalls foreign envoys mocking the court.",
        },
        defense_angles=[
            "Acknowledge the lapse openly and show years of sobriety since.",
            "Explain the grief or strain of that period without excusing it.",
        ],
        tags=["personal", "court"],
    ),
    "defeated_commander": ScandalCard(
        id="defeated_commander",
        name="Defeated Commander",
        description="Led a royal vanguard into an ambush at Greyford, suffering a humiliating defeat.",
        severity=7,
        historical_explanation="Your vanguard marched into Greyford Gorge without scouts, losing four hundred men.",
        witnesses_or_evidence="Surviving captains' dispatches archived in the War Council.",
        relevant_npc_reactions={
            "darius": "Demands full accountability for Greyford.",
            "aldric": "Questions your strategic patience.",
        },
        defense_angles=[
            "Accept responsibility for the tactical error and detail the reforms you instituted afterward.",
            "Explain faulty intelligence from local informants without blaming your soldiers.",
        ],
        tags=["military"],
    ),
    "broken_oath": ScandalCard(
        id="broken_oath",
        name="Broken Oath",
        description="Broke a sworn charter made to House Valen during the northern border settlement.",
        severity=7,
        historical_explanation="After promising House Valen tax autonomy in exchange for levies, you revoked their charter.",
        witnesses_or_evidence="Signed parchment bearing your wax seal in the Royal Archives.",
        relevant_npc_reactions={
            "isolde": "Doubts your word in future treaties.",
            "darius": "Despises oath-breakers.",
            "elowen": "Questions your moral integrity.",
        },
        defense_angles=[
            "Explain that House Valen violated the charter first by hoarding grain.",
            "Acknowledge the painful necessity and propose restitution.",
        ],
        tags=["political", "treaty"],
    ),
    "humiliated_knight": ScandalCard(
        id="humiliated_knight",
        name="Humiliated Knight",
        description="Lost a public tourney duel against an unblooded squire before the royal court.",
        severity=4,
        historical_explanation="Underestimating your opponent at the Midsummer Tourney, you were disarmed in twelve seconds.",
        witnesses_or_evidence="Hundreds of noble spectators in the courtyard.",
        relevant_npc_reactions={
            "darius": "Tests whether pride still blinds you.",
            "seraphina": "Finds the blow to your ego amusing.",
        },
        defense_angles=[
            "Admit arrogance taught you never to underestimate any adversary.",
            "Note that you later knighted the squire for his skill.",
        ],
        tags=["military", "personal"],
    ),
    "royal_scandal": ScandalCard(
        id="royal_scandal",
        name="Royal Scandal",
        description="Publicly humiliated Duke Thorne's daughter at the Autumn Masquerade.",
        severity=6,
        historical_explanation="A heated dispute escalated into a public slight that alienated House Thorne for years.",
        witnesses_or_evidence="Court gossip letters intercepted by Seraphina's network.",
        relevant_npc_reactions={
            "isolde": "Questions your courtly tact and empathy.",
            "seraphina": "Holds the original letters from the masquerade.",
        },
        defense_angles=[
            "Take responsibility for youthful pride and demonstrate how you mended ties.",
        ],
        tags=["court", "political"],
    ),
    "cowards_retreat": ScandalCard(
        id="cowards_retreat",
        name="Coward's Retreat",
        description="Withdrew your command retinue from the Redmarsh crossing while allies held the bridge.",
        severity=8,
        historical_explanation="You ordered a withdrawal at Redmarsh, leaving the flanking company exposed.",
        witnesses_or_evidence="Military Inquiry Ledger #19 in the War Council.",
        relevant_npc_reactions={
            "darius": "Furious at the apparent abandonment of troops.",
            "elowen": "Grieves the lives lost at the crossing.",
        },
        defense_angles=[
            "Explain you withdrew to save the supply train and prevent total encirclement.",
            "Own the cost of the decision with humility rather than false bravado.",
        ],
        tags=["military"],
    ),
    "failed_scholar": ScandalCard(
        id="failed_scholar",
        name="Failed Scholar",
        description="Expelled from the Royal Academy's inner circle after a dispute over forbidden archives.",
        severity=5,
        historical_explanation="You bypassed the Dean's seal to inspect restricted succession records.",
        witnesses_or_evidence="Academy expulsion decree signed by the Arch-Dean.",
        relevant_npc_reactions={
            "aldric": "Dislikes reckless disregard for institutional rules.",
            "seraphina": "Secretly intrigued by your curiosity.",
        },
        defense_angles=[
            "Explain you sought evidence of treasury corruption, not personal gain.",
        ],
        tags=["academic"],
    ),
    "debt_of_honour": ScandalCard(
        id="debt_of_honour",
        name="Debt of Honour",
        description="Defaulted on a 40,000-silver bond owed to the Ironhaven Merchant Consortium.",
        severity=7,
        historical_explanation="Funds earmarked for harbour repairs vanished during a failed grain venture.",
        witnesses_or_evidence="Promissory notes held in Cassian's Royal Archives.",
        relevant_npc_reactions={
            "cassian": "Deeply sceptical of your fiscal promises.",
            "aldric": "Questions your judgement with state-adjacent credit.",
        },
        defense_angles=[
            "Present a concrete repayment plan and strict royal audit safeguards.",
        ],
        tags=["financial"],
    ),
    "tax_disaster": ScandalCard(
        id="tax_disaster",
        name="Tax Disaster",
        description="Championed the Hearth-Tax Edict that sparked riots across three southern shires.",
        severity=7,
        historical_explanation="A flat tax on millstones crushed peasant cooperatives and halved winter grain yields.",
        witnesses_or_evidence="Shire petitions and Cassian's revenue shortfall reports.",
        relevant_npc_reactions={
            "cassian": "Mocks the economic illiteracy of the edict.",
            "elowen": "Remembers the starving villages you taxed.",
        },
        defense_angles=[
            "Admit the policy hurt ordinary citizens and propose progressive, trade-backed taxation.",
        ],
        tags=["financial", "moral"],
    ),
    "betrayal": ScandalCard(
        id="betrayal",
        name="Betrayal",
        description="Sacrificed your former political ally, Lord Corvin, to survive a council inquiry.",
        severity=8,
        historical_explanation="When the Regent's treaty leaked, you handed Corvin's private correspondence to the Crown.",
        witnesses_or_evidence="Seraphina's informants and Corvin's surviving kin.",
        relevant_npc_reactions={
            "seraphina": "Respects the ruthlessness yet never trusts you.",
            "darius": "Despises betrayal of a comrade.",
            "isolde": "Fears you will betray allies when convenient.",
        },
        defense_angles=[
            "Explain Corvin was conspiring against the Crown and you acted to protect Eldoria.",
        ],
        tags=["political", "treaty"],
    ),
    "lost_province": ScandalCard(
        id="lost_province",
        name="Lost Province",
        description="Ceded the border barony of Oakhaven during hasty truce negotiations.",
        severity=7,
        historical_explanation="Under pressure, you signed away Oakhaven's silver mines for a six-month ceasefire.",
        witnesses_or_evidence="The Oakhaven Truce Parchment in the Archives.",
        relevant_npc_reactions={
            "darius": "Sees it as surrender of sovereign soil.",
            "cassian": "Laments the lost silver mine revenue.",
            "isolde": "Questions whether the truce was worth the price.",
        },
        defense_angles=[
            "Show that holding Oakhaven would have bankrupted the realm and cost thousands of lives.",
        ],
        tags=["military", "treaty"],
    ),
}

# Rare Combination Scandals
COMBO_SCANDALS: List[Tuple[str, str, ScandalCard]] = [
    (
        "peoples_champion",
        "drunkard",
        ScandalCard(
            id="combo_public_hypocrisy",
            name="Public Hypocrisy",
            description="Preached austerity to starving villagers while hosting lavish drunken banquets.",
            severity=8,
            historical_explanation="Bards paired your famine relief speeches with tavern ballads of your Solstice excess.",
            witnesses_or_evidence="Broadsheets circulated across the lower wards and Elowen's parish notes.",
            relevant_npc_reactions={
                "elowen": "Profoundly tests whether your compassion is genuine or theatrical.",
                "seraphina": "Weaponises the contrast in court whispers.",
            },
            defense_angles=[
                "Own the contradiction honestly and commit to concrete accountability.",
            ],
            tags=["combo", "moral"],
            is_combination=True,
            combo_source=["peoples_champion", "drunkard"],
        ),
    ),
    (
        "diplomat",
        "betrayal",
        ScandalCard(
            id="combo_double_crossing",
            name="Double-Crossing Reputation",
            description="Celebrated as a peacemaker while secretly selling out an ally behind closed doors.",
            severity=9,
            historical_explanation="Foreign envoys whisper that your treaties carry hidden knives.",
            witnesses_or_evidence="Ciphered dispatches in both Isolde's and Seraphina's possession.",
            relevant_npc_reactions={
                "isolde": "Fears foreign courts will never trust Eldoria under your seal.",
                "seraphina": "Views you as a dangerous rival at her own game.",
            },
            defense_angles=[
                "Prove that painful statecraft was bounded by law and never aimed at Eldoria's allies.",
            ],
            tags=["combo", "political"],
            is_combination=True,
            combo_source=["diplomat", "betrayal"],
        ),
    ),
    (
        "conqueror",
        "cowards_retreat",
        ScandalCard(
            id="combo_questionable_victory",
            name="Questionable Victory",
            description="Claimed glory at the Ashen Reach while veterans whisper of your flight at Redmarsh.",
            severity=9,
            historical_explanation="Survivors ask whether your triumph was built on another company's sacrifice.",
            witnesses_or_evidence="Conflicting battle rolls in Darius's War Council.",
            relevant_npc_reactions={
                "darius": "Directly confronts you about Redmarsh versus the Ashen Reach.",
                "aldric": "Wonders if your legend is carefully curated propaganda.",
            },
            defense_angles=[
                "Honour the fallen company by name and explain the operational reality without boasting.",
            ],
            tags=["combo", "military"],
            is_combination=True,
            combo_source=["conqueror", "cowards_retreat"],
        ),
    ),
]


def generate_draft_rounds(seed: Optional[int] = None) -> Tuple[List[LegacyCard], List[LegacyCard]]:
    """Return two rounds of 5 randomly presented Legacy Cards (10 distinct cards)."""
    rng = random.Random(seed)
    all_cards = list(LEGACY_CARDS.values())
    rng.shuffle(all_cards)
    return all_cards[:5], all_cards[5:10]


def assign_scandals_for_legacy(
    selected_legacy: List[LegacyCard], seed: Optional[int] = None
) -> List[ScandalCard]:
    """Assign 3 historical scandals using the Ambition-Risk weighted system + rare combos."""
    rng = random.Random(seed)
    legacy_ids = {c.id for c in selected_legacy}

    # Build weights for each scandal based on selected achievements & risk levels
    weights: Dict[str, float] = {sid: 1.0 for sid in SCANDAL_CARDS}
    total_risk = sum(c.risk_level for c in selected_legacy)
    avg_risk = total_risk / max(1, len(selected_legacy))

    for card in selected_legacy:
        risk_boost = 1.5 + (card.risk_level / 4.0)
        if card.rarity == Rarity.LEGENDARY:
            risk_boost += 1.2
        elif card.rarity == Rarity.RARE:
            risk_boost += 0.6
        for associated_scandal in card.scandal_associations:
            if associated_scandal in weights:
                weights[associated_scandal] += risk_boost

    # Higher ambition slightly increases severity weighting, but capped to keep game winnable
    for sid, scandal in SCANDAL_CARDS.items():
        if avg_risk >= 6.5 and scandal.severity >= 7:
            weights[sid] *= 1.25

    chosen: List[ScandalCard] = []
    available_ids = list(SCANDAL_CARDS.keys())
    for _ in range(3):
        pool_weights = [weights[sid] for sid in available_ids]
        pick_id = rng.choices(available_ids, weights=pool_weights, k=1)[0]
        chosen.append(SCANDAL_CARDS[pick_id])
        available_ids.remove(pick_id)

    chosen_ids = {s.id for s in chosen}

    # Check for rare combination scandals; if triggered, replace the lowest-severity base scandal
    for req_legacy, req_scandal, combo_card in COMBO_SCANDALS:
        if req_legacy in legacy_ids and req_scandal in chosen_ids:
            # Replace one non-combo scandal (preferring the one that didn't trigger, or lowest severity)
            replaceable = [s for s in chosen if not s.is_combination]
            if replaceable:
                victim = min(replaceable, key=lambda s: s.severity)
                chosen.remove(victim)
                chosen.append(combo_card)
                break

    return chosen
