"""Predefined domain-tailored, trait-unlocked, and order-dependent NPC interview question bank."""

from __future__ import annotations

import random
from dataclasses import dataclass
from typing import Dict, List, Optional, Tuple

from app.models.schemas import CandidateProfile, NPCCandidateState, NpcId


@dataclass(frozen=True)
class InterviewQuestion:
    id: str
    npc_id: NpcId
    domain: str
    prompt: str
    rubric: str
    required_legacy: Tuple[str, ...] = ()
    required_scandal: Tuple[str, ...] = ()
    follows_question_id: Optional[str] = None
    weight: float = 1.0


QUESTION_BANK: List[InterviewQuestion] = [
    # ==================== LORD ALDRIC VEYNE (Grand Chancellor) ====================
    InterviewQuestion(
        id="ald_gov_1",
        npc_id=NpcId.ALDRIC,
        domain="governance",
        prompt="If three northern dukes withhold grain taxes during a harsh winter, do you seize their estates by force or summon a Chancellery audit first? Explain the constitutional consequence.",
        rubric="Strong: balances legal process/audit with firm enforcement without triggering civil war. Weak: impulsive violence or total capitulation.",
        weight=1.4,
    ),
    InterviewQuestion(
        id="ald_gov_2",
        npc_id=NpcId.ALDRIC,
        domain="governance",
        prompt="Following that, what institutional safeguard prevents your own royal ministers from abusing emergency decrees once the winter crisis ends?",
        rubric="Strong: cites sunset clauses, council oversight, or judicial review. Weak: 'trust me because I am king'.",
        follows_question_id="ald_gov_1",
        weight=1.5,
    ),
    InterviewQuestion(
        id="ald_gov_3",
        npc_id=NpcId.ALDRIC,
        domain="administration",
        prompt="A king's signature is easy; enforcing it across twelve shires is hard. Which royal office would you reform in your first hundred days, and why?",
        rubric="Strong: names a concrete administrative reform (tax collection, courts, supply) with trade-offs. Weak: vague slogans.",
    ),
    InterviewQuestion(
        id="ald_gov_4",
        npc_id=NpcId.ALDRIC,
        domain="succession",
        prompt="The King's health has left factions sharpening knives in the dark. How will you command obedience from rivals without turning Eldoria into a police state?",
        rubric="Strong: clear rule of law, selective clemency, institutional legitimacy. Weak: threats or naivety.",
    ),
    InterviewQuestion(
        id="ald_leg_scholar",
        npc_id=NpcId.ALDRIC,
        domain="legacy",
        prompt="You boast of Royal Academy honours. Yet theory collapses in council chambers—name one law from our charters you would repeal tomorrow.",
        rubric="Strong: articulates a coherent legal reform and its downstream effects. Weak: empty boasting about grades.",
        required_legacy=("scholar", "kings_confidant"),
    ),
    InterviewQuestion(
        id="ald_leg_conq",
        npc_id=NpcId.ALDRIC,
        domain="legacy",
        prompt="Conquest wins banners, not stability. Now that the eastern border is quiet, how do you stop veteran legions from becoming a burden on the Chancellery?",
        rubric="Strong: demobilisation plan, frontier land grants, or border trade integration. Weak: 'keep fighting'.",
        required_legacy=("conqueror", "master_strategist"),
    ),
    InterviewQuestion(
        id="ald_scan_scholar",
        npc_id=NpcId.ALDRIC,
        domain="scandal",
        prompt="The Arch-Dean's expulsion decree sits in my drawer. Why should I trust a prince who broke Academy seals to rule by law?",
        rubric="Strong: owns the breach honestly, explains higher public duty or remorse. Weak: blames the Dean arrogantly.",
        required_scandal=("failed_scholar",),
    ),
    InterviewQuestion(
        id="ald_scan_debt",
        npc_id=NpcId.ALDRIC,
        domain="scandal",
        prompt="Ironhaven's merchants still hold your defaulted bond. If a prince cannot honour private credit, why should foreign crowns honour Eldoria's?",
        rubric="Strong: concrete repayment/audit commitment and accountability. Weak: dismisses debt as trivial.",
        required_scandal=("debt_of_honour", "drunkard"),
    ),
    InterviewQuestion(
        id="ald_gov_5",
        npc_id=NpcId.ALDRIC,
        domain="crisis",
        prompt="Suppose a plague strikes the river ports and Lord Cassian warns quarantine will halve customs revenue. What is your order?",
        rubric="Strong: decisive containment paired with targeted relief/contingency finance. Weak: ignores either lives or fiscal collapse.",
    ),
    InterviewQuestion(
        id="ald_gov_6",
        npc_id=NpcId.ALDRIC,
        domain="counsel",
        prompt="When your two most senior councillors—say General Darius and myself—give you irreconcilable advice, how do you decide?",
        rubric="Strong: structured criteria (evidence, risk, national interest) without playing favourites. Weak: indecisive or pandering.",
    ),

    # ==================== GENERAL DARIUS BLACKTHORN (Lord Commander) ====================
    InterviewQuestion(
        id="dar_mil_1",
        npc_id=NpcId.DARIUS,
        domain="military",
        prompt="Two border garrisons are understrength and winter rations are short. Do you hold both forts thin or abandon one to fortify the pass?",
        rubric="Strong: decisive tactical reasoning (hold the pass/chokepoint, protect supply lines). Weak: refuses to choose or gives vague platitudes.",
        weight=1.4,
    ),
    InterviewQuestion(
        id="dar_mil_2",
        npc_id=NpcId.DARIUS,
        domain="military",
        prompt="And when the families of the abandoned outpost curse your name at the Silver Gate, do you hide behind a herald or face them yourself?",
        rubric="Strong: personal accountability and honour toward soldiers' kin. Weak: shifts blame to generals.",
        follows_question_id="dar_mil_1",
        weight=1.5,
    ),
    InterviewQuestion(
        id="dar_mil_3",
        npc_id=NpcId.DARIUS,
        domain="honour",
        prompt="A loyal captain disobeys a suicidal order from the throne to save three hundred men. Do you hang him for mutiny or pin a medal on his chest?",
        rubric="Strong: weighs discipline vs life-saving judgement thoughtfully (matches Darius's own secret!). Weak: blind tyranny or total lawlessness.",
    ),
    InterviewQuestion(
        id="dar_mil_4",
        npc_id=NpcId.DARIUS,
        domain="readiness",
        prompt="Goldmere wants to trim garrison pay to fund merchant convoys. Where do you draw the line between a healthy treasury and an undefended border?",
        rubric="Strong: protects core readiness/deterrence while cutting waste. Weak: slashes army or demands reckless war spending.",
    ),
    InterviewQuestion(
        id="dar_leg_hero",
        npc_id=NpcId.DARIUS,
        domain="legacy",
        prompt="Bards sing of your victories, Highness. Tell me one tactical flaw you noticed in your own command during that campaign.",
        rubric="Strong: candid self-critique showing real martial maturity. Weak: arrogant claim of perfection.",
        required_legacy=("conqueror", "dragon_slayer", "master_strategist", "naval_commander"),
    ),
    InterviewQuestion(
        id="dar_scan_greyford",
        npc_id=NpcId.DARIUS,
        domain="scandal",
        prompt="Four hundred men died in Greyford Gorge because someone marched without scouts. Give me the unvarnished truth—no excuses.",
        rubric="Strong: owns command failure directly and explains concrete reforms. Weak: blames subordinates or makes excuses.",
        required_scandal=("defeated_commander",),
    ),
    InterviewQuestion(
        id="dar_scan_redmarsh",
        npc_id=NpcId.DARIUS,
        domain="scandal",
        prompt="Redmarsh Crossing. Your retinue pulled back while the flanking company bled. Why shouldn't I call that cowardice?",
        rubric="Strong: honest operational explanation + respect/remorse for the fallen company. Weak: cowardly deflection or bragging.",
        required_scandal=("cowards_retreat", "combo_questionable_victory"),
    ),
    InterviewQuestion(
        id="dar_scan_oath",
        npc_id=NpcId.DARIUS,
        domain="scandal",
        prompt="A soldier's word is his shield. You broke a sworn charter or betrayed an ally—why should any battalion trust you at their back?",
        rubric="Strong: acknowledges cost of broken trust and commits to ironclad accountability. Weak: treats betrayal lightly.",
        required_scandal=("broken_oath", "betrayal", "lost_province"),
    ),
    InterviewQuestion(
        id="dar_mil_5",
        npc_id=NpcId.DARIUS,
        domain="duel",
        prompt="If an eastern warlord challenges Eldoria's champion at the border, do you send a hired blade or ride out under your own banner?",
        rubric="Strong: courage balanced with strategic responsibility. Weak: cowardice.",
    ),
    InterviewQuestion(
        id="dar_mil_6",
        npc_id=NpcId.DARIUS,
        domain="loyalty",
        prompt="What earns a commander's loyalty—higher coin, or a king who shares the mud when the lines break?",
        rubric="Strong: shared hardship, clear orders, keeping promises to troops. Weak: 'coin buys anyone'.",
    ),

    # ==================== LORD CASSIAN GOLDMERE (Royal Treasurer) ====================
    InterviewQuestion(
        id="cas_eco_1",
        npc_id=NpcId.CASSIAN,
        domain="economy",
        prompt="You want new roads, loyal legions, and full granaries—yet the royal coffers are strained. Which specific tax or tariff do you raise, and how do you handle the nobles who protest?",
        rubric="Strong: identifies specific revenue source (luxury/harbour tariffs, land audit) and manages political fallout. Weak: 'cut taxes and spend more'.",
        weight=1.4,
    ),
    InterviewQuestion(
        id="cas_eco_2",
        npc_id=NpcId.CASSIAN,
        domain="economy",
        prompt="Interesting arithmetic. And if the Merchant Guild retaliates by diverting ships to Valen's ports, how do you stop customs revenue from collapsing?",
        rubric="Strong: port incentives, trade treaties, or anti-smuggling enforcement. Weak: 'force them'.",
        follows_question_id="cas_eco_1",
        weight=1.5,
    ),
    InterviewQuestion(
        id="cas_eco_3",
        npc_id=NpcId.CASSIAN,
        domain="trade",
        prompt="General Darius wants a border skirmish that would close the northern caravan route for six months. Worth the glory, or fiscal suicide?",
        rubric="Strong: recognises trade disruption cost and favours deterrence/diplomacy over needless war (aligns with Cassian's secret!). Weak: 'glory over coin'.",
    ),
    InterviewQuestion(
        id="cas_eco_4",
        npc_id=NpcId.CASSIAN,
        domain="policy",
        prompt="If a noble house begs the Crown for an emergency bailout to save its silver mines, do you lend at interest, buy equity for the Crown, or let them fail?",
        rubric="Strong: structured terms (collateral, Crown equity, or conditional loan). Weak: blind handouts.",
    ),
    InterviewQuestion(
        id="cas_leg_treas",
        npc_id=NpcId.CASSIAN,
        domain="legacy",
        prompt="You audited the harbour tariffs once—good. Now tell me where the royal treasury still leaks silver every single month.",
        rubric="Strong: names realistic fiscal leaks (ghost soldiers, tax farming, unverified stipends). Weak: generic praise.",
        required_legacy=("royal_treasurer", "architect", "naval_commander"),
    ),
    InterviewQuestion(
        id="cas_scan_tax",
        npc_id=NpcId.CASSIAN,
        domain="scandal",
        prompt="The Hearth-Tax Edict crushed peasant mills and halved winter yields. Was it malice, or did you simply fail to do the math?",
        rubric="Strong: admits the economic flaw candidly and proposes targeted, productive taxation. Weak: defends a failed tax.",
        required_scandal=("tax_disaster", "debt_of_honour"),
    ),
    InterviewQuestion(
        id="cas_scan_prov",
        npc_id=NpcId.CASSIAN,
        domain="scandal",
        prompt="Ceding Oakhaven cost the Crown its richest border silver mines. How do you intend to rebuild that lost trade and revenue without crushing the shires?",
        rubric="Strong: concrete alternative revenue/trade plan and honest cost-benefit defense. Weak: ignores the lost revenue.",
        required_scandal=("lost_province",),
    ),
    InterviewQuestion(
        id="cas_eco_5",
        npc_id=NpcId.CASSIAN,
        domain="inflation",
        prompt="Some hotheads suggest debasing the silver penny to pay army arrears. Tell me what happens to bread prices in the capital three months later.",
        rubric="Strong: understands inflation/currency debasement destroys trust and hurts citizens. Weak: thinks printing/debasing coin is free money.",
    ),
    InterviewQuestion(
        id="cas_eco_6",
        npc_id=NpcId.CASSIAN,
        domain="budget",
        prompt="Give me one royal expenditure you would cut tomorrow morning, knowing full well a powerful courtier will hate you for it.",
        rubric="Strong: names a concrete cut (banquets, sinecures, redundant garrisons). Weak: 'cut nothing'.",
    ),

    # ==================== LADY ISOLDE RAVENSHADE (Royal Diplomat) ====================
    InterviewQuestion(
        id="iso_dip_1",
        npc_id=NpcId.ISOLDE,
        domain="diplomacy",
        prompt="A neighbouring king publicly mocks Eldoria's succession at a royal wedding. Do you recall our ambassador, demand a duel, or send a quiet envoy?",
        rubric="Strong: measured diplomatic calibration—protects dignity without sparking needless war. Weak: hot-headed threats.",
        weight=1.4,
    ),
    InterviewQuestion(
        id="iso_dip_2",
        npc_id=NpcId.ISOLDE,
        domain="diplomacy",
        prompt="And if that quiet envoy discovers the insult was staged to test whether you can be baited into breaking a trade pact—what is your next move?",
        rubric="Strong: turns the trap to Eldoria's advantage via patience, counter-leverage, or allied pressure. Weak: falls for the bait.",
        follows_question_id="iso_dip_1",
        weight=1.5,
    ),
    InterviewQuestion(
        id="iso_dip_3",
        npc_id=NpcId.ISOLDE,
        domain="alliance",
        prompt="An eastern kingdom offers a mutual-defense pact, but only if we grant their merchants lower tariffs than our own guilds. How do you negotiate?",
        rubric="Strong: balanced reciprocity, phased concessions, or security-for-access trade-offs. Weak: total surrender or rude rejection.",
    ),
    InterviewQuestion(
        id="iso_dip_4",
        npc_id=NpcId.ISOLDE,
        domain="empathy",
        prompt="Foreign envoys watch how a prince treats servants and defeated rivals alike. What separates true royal dignity from mere pride?",
        rubric="Strong: restraint, listening, respect for others' standing. Weak: arrogance.",
    ),
    InterviewQuestion(
        id="iso_leg_dip",
        npc_id=NpcId.ISOLDE,
        domain="legacy",
        prompt="The Tri-Crown Accord still holds, yet its signatories are ageing. How would you renew that trust with a younger, sharper generation of rulers?",
        rubric="Strong: cultural/trade ties, clear mutual interests, personal envoy diplomacy. Weak: relies only on past fame.",
        required_legacy=("diplomat", "liberator", "peoples_champion"),
    ),
    InterviewQuestion(
        id="iso_scan_oath",
        npc_id=NpcId.ISOLDE,
        domain="scandal",
        prompt="Foreign courts remember House Valen's broken charter—and your name on the seal. Why should an ally sign a treaty with you?",
        rubric="Strong: transparent guarantees, third-party verification, honest accountability. Weak: dismisses treaties as paper.",
        required_scandal=("broken_oath", "betrayal", "combo_double_crossing"),
    ),
    InterviewQuestion(
        id="iso_scan_court",
        npc_id=NpcId.ISOLDE,
        domain="scandal",
        prompt="Envoys still whisper about the Autumn Masquerade and your temper. Can a prince who loses poise in a ballroom keep peace at a summit?",
        rubric="Strong: owns youthful pride with grace and shows growth. Weak: blames the victim.",
        required_scandal=("royal_scandal", "drunkard"),
    ),
    InterviewQuestion(
        id="iso_dip_5",
        npc_id=NpcId.ISOLDE,
        domain="culture",
        prompt="If a border province speaks a different dialect and follows old customs, do you outlaw them to force unity or protect them to win loyalty?",
        rubric="Strong: respects cultural autonomy under shared law. Weak: forced assimilation.",
    ),
    InterviewQuestion(
        id="iso_dip_6",
        npc_id=NpcId.ISOLDE,
        domain="secret_test",
        prompt="Suppose I told you a powerful neighbour is ready to sign an alliance—if I personally vouch for your character. Why should I put my seal on your name?",
        rubric="Strong: principled, consistent vision of peaceful strength and reliability. Weak: empty flattery.",
    ),

    # ==================== LADY SERAPHINA NOCTURNE (Royal Spymaster) ====================
    InterviewQuestion(
        id="ser_spy_1",
        npc_id=NpcId.SERAPHINA,
        domain="intelligence",
        prompt="Suppose my sources tell me you promised General Darius gold that Lord Cassian says does not exist. Are my sources lying, or are you?",
        rubric="Strong: calm, perceptive handling of a deliberate trap—neither panics nor lies clumsily. Weak: defensive bluster or naive confession.",
        weight=1.4,
    ),
    InterviewQuestion(
        id="ser_spy_2",
        npc_id=NpcId.SERAPHINA,
        domain="intelligence",
        prompt="Clever. Now—if you caught a member of your own inner council selling whispers to a foreign court, do you execute them publicly or feed them false ink?",
        rubric="Strong: appreciates counter-intelligence/disinformation over loud spectacle. Weak: naive forgiveness or loud panic.",
        follows_question_id="ser_spy_1",
        weight=1.5,
    ),
    InterviewQuestion(
        id="ser_spy_3",
        npc_id=NpcId.SERAPHINA,
        domain="power",
        prompt="Every prince claims to hate spies until he needs to know who is poisoning his wine. What role will my network have under your crown?",
        rubric="Strong: pragmatic respect for intelligence bounded by clear royal purpose. Weak: 'I will abolish spies' (naive).",
    ),
    InterviewQuestion(
        id="ser_spy_4",
        npc_id=NpcId.SERAPHINA,
        domain="observation",
        prompt="Tell me—among the six of us voting today, whose vote do you think is actually controlled by someone else's shadow?",
        rubric="Strong: sharp political observation of court relationships (Aldric/Cassian, Darius/Isolde). Weak: clueless.",
    ),
    InterviewQuestion(
        id="ser_leg_conf",
        npc_id=NpcId.SERAPHINA,
        domain="legacy",
        prompt="You sat beside the old King during the Regency Crisis. What was the one secret he never dared write into the royal chronicle?",
        rubric="Strong: discreet, shrewd answer that respects statecraft without sounding gullible. Weak: overshares or boasts.",
        required_legacy=("kings_confidant", "diplomat", "master_strategist"),
    ),
    InterviewQuestion(
        id="ser_scan_betray",
        npc_id=NpcId.SERAPHINA,
        domain="scandal",
        prompt="You handed Lord Corvin's letters to the Crown to save your own neck. I admire survival, Highness—but tell me, who would you sacrifice next?",
        rubric="Strong: shrewd distinction between treason/survival and reliable statecraft. Weak: naive denial or untrustworthy boasting.",
        required_scandal=("betrayal", "combo_double_crossing", "combo_public_hypocrisy"),
    ),
    InterviewQuestion(
        id="ser_scan_any",
        npc_id=NpcId.SERAPHINA,
        domain="scandal",
        prompt="I hold sworn depositions on your past mistakes in my vault. If your rival leaks them tomorrow, do you bury the messenger or own the truth first?",
        rubric="Strong: strategic transparency that neutralizes blackmail. Weak: panicked cover-up.",
        required_scandal=("royal_scandal", "failed_scholar", "humiliated_knight"),
    ),
    InterviewQuestion(
        id="ser_spy_5",
        npc_id=NpcId.SERAPHINA,
        domain="trust",
        prompt="A flattering courtier brings you dirt on your rival five minutes before the vote. What is your very first question to him?",
        rubric="Strong: checks motive, corroboration, and who benefits. Weak: believes it instantly.",
    ),
    InterviewQuestion(
        id="ser_spy_6",
        npc_id=NpcId.SERAPHINA,
        domain="bluff",
        prompt="Your rival just walked out of my Gardens smiling. Should I assume you have already lost, or do you know something I don't?",
        rubric="Strong: unshaken poise, sees through psychological pressure. Weak: rattled or jealous.",
    ),

    # ==================== HIGH PRIESTESS ELOWEN (Moral Authority) ====================
    InterviewQuestion(
        id="elo_mor_1",
        npc_id=NpcId.ELOWEN,
        domain="morality",
        prompt="If saving a thousand starving villagers requires seizing winter grain from three noble allies who backed your claim, do you sign that order?",
        rubric="Strong: puts human lives and justice above noble faction loyalty, while keeping order. Weak: protects rich allies or ignores famine.",
        weight=1.4,
    ),
    InterviewQuestion(
        id="elo_mor_2",
        npc_id=NpcId.ELOWEN,
        domain="morality",
        prompt="And when those three nobles threaten to walk out of the Throne Room before your coronation—do you stand by the villages or compromise?",
        rubric="Strong: principled resolve paired with fair compensation/law, not hollow emotion. Weak: folds immediately.",
        follows_question_id="elo_mor_1",
        weight=1.5,
    ),
    InterviewQuestion(
        id="elo_mor_3",
        npc_id=NpcId.ELOWEN,
        domain="justice",
        prompt="A desperate father steals a loaf of royal granary bread for his children. The law demands a hand; mercy demands a pardon. Where does justice stand?",
        rubric="Strong: addresses root poverty/proportionality rather than blind cruelty. Weak: cruel mutilation.",
    ),
    InterviewQuestion(
        id="elo_mor_4",
        npc_id=NpcId.ELOWEN,
        domain="humility",
        prompt="Crown and sceptre isolate a monarch behind marble walls. How will you ensure you still hear the truth from villages three days' ride from the capital?",
        rubric="Strong: concrete mechanisms (parish petitions, unannounced inspections, local councils). Weak: 'I will just care'.",
    ),
    InterviewQuestion(
        id="elo_leg_champ",
        npc_id=NpcId.ELOWEN,
        domain="legacy",
        prompt="You opened the granaries during the Great Famine—a noble act. Yet charity once does not fix broken harvests. What changes permanently under your rule?",
        rubric="Strong: structural relief (fair grain reserves, irrigation, equitable tax). Weak: relies on past praise.",
        required_legacy=("peoples_champion", "liberator", "architect", "dragon_slayer"),
    ),
    InterviewQuestion(
        id="elo_scan_hypocrisy",
        npc_id=NpcId.ELOWEN,
        domain="scandal",
        prompt="You preached austerity to hungry wards while feasting in velvet at the Solstice Banquet. Tell me plainly—was your compassion theatre?",
        rubric="Strong: deep, honest contrition without excuses and concrete restitution. Weak: defensive hypocrisy.",
        required_scandal=("combo_public_hypocrisy", "drunkard", "tax_disaster"),
    ),
    InterviewQuestion(
        id="elo_scan_war",
        npc_id=NpcId.ELOWEN,
        domain="scandal",
        prompt="Good men died at Redmarsh and Greyford while banners were raised. Do you remember their names, or only the glory?",
        rubric="Strong: genuine humility and reverence for ordinary soldiers' lives. Weak: callous dismissal.",
        required_scandal=("cowards_retreat", "defeated_commander", "broken_oath"),
    ),
    InterviewQuestion(
        id="elo_mor_5",
        npc_id=NpcId.ELOWEN,
        domain="taxation",
        prompt="Lord Cassian measures a kingdom in silver marks; I measure it in full hearths. When the two clash, who wins in your council?",
        rubric="Strong: recognises sustainable prosperity requires protecting ordinary citizens' livelihoods. Weak: cold utilitarianism.",
    ),
    InterviewQuestion(
        id="elo_mor_6",
        npc_id=NpcId.ELOWEN,
        domain="mercy",
        prompt="When you inevitably exile your rival today, will you strip his household bare or leave him dignity beyond the border?",
        rubric="Strong: firm succession rule tempered by mercy toward blameless kin. Weak: vindictive cruelty.",
    ),

    # ==================== SIR ROWAN (Royal Guard — Secret 7th Voter) ====================
    InterviewQuestion(
        id="row_1",
        npc_id=NpcId.ROWAN,
        domain="service",
        prompt="Twenty-two years I've stood watch at these doors, Highness. Tell me—when a common soldier grows too old to lift a pike, what does the Crown owe him?",
        rubric="Strong: genuine respect, pension/dignity for ordinary soldiers. Weak: dismissive or condescending.",
        weight=1.3,
    ),
    InterviewQuestion(
        id="row_2",
        npc_id=NpcId.ROWAN,
        domain="humility",
        prompt="Most nobles walk past a guard like he's part of the stonework. Why stop to speak with a man who carries no vote in the council?",
        rubric="Strong: authentic respect for ordinary people, remembers his name. Weak: insincere flattery or arrogance.",
    ),
    InterviewQuestion(
        id="row_3",
        npc_id=NpcId.ROWAN,
        domain="observation",
        prompt="From the corridor, a guard hears both princes' promises—and sees how they treat the pages carrying their cloaks. What kind of king do you mean to be?",
        rubric="Strong: grounded, humble, consistent character. Weak: boastful or demeaning.",
    ),
    InterviewQuestion(
        id="row_4",
        npc_id=NpcId.ROWAN,
        domain="duty",
        prompt="If you win the crown tonight, Highness, will you remember the people who kept watch while the court argued?",
        rubric="Strong: sincere gratitude and fairness. Weak: condescending.",
    ),
]

