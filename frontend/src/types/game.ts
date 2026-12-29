export type MatchPhase =
  | "lobby"
  | "drafting"
  | "prologue"
  | "active"
  | "finalising"
  | "completed";

export type LocationId =
  | "throne_room"
  | "war_council"
  | "royal_archives"
  | "royal_gardens";

export type NpcId =
  | "aldric"
  | "darius"
  | "cassian"
  | "isolde"
  | "seraphina"
  | "elowen"
  | "rowan";

export interface LegacyCard {
  id: string;
  name: string;
  description: string;
  rarity: "common" | "rare" | "legendary";
  achievement_value: number;
  risk_level: number;
  historical_consequences: string;
  admired_by: NpcId[];
  scandal_associations: string[];
}

export interface ScandalCard {
  id: string;
  name: string;
  description: string;
  severity: number;
  historical_explanation: string;
  witnesses_or_evidence: string;
  relevant_npc_reactions: Record<string, string>;
  defense_angles: string[];
  tags: string[];
  is_combination: boolean;
  combo_source?: string[] | null;
}

export interface CandidateProfile {
  player_id: string;
  display_name: string;
  title: string;
  legacy_cards: LegacyCard[];
  scandal_cards: ScandalCard[];
  draft_round_1: LegacyCard[];
  draft_round_2: LegacyCard[];
  draft_round_1_locked?: boolean;
  draft_round_1_picks?: string[];
  draft_completed: boolean;
}

export interface NPCPresent {
  id: NpcId;
  name: string;
  title: string;
  opening_line: string;
  personality: string[];
}

export interface NPCVoteDetail {
  npc_id: NpcId;
  npc_name: string;
  npc_title: string;
  voted_for_player_id: string;
  voted_for_name: string;
  raw_diff: number;
  adjusted_preference: number;
  reasoning: string;
}

export interface VotingResult {
  match_id: string;
  winner_player_id: string;
  winner_name: string;
  loser_player_id: string;
  loser_name: string;
  votes_p1: number;
  votes_p2: number;
  was_tie: boolean;
  rowan_tiebreak_used: boolean;
  rowan_winner_id?: string | null;
  rowan_reason?: string | null;
  npc_votes: NPCVoteDetail[];
  ending_tier: string;
  epilogue_narrative: string;
}

export interface PlayerSafeSnapshot {
  match_id: string;
  room_code: string;
  phase: MatchPhase;
  remaining_seconds: number;
  end_timestamp: number | null;
  player: {
    player_id: string;
    display_name: string;
    slot: number;
    current_location: LocationId;
    ready: boolean;
    profile: CandidateProfile;
  };
  opponent: {
    display_name: string;
    ready: boolean;
    is_ai_opponent: boolean;
    current_location: LocationId;
    pos_x: number;
    pos_y: number;
  } | null;
  npcs_here: NPCPresent[];
  voting_result: VotingResult | null;
}

export interface ChatMessage {
  id: string;
  role: "player" | "npc" | "system";
  npc_id?: NpcId;
  npc_name?: string;
  text: string;
  streaming?: boolean;
  guardrail_flagged?: boolean;
}
