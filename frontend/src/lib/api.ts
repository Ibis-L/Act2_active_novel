import { LocationId, NpcId, PlayerSafeSnapshot } from "@/types/game";

const API_BASE =
  process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export function getWsBase(): string {
  if (process.env.NEXT_PUBLIC_WS_URL) {
    return process.env.NEXT_PUBLIC_WS_URL;
  }
  return API_BASE.replace(/^http/, "ws");
}

async function req<T>(
  path: string,
  options: RequestInit = {},
  token?: string
): Promise<T> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers["X-Player-Token"] = token;
  }
  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ detail: res.statusText }));
    throw new Error(err.detail || "Request failed");
  }
  return res.json();
}

export interface AuthMatchResponse {
  match_id: string;
  room_code: string;
  player_id: string;
  token: string;
  state: PlayerSafeSnapshot;
}

export const api = {
  createMatch: (playerName: string, soloAiOpponent: boolean, groqApiKey?: string) =>
    req<AuthMatchResponse>("/api/matches", {
      method: "POST",
      body: JSON.stringify({
        player_name: playerName,
        solo_ai_opponent: soloAiOpponent,
        ...(groqApiKey?.trim() ? { groq_api_key: groqApiKey.trim() } : {}),
      }),
    }),

  joinMatch: (roomCode: string, playerName: string, groqApiKey?: string) =>
    req<AuthMatchResponse>("/api/matches/join", {
      method: "POST",
      body: JSON.stringify({
        room_code: roomCode.toUpperCase(),
        player_name: playerName,
        ...(groqApiKey?.trim() ? { groq_api_key: groqApiKey.trim() } : {}),
      }),
    }),

  getMatch: (matchId: string, token: string) =>
    req<PlayerSafeSnapshot>(`/api/matches/${matchId}`, {}, token),

  lockDraftRound1: (matchId: string, token: string, selectedCardIds: string[]) =>
    req<PlayerSafeSnapshot>(
      `/api/matches/${matchId}/draft/round1`,
      {
        method: "POST",
        body: JSON.stringify({ selected_card_ids: selectedCardIds }),
      },
      token
    ),

  submitDraft: (matchId: string, token: string, selectedCardIds: string[]) =>
    req<PlayerSafeSnapshot>(
      `/api/matches/${matchId}/draft`,
      {
        method: "POST",
        body: JSON.stringify({ selected_card_ids: selectedCardIds }),
      },
      token
    ),

  startMatch: (matchId: string, token: string) =>
    req<PlayerSafeSnapshot>(
      `/api/matches/${matchId}/start`,
      { method: "POST" },
      token
    ),

  moveLocation: (matchId: string, token: string, location: LocationId) =>
    req<PlayerSafeSnapshot>(
      `/api/matches/${matchId}/move`,
      {
        method: "POST",
        body: JSON.stringify({ location }),
      },
      token
    ),

  getNpcHistory: (matchId: string, token: string, npcId: NpcId) =>
    req<{
      npc_id: string;
      interview_status?: string;
      questions_asked?: number;
      max_questions?: number;
      turns: Array<{ turn_id: string; role: string; text: string }>;
    }>(
      `/api/matches/${matchId}/npcs/${npcId}/history`,
      {},
      token
    ),

  concludeMatch: (matchId: string, token: string) =>
    req<PlayerSafeSnapshot>(
      `/api/matches/${matchId}/conclude`,
      { method: "POST" },
      token
    ),
};
