"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import CastleCourtScreen from "@/components/CastleCourtScreen";
import { RivalPresenceState } from "@/components/CastleCanvas";
import CeremonyScreen from "@/components/CeremonyScreen";
import DraftingScreen from "@/components/DraftingScreen";
import LobbyScreen from "@/components/LobbyScreen";
import PrologueScreen from "@/components/PrologueScreen";
import { api, AuthMatchResponse, getWsBase } from "@/lib/api";
import { ChatMessage, NpcId, PlayerSafeSnapshot } from "@/types/game";

export interface NpcInterviewMeta {
  status: string;
  questionsAsked: number;
  maxQuestions: number;
  remainingSeconds: number;
}

export default function HomePage() {
  const [token, setToken] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<PlayerSafeSnapshot | null>(null);
  const [messagesByNpc, setMessagesByNpc] = useState<Record<string, ChatMessage[]>>({});
  const [interviewByNpc, setInterviewByNpc] = useState<Record<string, NpcInterviewMeta>>({});
  const [rivalPresence, setRivalPresence] = useState<RivalPresenceState | null>(null);
  const [rivalBanner, setRivalBanner] = useState<string | null>(null);
  const [aiFallbackActive, setAiFallbackActive] = useState(false);
  const wsRef = useRef<WebSocket | null>(null);
  const lastEventIdRef = useRef<string | null>(null);
  const moveSeqRef = useRef(0);
  const ackedSeqRef = useRef(0);
  const latestTargetLocRef = useRef<PlayerSafeSnapshot["player"]["current_location"] | null>(null);

  const handleOptimisticUpdate = useCallback((snap: PlayerSafeSnapshot) => {
    setSnapshot(snap);
  }, []);

  const handleJoined = (auth: AuthMatchResponse) => {
    setToken(auth.token);
    setSnapshot(auth.state);
    setMessagesByNpc({});
    try {
      sessionStorage.setItem(
        "last_crown_session",
        JSON.stringify({ match_id: auth.match_id, token: auth.token })
      );
    } catch {
      // Ignore storage errors
    }
  };

  // Restore session seamlessly on browser refresh
  useEffect(() => {
    try {
      const raw = sessionStorage.getItem("last_crown_session");
      if (!raw) return;
      const saved = JSON.parse(raw) as { match_id?: string; token?: string };
      if (!saved.match_id || !saved.token) return;
      api
        .getMatch(saved.match_id, saved.token)
        .then((snap) => {
          setToken(saved.token!);
          setSnapshot(snap);
        })
        .catch(() => {
          sessionStorage.removeItem("last_crown_session");
        });
    } catch {
      // Ignore corrupt sessionStorage
    }
  }, []);

  const seedNpcHistory = useCallback((npcId: NpcId, turns: ChatMessage[]) => {
    setMessagesByNpc((prev) => ({ ...prev, [npcId]: turns }));
  }, []);

  const matchId = snapshot?.match_id ?? null;
  const matchPhase = snapshot?.phase ?? null;

  useEffect(() => {
    if (!matchId || !token) return;
    if (matchPhase === "completed") return;

    const wsUrl = `${getWsBase()}/ws/${matchId}`;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

    ws.onopen = () => {
      ws.send(
        JSON.stringify({
          type: "auth",
          token,
          last_event_id: lastEventIdRef.current,
        })
      );
    };

    const heartbeat = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send(JSON.stringify({ type: "heartbeat" }));
      }
    }, 15000);

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data);
        if (msg.event_id) {
          lastEventIdRef.current = msg.event_id;
        }

        if (msg.type === "state_snapshot") {
          const incoming = msg.payload as PlayerSafeSnapshot;
          if (ackedSeqRef.current < moveSeqRef.current && latestTargetLocRef.current) {
            setSnapshot((prev) =>
              prev
                ? {
                    ...incoming,
                    player: { ...incoming.player, current_location: latestTargetLocRef.current! },
                    npcs_here: prev.npcs_here,
                  }
                : incoming
            );
          } else {
            setSnapshot(incoming);
          }
        } else if (msg.type === "match_phase_changed" || msg.type === "match_started") {
          api
            .getMatch(matchId, token)
            .then((incoming) => {
              if (ackedSeqRef.current < moveSeqRef.current && latestTargetLocRef.current) {
                setSnapshot((prev) =>
                  prev
                    ? {
                        ...incoming,
                        player: { ...incoming.player, current_location: latestTargetLocRef.current! },
                        npcs_here: prev.npcs_here,
                      }
                    : incoming
                );
              } else {
                setSnapshot(incoming);
              }
            })
            .catch(() => {});
        } else if (msg.type === "location_changed") {
          const { location, npcs_here, client_seq } = msg.payload as {
            location: PlayerSafeSnapshot["player"]["current_location"];
            npcs_here?: PlayerSafeSnapshot["npcs_here"];
            client_seq?: number | null;
          };
          if (typeof client_seq === "number") {
            if (client_seq < moveSeqRef.current) {
              return;
            }
            ackedSeqRef.current = Math.max(ackedSeqRef.current, client_seq);
            latestTargetLocRef.current = null;
          } else if (ackedSeqRef.current < moveSeqRef.current && latestTargetLocRef.current && location !== latestTargetLocRef.current) {
            return;
          }
          setSnapshot((prev) =>
            prev
              ? {
                  ...prev,
                  player: { ...prev.player, current_location: location },
                  npcs_here: npcs_here ?? prev.npcs_here,
                }
              : prev
          );
        } else if (msg.type === "rival_presence") {
          const rp = msg.payload as {
            display_name: string;
            location: RivalPresenceState["location"];
            from_location: string;
            x: number;
            y: number;
          };
          setRivalPresence({
            display_name: rp.display_name,
            location: rp.location,
            x: rp.x,
            y: rp.y,
          });
        } else if (msg.type === "conclude_requested") {
          setRivalBanner(`${msg.payload.requested_by} is ready to conclude & vote!`);
          setTimeout(() => setRivalBanner(null), 5000);
        } else if (msg.type === "match_completed") {
          api.getMatch(matchId, token).then(setSnapshot).catch(() => {});
        } else if (msg.type === "npc_token") {
          const { npc_id, message_id, token: tok } = msg.payload;
          const streamId = `stream_${message_id}`;
          setMessagesByNpc((prev) => {
            const list = prev[npc_id] || [];
            const idx = list.findIndex((m) => m.id === streamId);
            if (idx === -1) {
              return {
                ...prev,
                [npc_id]: [
                  ...list,
                  { id: streamId, role: "npc", npc_id, text: tok, streaming: true },
                ],
              };
            }
            const updated = [...list];
            updated[idx] = { ...updated[idx], text: updated[idx].text + tok };
            return { ...prev, [npc_id]: updated };
          });
        } else if (msg.type === "npc_response") {
          const {
            npc_id,
            npc_name,
            dialogue,
            message_id,
            guardrail_flagged,
            interview_status,
            questions_asked,
            max_questions,
            interview_remaining_seconds,
            ai_fallback,
          } = msg.payload;
          if (typeof ai_fallback === "boolean") {
            setAiFallbackActive(ai_fallback);
          }
          if (interview_status) {
            setInterviewByNpc((prev) => ({
              ...prev,
              [npc_id]: {
                status: interview_status,
                questionsAsked: questions_asked ?? prev[npc_id]?.questionsAsked ?? 0,
                maxQuestions: max_questions ?? prev[npc_id]?.maxQuestions ?? 4,
                remainingSeconds:
                  interview_remaining_seconds ?? prev[npc_id]?.remainingSeconds ?? 180,
              },
            }));
          }
          const streamId = `stream_${message_id}`;
          setMessagesByNpc((prev) => {
            const list = prev[npc_id] || [];
            const idx = list.findIndex((m) => m.id === streamId);
            const finalMsg: ChatMessage = {
              id: `npc_${message_id}`,
              role: "npc",
              npc_id,
              npc_name,
              text: dialogue,
              streaming: false,
              guardrail_flagged: Boolean(guardrail_flagged),
            };
            if (idx !== -1) {
              const updated = [...list];
              updated[idx] = finalMsg;
              return { ...prev, [npc_id]: updated };
            }
            return { ...prev, [npc_id]: [...list, finalMsg] };
          });
        }
      } catch {
        // Ignore malformed WS frame
      }
    };

    return () => {
      clearInterval(heartbeat);
      ws.close();
      wsRef.current = null;
    };
  }, [matchId, matchPhase, token]);

  const sendWsMessage = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      if (payload.type === "move_location" && typeof payload.location === "string") {
        moveSeqRef.current += 1;
        latestTargetLocRef.current = payload.location as PlayerSafeSnapshot["player"]["current_location"];
        ws.send(JSON.stringify({ ...payload, client_seq: moveSeqRef.current }));
        return true;
      }
      ws.send(JSON.stringify(payload));
      return true;
    }
    return false;
  }, []);

  if (!snapshot || !token) {
    return <LobbyScreen onJoined={handleJoined} />;
  }

  if (snapshot.phase === "lobby") {
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="royal-panel max-w-md rounded-2xl p-8 text-center">
          <div className="text-xs font-bold uppercase tracking-widest text-gold">
            Waiting for Rival Candidate
          </div>
          <h2 className="mt-2 font-serif text-3xl font-bold text-gold-bright">
            Room Code: <span className="font-mono">{snapshot.room_code}</span>
          </h2>
          <p className="mt-2 text-sm text-parchment/75">
            Share this 6-character code with the second player so they can join the succession
            trial.
          </p>
        </div>
      </div>
    );
  }

  if (snapshot.phase === "drafting") {
    return (
      <DraftingScreen snapshot={snapshot} token={token} onUpdated={setSnapshot} />
    );
  }

  if (snapshot.phase === "prologue") {
    return (
      <PrologueScreen snapshot={snapshot} token={token} onStarted={setSnapshot} />
    );
  }

  if (snapshot.phase === "completed" && snapshot.voting_result) {
    return (
      <CeremonyScreen
        snapshot={snapshot}
        onPlayAgain={() => {
          try {
            sessionStorage.removeItem("last_crown_session");
          } catch {
            // Ignore storage errors
          }
          setSnapshot(null);
          setToken(null);
          setMessagesByNpc({});
        }}
      />
    );
  }

  return (
    <CastleCourtScreen
      snapshot={snapshot}
      token={token}
      onSendWsMessage={sendWsMessage}
      messagesByNpc={messagesByNpc}
      onSeedNpcHistory={seedNpcHistory}
      onUpdated={handleOptimisticUpdate}
      rivalPresence={rivalPresence}
      rivalBanner={rivalBanner}
      interviewByNpc={interviewByNpc}
      aiFallbackActive={aiFallbackActive}
    />
  );
}
