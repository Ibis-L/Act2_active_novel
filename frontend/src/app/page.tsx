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
  const wsRef = useRef<WebSocket | null>(null);
  const lastEventIdRef = useRef<string | null>(null);

  const handleJoined = (auth: AuthMatchResponse) => {
    setToken(auth.token);
    setSnapshot(auth.state);
    setMessagesByNpc({});
  };

  const seedNpcHistory = useCallback((npcId: NpcId, turns: ChatMessage[]) => {
    setMessagesByNpc((prev) => ({ ...prev, [npcId]: turns }));
  }, []);

  // Poll occasionally while waiting in lobby/drafting/prologue so phase transitions sync even before active WS
  useEffect(() => {
    if (!snapshot || !token) return;
    if (snapshot.phase === "completed") return;

    const wsUrl = `${getWsBase()}/ws/${snapshot.match_id}?token=${encodeURIComponent(token)}${
      lastEventIdRef.current ? `&last_event_id=${encodeURIComponent(lastEventIdRef.current)}` : ""
    }`;

    const ws = new WebSocket(wsUrl);
    wsRef.current = ws;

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
          setSnapshot(msg.payload);
        } else if (msg.type === "match_phase_changed" || msg.type === "match_started") {
          api.getMatch(snapshot.match_id, token).then(setSnapshot).catch(() => {});
        } else if (msg.type === "location_changed") {
          api.getMatch(snapshot.match_id, token).then(setSnapshot).catch(() => {});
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
          if (rp.from_location !== rp.location) {
            const roomLabel = rp.location.replace("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
            setRivalBanner(`${rp.display_name} moved to ${roomLabel}`);
            setTimeout(() => setRivalBanner(null), 3500);
          }
        } else if (msg.type === "match_completed") {
          api.getMatch(snapshot.match_id, token).then(setSnapshot).catch(() => {});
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
          } = msg.payload;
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
  }, [snapshot?.match_id, token]);

  const sendWsMessage = useCallback((payload: Record<string, unknown>) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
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
      onUpdated={setSnapshot}
      rivalPresence={rivalPresence}
      rivalBanner={rivalBanner}
      interviewByNpc={interviewByNpc}
    />
  );
}
