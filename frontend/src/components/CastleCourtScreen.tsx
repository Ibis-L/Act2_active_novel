"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Clock,
  Crown,
  FileText,
  Footprints,
  MessageSquare,
  Send,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { soundEngine } from "@/lib/sound";
import CastleCanvas, { RivalPresenceState } from "@/components/CastleCanvas";
import NpcPortrait from "@/components/NpcPortrait";
import type { NpcInterviewMeta } from "@/app/page";
import {
  ChatMessage,
  LocationId,
  NPCPresent,
  NpcId,
  PlayerSafeSnapshot,
} from "@/types/game";

interface Props {
  snapshot: PlayerSafeSnapshot;
  token: string;
  onSendWsMessage: (payload: Record<string, unknown>) => boolean;
  messagesByNpc: Record<string, ChatMessage[]>;
  onSeedNpcHistory: (npcId: NpcId, turns: ChatMessage[]) => void;
  onUpdated: (snap: PlayerSafeSnapshot) => void;
  rivalPresence: RivalPresenceState | null;
  rivalBanner: string | null;
  interviewByNpc: Record<string, NpcInterviewMeta>;
  aiFallbackActive?: boolean;
}

const ROOM_TITLES: Record<LocationId, string> = {
  throne_room: "The King's Throne Room",
  war_council: "The War Council",
  royal_archives: "The Royal Archives",
  royal_gardens: "The Royal Gardens",
};

const OPTIMISTIC_ROOM_NPCS: Record<LocationId, NPCPresent[]> = {
  throne_room: [],
  war_council: [
    {
      id: "aldric",
      name: "Lord Aldric Veyne",
      title: "Grand Chancellor",
      opening_line:
        "The War Council is no place for flattering slogans, Your Highness. How will you govern Eldoria when the applause fades?",
      personality: ["Calculating", "Intelligent", "Formal", "Observant", "Patient"],
    },
    {
      id: "darius",
      name: "General Darius Blackthorn",
      title: "Lord Commander",
      opening_line:
        "Stand straight, Highness. If you want my vote in the War Council, prove you have the spine to command.",
      personality: ["Aggressive", "Disciplined", "Straightforward", "Courageous", "Proud"],
    },
  ],
  royal_archives: [
    {
      id: "cassian",
      name: "Lord Cassian Goldmere",
      title: "Royal Treasurer",
      opening_line:
        "Welcome to the Archives, Your Highness. Every grand promise costs silver—let us see if your arithmetic survives contact with reality.",
      personality: ["Practical", "Calculating", "Financially intelligent", "Sarcastic", "Cautious"],
    },
    {
      id: "isolde",
      name: "Lady Isolde Ravenshade",
      title: "Royal Diplomat",
      opening_line:
        "A pleasant evening in the Archives, Your Highness. Tell me—when a rival court tests your pride, do you answer with steel or statecraft?",
      personality: ["Charming", "Sophisticated", "Diplomatic", "Empathetic", "Observant"],
    },
  ],
  royal_gardens: [
    {
      id: "seraphina",
      name: "Lady Seraphina Nocturne",
      title: "Royal Spymaster",
      opening_line:
        "The Gardens have many ears, Your Highness. Let us see whether you notice the thorns before you reach for the rose.",
      personality: ["Mysterious", "Witty", "Observant", "Manipulative", "Psychologically intelligent"],
    },
    {
      id: "elowen",
      name: "High Priestess Elowen",
      title: "Moral Authority",
      opening_line:
        "Peace be with you in the Gardens, Your Highness. The crown shines brightly, yet it is the villages in the dark that feel its weight.",
      personality: ["Wise", "Compassionate", "Patient", "Principled", "Observant"],
    },
  ],
};