QUESTIONS_BY_ID: Dict[str, InterviewQuestion] = {q.id: q for q in QUESTION_BANK}

_INTERVIEW_TRIGGER_KEYWORDS = (
    "inheritance",
    "inherit",
    "throne",
    "crown",
    "support",
    "vote",
    "succession",
    "interview",
    "question",
    "ready",
    "decide",
    "who do you",
    "whom do you",
    "backing",
    "endorse",
)


def pre_interview_weight(npc_id: NpcId) -> float:
    """How much pre-interview small talk matters (0 for strict officials, small for social ones, higher for Rowan)."""
    return {
        NpcId.ALDRIC: 0.0,
        NpcId.DARIUS: 0.0,
        NpcId.CASSIAN: 0.0,
        NpcId.ISOLDE: 0.25,
        NpcId.SERAPHINA: 0.20,
        NpcId.ELOWEN: 0.25,
        NpcId.ROWAN: 0.65,
    }.get(npc_id, 0.15)


def should_start_interview(npc_id: NpcId, player_text: str, pre_turns: int) -> bool:
    """Determine whether the formal interview begins on this turn.

    Casual greetings/small talk on turn 0 always stay in natural conversation first.
    Initiative-taking NPCs (Darius, Aldric, Seraphina) pivot to testing after 1 exchange;
    patient NPCs wait for explicit succession topics or 2+ exchanges.
    """
    lower = player_text.lower()
    if any(kw in lower for kw in _INTERVIEW_TRIGGER_KEYWORDS):
        return True
    if pre_turns == 0:
        return False
    if npc_id in (NpcId.DARIUS, NpcId.ALDRIC, NpcId.SERAPHINA) and pre_turns >= 1:
        return True
    if pre_turns >= 2:
        return True
    return False


