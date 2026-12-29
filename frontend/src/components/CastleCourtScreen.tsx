"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crown,
  FileText,
  MessageSquare,
  Send,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { api } from "@/lib/api";
import { soundEngine } from "@/lib/sound";
import CastleCanvas, { RivalPresenceState } from "@/components/CastleCanvas";
import MedievalLoader from "@/components/MedievalLoader";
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
  const [historyIdx, setHistoryIdx] = useState<number | null>(null);
  const [speakOpen, setSpeakOpen] = useState(true);
  const [typedWordsCount, setTypedWordsCount] = useState<number>(9999);
  const lastAnimatedMsgIdRef = useRef<string | null>(null);
  const doorSeqRef = useRef(0);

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

  const selectedNpc: NPCPresent | undefined = snapshot.npcs_here.find(
    (n) => n.id === selectedNpcId
  );
  const currentChat = React.useMemo(
    () => (selectedNpcId ? messagesByNpc[selectedNpcId] || [] : []),
    [selectedNpcId, messagesByNpc]
  );

  // Reset history view when switching NPCs
  useEffect(() => {
    setHistoryIdx(null);
    setSpeakOpen(true);
  }, [selectedNpcId]);

  // Natural ~15 words/sec frontend typewriter reveal for newly arrived NPC replies (zero backend latency!)
  const latestMsg = currentChat.length > 0 ? currentChat[currentChat.length - 1] : null;
  const latestMsgId = latestMsg?.role === "npc" ? latestMsg.id : null;
  const latestMsgText = latestMsg?.role === "npc" ? latestMsg.text : "";
  const latestMsgStreaming = Boolean(latestMsg?.streaming);
  const latestMsgTextRef = useRef(latestMsgText);
  latestMsgTextRef.current = latestMsgText;
  const latestMsgStreamingRef = useRef(latestMsgStreaming);
  latestMsgStreamingRef.current = latestMsgStreaming;

  useEffect(() => {
    if (!latestMsgId) {
      setTypedWordsCount(9999);
      return;
    }
    if (lastAnimatedMsgIdRef.current === latestMsgId) {
      return;
    }
    lastAnimatedMsgIdRef.current = latestMsgId;
    setTypedWordsCount(1);
    const start = performance.now();
    const wordsPerMs = 15 / 1000; // ~15 words per second natural speaking pace
    let raf = 0;
    const step = (now: number) => {
      const totalWords = latestMsgTextRef.current.split(" ").length;
      const count = Math.min(totalWords, Math.max(1, Math.floor((now - start) * wordsPerMs) + 1));
      setTypedWordsCount(count);
      if (count < totalWords || latestMsgStreamingRef.current) {
        raf = requestAnimationFrame(step);
      }
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [latestMsgId]);

  const mins = String(Math.floor(remaining / 60)).padStart(2, "0");
  const secs = String(remaining % 60).padStart(2, "0");

  const handleEnterDoor = useCallback(
    async (loc: LocationId) => {
      if (loc === snapshot.player.current_location) return;
      doorSeqRef.current += 1;
      const mySeq = doorSeqRef.current;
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
        if (mySeq === doorSeqRef.current) {
          onUpdated(updated);
        }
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
    setHistoryIdx(null);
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
      {concluding && (
        <MedievalLoader
          title="Summoning the Royal Court"
          subtitle="All Six Pillars are gathering in the Throne Room to cast their votes..."
        />
      )}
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
              {snapshot.player.display_name} • Seal {snapshot.room_code}
              {aiFallbackActive && (
                <span className="ml-2 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
                  Local Counsel Mode
                </span>
              )}
            </div>
          </div>
        </div>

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
            Royal Dossier
          </button>

          {selectedNpc && !chatOpen && (
            <button
              onClick={() => setChatOpen(true)}
              className="flex items-center gap-1.5 rounded-xl border border-gold/60 bg-gold/20 px-3 py-2 text-xs font-semibold text-gold-bright backdrop-blur-md"
            >
              <MessageSquare className="h-3.5 w-3.5" />
              Audience
            </button>
          )}

          <button
            disabled={concluding}
            onClick={handleConclude}
            className="rounded-xl border border-gold/50 bg-crimson/90 px-3.5 py-2 text-xs font-semibold text-parchment backdrop-blur-md hover:bg-crimson"
          >
            {concluding ? "Summoning..." : "Summon the Vote"}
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

      {/* Classic RPG Bottom Dialogue Box */}
      <AnimatePresence>
        {chatOpen && selectedNpc && (() => {
          const activeIndex =
            historyIdx !== null
              ? Math.max(0, Math.min(currentChat.length - 1, historyIdx))
              : currentChat.length - 1;
          const activeMsg = activeIndex >= 0 ? currentChat[activeIndex] : null;
          const isViewingHistory = historyIdx !== null && activeIndex < currentChat.length - 1;
          const waitingOnNpc =
            !isViewingHistory &&
            currentChat.length > 0 &&
            currentChat[currentChat.length - 1].role === "player";

          let displayedText = "";
          if (activeMsg) {
            if (activeMsg.role === "npc" && !isViewingHistory && latestMsg?.id === activeMsg.id) {
              const words = activeMsg.text.split(" ");
              displayedText = words.slice(0, typedWordsCount).join(" ");
            } else {
              displayedText = activeMsg.text;
            }
          }

          const meta = interviewByNpc[selectedNpc.id];
          const st = meta?.status || "pre_interview";
          const statusLabel =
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
                      : "In Counsel";
          const badgeCls =
            st === "in_interview"
              ? "border-amber-400/60 bg-amber-500/20 text-amber-200"
              : st === "won_over"
                ? "border-emerald-400/60 bg-emerald-500/20 text-emerald-200"
                : st === "terminated_hostile" || st === "locked_by_rival"
                  ? "border-red-400/60 bg-red-950/50 text-red-200"
                  : "border-gold/35 bg-black/45 text-parchment/80";

          return (
            <motion.aside
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 28 }}
              className="parchment-scroll fixed inset-x-0 bottom-0 z-30 w-full border-x-0 border-b-0 border-t-2 border-gold/65 px-4 py-3.5 shadow-[0_-18px_60px_rgba(0,0,0,0.95)] backdrop-blur-md sm:py-4"
            >
              <div className="relative z-10 mx-auto flex w-full max-w-[92%] flex-col gap-3 sm:max-w-[80%] sm:flex-row sm:items-start sm:gap-5">
                {/* Left Portrait & Noble Crest */}
                <div className="flex shrink-0 items-center gap-3 sm:w-52 sm:flex-col sm:items-start sm:border-r sm:border-gold/25 sm:pr-3">
                  <div className="flex items-center gap-3">
                    <NpcPortrait npcId={selectedNpc.id} size={62} />
                    <div className="sm:hidden">
                      <h3 className="font-serif text-base font-bold text-gold-bright">
                        {selectedNpc.name}
                      </h3>
                      <div className="text-xs text-parchment/75">{selectedNpc.title}</div>
                    </div>
                  </div>
                  <div className="hidden sm:block">
                    <h3 className="font-serif text-sm font-bold text-gold-bright">
                      {selectedNpc.name}
                    </h3>
                    <div className="text-[11px] text-parchment/75">{selectedNpc.title}</div>
                    <p className="mt-1 text-[11px] italic leading-snug text-parchment/70">
                      {({
                        aldric: "Values stability, discipline, and practical statecraft.",
                        darius: "Demands martial honour and decisive accountability.",
                        cassian: "Scrutinises royal finances and ledger balance.",
                        isolde: "Measures diplomatic poise and foreign alliances.",
                        seraphina: "Trades in secrets and tests for misdirection.",
                        elowen: "Weighs moral integrity and care for citizens.",
                      } as Record<string, string>)[selectedNpc.id] || selectedNpc.personality.join(", ")}
                    </p>
                  </div>
                  <span className={`inline-block rounded-sm border px-2 py-0.5 font-serif text-[10px] font-semibold ${badgeCls}`}>
                    {statusLabel}
                  </span>
                </div>

                {/* Right: Active Speech + History Controls + Speak Bar */}
                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-h-[84px] flex-1 pr-2">
                      {currentChat.length === 0 ? (
                        <p className="text-sm italic text-parchment/65">
                          Address {selectedNpc.name} to open your audience.
                        </p>
                      ) : waitingOnNpc ? (
                        <div className="space-y-1.5">
                          <div className="text-xs font-semibold text-gold/80">
                            You: <span className="font-normal text-parchment/90">&ldquo;{activeMsg?.text}&rdquo;</span>
                          </div>
                          <p className="text-sm italic text-gold-bright/85">
                            {selectedNpc.name} weighs your words...
                          </p>
                        </div>
                      ) : (
                        <div>
                          <div className="mb-1 flex items-center gap-2 font-serif text-[10px] font-bold uppercase tracking-wider text-gold/80">
                            <span>
                              {activeMsg?.role === "player" ? "Your Words" : selectedNpc.name}
                            </span>
                            {isViewingHistory && (
                              <span className="rounded-sm bg-gold/20 px-1.5 py-0.5 text-gold-bright">
                                Chronicle {activeIndex + 1} / {currentChat.length} (Read-Only)
                              </span>
                            )}
                          </div>
                          <p
                            className={`text-sm leading-relaxed sm:text-base ${
                              activeMsg?.guardrail_flagged
                                ? "text-red-200"
                                : activeMsg?.role === "player"
                                  ? "italic text-parchment/90"
                                  : "text-[#faf3e3]"
                            }`}
                          >
                            {displayedText}
                          </p>
                        </div>
                      )}
                    </div>

                    <button
                      onClick={() => setChatOpen(false)}
                      aria-label="Close dialogue"
                      className="rounded-sm border border-gold/35 p-1.5 text-parchment/75 hover:border-gold hover:text-white"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {/* Bottom Bar: < / > Chronicle Navigation + Speak Input */}
                  <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-gold/20 pt-2.5">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={currentChat.length <= 1 || activeIndex <= 0}
                        onClick={() => setHistoryIdx(Math.max(0, activeIndex - 1))}
                        aria-label="Previous speech"
                        className="rounded-sm border border-gold/40 bg-black/55 p-1.5 text-gold-bright hover:border-gold disabled:opacity-35"
                      >
                        <ChevronLeft className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        disabled={currentChat.length <= 1 || activeIndex >= currentChat.length - 1}
                        onClick={() => {
                          const next = activeIndex + 1;
                          setHistoryIdx(next >= currentChat.length - 1 ? null : next);
                        }}
                        aria-label="Next speech"
                        className="rounded-sm border border-gold/40 bg-black/55 p-1.5 text-gold-bright hover:border-gold disabled:opacity-35"
                      >
                        <ChevronRight className="h-4 w-4" />
                      </button>
                      {isViewingHistory && (
                        <button
                          type="button"
                          onClick={() => setHistoryIdx(null)}
                          className="ml-1 rounded-sm border border-gold/45 bg-gold/15 px-2 py-1 font-serif text-[10px] font-bold uppercase text-gold-bright hover:bg-gold/25"
                        >
                          Live
                        </button>
                      )}
                    </div>

                    {!isViewingHistory && (
                      speakOpen ? (
                        <form onSubmit={handleSend} className="flex flex-1 gap-2">
                          <input
                            type="text"
                            value={inputText}
                            onChange={(e) => setInputText(e.target.value)}
                            placeholder={`Speak to ${selectedNpc.name}...`}
                            className="min-w-0 flex-1 rounded-sm border border-gold/40 bg-black/60 px-3 py-1.5 text-sm text-parchment outline-none focus:border-gold-bright"
                          />
                          <button
                            type="submit"
                            disabled={!inputText.trim()}
                            className="royal-button flex items-center gap-1.5 rounded-sm px-3.5 py-1.5 font-serif text-xs uppercase tracking-wider"
                          >
                            <Send className="h-3.5 w-3.5" />
                            Speak
                          </button>
                        </form>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setSpeakOpen(true)}
                          className="royal-button ml-auto flex items-center gap-1.5 rounded-sm px-4 py-1.5 font-serif text-xs uppercase tracking-wider"
                        >
                          <MessageSquare className="h-3.5 w-3.5" />
                          Speak
                        </button>
                      )
                    )}
                  </div>
                </div>
              </div>
            </motion.aside>
          );
        })()}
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