export default function CastleCourtScreen({
  snapshot,
  token,
  onSendWsMessage,
  messagesByNpc,
  onSeedNpcHistory,
  onUpdated,
  rivalPresence,
  rivalBanner,
  interviewByNpc,
  aiFallbackActive = false,
}: Props) {
  const [selectedNpcId, setSelectedNpcId] = useState<NpcId | null>(null);
  const [chatOpen, setChatOpen] = useState(false);
  const [inputText, setInputText] = useState("");
  const [showDossier, setShowDossier] = useState(false);
  const [remaining, setRemaining] = useState(snapshot.remaining_seconds);
  const [concluding, setConcluding] = useState(false);
  const [muted, setMuted] = useState(false);
  const chatEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setRemaining(snapshot.remaining_seconds);
  }, [snapshot.remaining_seconds]);

  useEffect(() => {
    const timer = setInterval(() => {
      if (snapshot.end_timestamp) {
        const left = Math.max(0, Math.floor(snapshot.end_timestamp - Date.now() / 1000));
        setRemaining(left);
      } else {
        setRemaining((r) => Math.max(0, r - 1));
      }
    }, 1000);
    return () => clearInterval(timer);
  }, [snapshot.end_timestamp]);

  // Close dialogue panel if moving to a room where selected NPC isn't present
  useEffect(() => {
    const idsHere = snapshot.npcs_here.map((n) => n.id);
    if (selectedNpcId && !idsHere.includes(selectedNpcId)) {
      setSelectedNpcId(null);
      setChatOpen(false);
    }
  }, [snapshot.npcs_here, selectedNpcId]);

  // Load history when opening an NPC conversation
  useEffect(() => {
    if (!selectedNpcId) return;
    if ((messagesByNpc[selectedNpcId]?.length || 0) > 0) return;

    const npcMeta = snapshot.npcs_here.find((n) => n.id === selectedNpcId);
    api
      .getNpcHistory(snapshot.match_id, token, selectedNpcId)
      .then((res) => {
        if (res.turns.length > 0) {
          onSeedNpcHistory(
            selectedNpcId,
            res.turns.map((t) => ({
              id: t.turn_id,
              role: t.role === "player" ? "player" : "npc",
              npc_id: selectedNpcId,
              npc_name: npcMeta?.name,
              text: t.text,
            }))
          );
        }
      })
      .catch(() => {});
  }, [selectedNpcId, snapshot.match_id, snapshot.npcs_here, token, messagesByNpc, onSeedNpcHistory]);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messagesByNpc, selectedNpcId, chatOpen]);

  const selectedNpc: NPCPresent | undefined = snapshot.npcs_here.find(
    (n) => n.id === selectedNpcId
  );
  const currentChat = selectedNpcId ? messagesByNpc[selectedNpcId] || [] : [];

  const mins = String(Math.floor(remaining / 60)).padStart(2, "0");
  const secs = String(remaining % 60).padStart(2, "0");

  const handleEnterDoor = useCallback(
    async (loc: LocationId) => {
      if (loc === snapshot.player.current_location) return;
      soundEngine.playDoorTransition();
      // Optimistically switch chamber immediately so door transitions feel instant
      onUpdated({
        ...snapshot,
        player: { ...snapshot.player, current_location: loc },
        npcs_here: OPTIMISTIC_ROOM_NPCS[loc] || [],
      });
      const sent = onSendWsMessage({ type: "move_location", location: loc });
      if (!sent) {
        const updated = await api.moveLocation(snapshot.match_id, token, loc);
        onUpdated(updated);
      }
    },
    [snapshot, token, onSendWsMessage, onUpdated]
  );

  const handleSelectNpc = useCallback((id: NpcId) => {
    soundEngine.playMessageChime();
    setSelectedNpcId(id);
    setChatOpen(true);
  }, []);

  const handleWalk = useCallback(
    (x: number, y: number) => {
      onSendWsMessage({ type: "player_walk", pos_x: x, pos_y: y });
    },
    [onSendWsMessage]
  );

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedNpcId || !inputText.trim()) return;
    const text = inputText.trim();
    const msgId = `m_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    onSeedNpcHistory(selectedNpcId, [...currentChat, { id: msgId, role: "player", text }]);
    onSendWsMessage({
      type: "player_message",
      match_id: snapshot.match_id,
      npc_id: selectedNpcId,
      message_id: msgId,
      text,
    });
    setInputText("");
  };

  const handleConclude = async () => {
    setConcluding(true);
    try {
      const res = await api.concludeMatch(snapshot.match_id, token);
      onUpdated(res);
    } finally {
      setConcluding(false);
    }
  };

  const activeRival: RivalPresenceState | null = rivalPresence
    ? rivalPresence
    : snapshot.opponent
      ? {
          display_name: snapshot.opponent.display_name,
          location: snapshot.opponent.current_location,
          x: snapshot.opponent.pos_x,
          y: snapshot.opponent.pos_y,
        }
      : null;

  return (
    <div className="relative h-screen w-screen overflow-hidden bg-obsidian">
      {/* Full-Screen 2D Castle Canvas */}
      <div className="h-full w-full p-2 sm:p-3">
        <CastleCanvas
          location={snapshot.player.current_location}
          npcsHere={snapshot.npcs_here}
          selectedNpcId={selectedNpcId}
          rival={activeRival}
          onSelectNpc={handleSelectNpc}
          onEnterDoor={handleEnterDoor}
          onWalk={handleWalk}
        />
      </div>

      {/* Top Floating Royal HUD */}
      <header className="pointer-events-none fixed inset-x-0 top-4 z-20 mx-auto flex max-w-[96vw] flex-wrap items-center justify-between gap-2 px-3">
        <div className="pointer-events-auto flex items-center gap-3 rounded-xl border border-gold/40 bg-black/80 px-4 py-2 backdrop-blur-md">
          <Crown className="h-5 w-5 text-gold-bright" />
          <div>
            <div className="font-serif text-sm font-bold text-gold-bright sm:text-base">
              {ROOM_TITLES[snapshot.player.current_location]}
            </div>
            <div className="text-[11px] text-parchment/70">
              {snapshot.player.display_name} • Room {snapshot.room_code}
              {aiFallbackActive && (
                <span className="ml-2 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                  Local Counsel Mode
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Live Rival Sighting Pill */}
        {activeRival && (
          <div className="pointer-events-auto hidden items-center gap-2 rounded-xl border border-sky-400/35 bg-slate-950/80 px-3.5 py-2 text-xs text-sky-200 backdrop-blur-md md:flex">
            <Footprints className="h-3.5 w-3.5 text-sky-400" />
            <span>
              <strong className="text-sky-100">{activeRival.display_name}</strong> is in{" "}
              <span className="text-sky-300">{ROOM_TITLES[activeRival.location]}</span>
            </span>
          </div>
        )}

        <div className="pointer-events-auto flex items-center gap-2">
          <div
            className={`flex items-center gap-1.5 rounded-xl border px-3 py-2 font-mono text-sm font-bold backdrop-blur-md ${
              remaining < 120
                ? "border-red-400/60 bg-red-950/85 text-red-200"
                : "border-gold/40 bg-black/80 text-gold-bright"
            }`}
          >
            <Clock className="h-4 w-4" />
            {mins}:{secs}
          </div>

          <button
            onClick={() => {
              const next = !muted;
              soundEngine.muted = next;
              setMuted(next);
            }}
            aria-label={muted ? "Unmute sound" : "Mute sound"}
            className="rounded-xl border border-gold/40 bg-black/80 p-2 text-parchment backdrop-blur-md hover:border-gold"
          >
            {muted ? <VolumeX className="h-4 w-4 text-parchment/60" /> : <Volume2 className="h-4 w-4 text-gold" />}
          </button>

          <button
            onClick={() => setShowDossier(true)}
            className="flex items-center gap-1.5 rounded-xl border border-gold/40 bg-black/80 px-3 py-2 text-xs font-semibold text-parchment backdrop-blur-md hover:border-gold"
          >
            <FileText className="h-3.5 w-3.5 text-gold" />
            Dossier
          </button>

          {selectedNpc && !chatOpen && (
            <button
              onClick={() => setChatOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-gold/60 bg-gold/20 px-3 py-2 text-xs font-semibold text-gold-bright backdrop-blur-md"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Chat
            </button>
          )}

          <button
            disabled={concluding}
            onClick={handleConclude}
            className="rounded-xl border border-gold/50 bg-crimson/90 px-3.5 py-2 text-xs font-semibold text-parchment backdrop-blur-md hover:bg-crimson"
          >
            {concluding ? "Summoning..." : "Conclude & Vote"}
          </button>
        </div>
      </header>

      {/* Passing-By / Rival Movement Toast */}
      <AnimatePresence>
        {rivalBanner && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="pointer-events-none fixed left-1/2 top-20 z-30 -translate-x-1/2 rounded-full border border-sky-400/50 bg-slate-950/90 px-4 py-1.5 text-xs font-medium text-sky-200 shadow-lg backdrop-blur-md"
          >
            {rivalBanner}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Slide-Over NPC Dialogue Drawer */}
      <AnimatePresence>
        {chatOpen && selectedNpc && (
          <motion.aside
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 40 }}
            className="royal-panel fixed bottom-4 right-4 top-20 z-30 flex w-[calc(100vw-2rem)] max-w-md flex-col rounded-2xl p-4 backdrop-blur-md"
          >
            <div className="flex items-start justify-between gap-2 border-b border-gold/25 pb-3">
              <div className="flex items-start gap-3">
                <NpcPortrait npcId={selectedNpc.id} size={48} />
                <div>
                  <h3 className="font-serif text-base font-bold text-gold-bright">
                    {selectedNpc.name}
                  </h3>
                  <div className="text-[11px] text-parchment/75">
                    {selectedNpc.title} · {selectedNpc.personality.slice(0, 3).join(", ")}
                  </div>
                  <p className="mt-1 text-[11px] italic leading-snug text-parchment/65">
                    {({
                      aldric: "Values long-term stability, administrative discipline, and practical statecraft.",
                      darius: "Demands martial honour, decisive command, and accountability under pressure.",
                      cassian: "Scrutinises royal finances, trade exposure, and whether promises balance the ledger.",
                      isolde: "Measures diplomatic poise, restraint, and fitness to hold foreign alliances.",
                      seraphina: "Trades in secrets and tests whether you notice misdirection before speaking.",
                      elowen: "Weighs moral integrity, humility, and genuine care for ordinary citizens.",
                    } as Record<string, string>)[selectedNpc.id] || selectedNpc.personality.join(", ")}
                  </p>
                  {(() => {
                    const meta = interviewByNpc[selectedNpc.id];
                    const st = meta?.status || "pre_interview";
                    const label =
                      st === "in_interview"
                        ? "In Audience"
                        : st === "won_over"
                          ? "Pledged Support"
                          : st === "terminated_hostile"
                            ? "Dismissed"
                            : st === "locked_by_rival"
                              ? "Won by Rival"
                              : st === "completed"
                                ? "Audience Concluded"
                                : "Speaking";
                    const badgeCls =
                      st === "in_interview"
                        ? "border-amber-400/60 bg-amber-500/20 text-amber-200"
                        : st === "won_over"
                          ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                          : st === "terminated_hostile" || st === "locked_by_rival"
                            ? "border-red-400/60 bg-red-950/50 text-red-200"
                            : "border-gold/30 bg-black/40 text-parchment/75";
                    return (
                      <span className={`mt-1.5 inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold ${badgeCls}`}>
                        {label}
                      </span>
                    );
                  })()}
                </div>
              </div>
              <button
                onClick={() => setChatOpen(false)}
                className="rounded-lg border border-gold/30 p-1.5 text-parchment/75 hover:border-gold hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="my-3 flex-1 space-y-2.5 overflow-y-auto pr-1">
              {currentChat.length === 0 && (
                <div className="flex h-full items-center justify-center px-4 text-center">
                  <p className="text-xs italic text-parchment/55">
                    Address {selectedNpc.name} to open your audience.
                  </p>
                </div>
              )}
              {currentChat.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === "player" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[85%] rounded-xl px-3.5 py-2 text-xs leading-relaxed sm:text-sm ${
                      m.role === "player"
                        ? "border border-gold/40 bg-gold/20 text-parchment"
                        : m.guardrail_flagged
                          ? "border border-red-400/45 bg-red-950/45 text-red-100"
                          : "border border-parchment/20 bg-black/55 text-parchment/95"
                    }`}
                  >
                    <p>{m.text}</p>
                  </div>
                </div>
              ))}
              <div ref={chatEndRef} />
            </div>

            <form onSubmit={handleSend} className="flex gap-2 border-t border-gold/20 pt-3">
              <input
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder={`Speak to ${selectedNpc.name}...`}
                className="flex-1 rounded-xl border border-gold/35 bg-black/55 px-3.5 py-2 text-sm text-parchment outline-none focus:border-gold"
              />
              <button
                type="submit"
                disabled={!inputText.trim()}
                className="royal-button flex items-center gap-1 rounded-xl px-4 py-2 text-xs"
              >
                <Send className="h-3.5 w-3.5" />
                Send
              </button>
            </form>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Mobile Touch D-Pad */}
      <div className="fixed bottom-4 left-4 z-20 grid grid-cols-3 gap-1 sm:hidden">
        <div />
        <button
          onTouchStart={() => window.dispatchEvent(new CustomEvent("castle-dpad", { detail: { key: "w", pressed: true } }))}
          onTouchEnd={() => window.dispatchEvent(new CustomEvent("castle-dpad", { detail: { key: "w", pressed: false } }))}
          className="rounded-lg border border-gold/40 bg-black/75 p-2.5 text-gold-bright active:bg-gold/30"
          aria-label="Walk Up"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
        <div />
        <button
          onTouchStart={() => window.dispatchEvent(new CustomEvent("castle-dpad", { detail: { key: "a", pressed: true } }))}
          onTouchEnd={() => window.dispatchEvent(new CustomEvent("castle-dpad", { detail: { key: "a", pressed: false } }))}
          className="rounded-lg border border-gold/40 bg-black/75 p-2.5 text-gold-bright active:bg-gold/30"
          aria-label="Walk Left"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <button
          onTouchStart={() => window.dispatchEvent(new CustomEvent("castle-dpad", { detail: { key: "s", pressed: true } }))}
          onTouchEnd={() => window.dispatchEvent(new CustomEvent("castle-dpad", { detail: { key: "s", pressed: false } }))}
          className="rounded-lg border border-gold/40 bg-black/75 p-2.5 text-gold-bright active:bg-gold/30"
          aria-label="Walk Down"
        >
          <ArrowDown className="h-4 w-4" />
        </button>
        <button
          onTouchStart={() => window.dispatchEvent(new CustomEvent("castle-dpad", { detail: { key: "d", pressed: true } }))}
          onTouchEnd={() => window.dispatchEvent(new CustomEvent("castle-dpad", { detail: { key: "d", pressed: false } }))}
          className="rounded-lg border border-gold/40 bg-black/75 p-2.5 text-gold-bright active:bg-gold/30"
          aria-label="Walk Right"
        >
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* Private Candidate Dossier Modal */}
      <AnimatePresence>
        {showDossier && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
            onClick={() => setShowDossier(false)}
          >
            <motion.div
              initial={{ scale: 0.95 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.95 }}
              onClick={(e) => e.stopPropagation()}
              className="royal-panel max-h-[85vh] w-full max-w-3xl overflow-y-auto rounded-2xl p-6"
            >
              <div className="mb-4 flex items-center justify-between border-b border-gold/20 pb-3">
                <h3 className="font-serif text-2xl font-bold text-gold-bright">
                  Your Royal Dossier
                </h3>
                <button
                  onClick={() => setShowDossier(false)}
                  className="rounded-lg border border-gold/30 px-3 py-1 text-xs text-parchment hover:border-gold"
                >
                  Close
                </button>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-gold">
                    5 Legacy Achievements
                  </h4>
                  <div className="space-y-2">
                    {snapshot.player.profile.legacy_cards.map((c) => (
                      <div key={c.id} className="rounded-lg border border-gold/25 bg-black/40 p-3">
                        <div className="font-serif text-sm font-bold text-gold-bright">
                          {c.name}
                        </div>
                        <p className="mt-1 text-xs text-parchment/80">{c.description}</p>
                      </div>
                    ))}
                  </div>
                </div>

                <div>
                  <h4 className="mb-2 text-xs font-bold uppercase tracking-wider text-red-300">
                    3 Historical Scandals
                  </h4>
                  <div className="space-y-2">
                    {snapshot.player.profile.scandal_cards.map((s) => (
                      <div
                        key={s.id}
                        className="rounded-lg border border-red-500/30 bg-red-950/30 p-3"
                      >
                        <div className="font-serif text-sm font-bold text-red-200">{s.name}</div>
                        <p className="mt-1 text-xs text-parchment/80">{s.historical_explanation}</p>
                        <p className="mt-1 text-[11px] text-amber-200/80">
                          Defense angle: {s.defense_angles[0]}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