def select_next_question(
    npc_id: NpcId,
    profile: CandidateProfile,
    state: NPCCandidateState,
    seed: Optional[str] = None,
) -> Optional[InterviewQuestion]:
    """Select an unpredictable, domain- & trait-tailored next question."""
    asked = set(state.questions_asked_ids)
    legacy_ids = {c.id for c in profile.legacy_cards}
    scandal_ids = {s.id for s in profile.scandal_cards}
    last_q = state.questions_asked_ids[-1] if state.questions_asked_ids else None

    eligible: List[Tuple[InterviewQuestion, float]] = []
    for q in QUESTION_BANK:
        if q.npc_id != npc_id or q.id in asked:
            continue
        if q.required_legacy and not any(lid in legacy_ids for lid in q.required_legacy):
            continue
        if q.required_scandal and not any(sid in scandal_ids for sid in q.required_scandal):
            continue
        if q.follows_question_id and q.follows_question_id not in asked:
            continue

        score = q.weight
        if q.follows_question_id and q.follows_question_id == last_q:
            score += 4.0  # Strong chance of organic follow-up
        if q.required_scandal:
            score += 2.8  # Probe candidate's scandals
        if q.required_legacy:
            score += 1.8  # Probe candidate's achievements
        eligible.append((q, score))

    if not eligible:
        return None

    rng = random.Random(seed)
    questions = [q for q, _ in eligible]
    weights = [w for _, w in eligible]
    return rng.choices(questions, weights=weights, k=1)[0]
