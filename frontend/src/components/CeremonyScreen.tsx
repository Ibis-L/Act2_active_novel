"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Crown, FastForward, RotateCcw, Shield } from "lucide-react";
import NpcPortrait from "@/components/NpcPortrait";
import PixelBackdrop from "@/components/PixelBackdrop";
import { soundEngine } from "@/lib/sound";
import { PlayerSafeSnapshot } from "@/types/game";

interface Props {
  snapshot: PlayerSafeSnapshot;
  onPlayAgain: () => void;
}

export default function CeremonyScreen({ snapshot, onPlayAgain }: Props) {
  const result = snapshot.voting_result;
  const [stage, setStage] = useState<"gathering" | "voting" | "tiebreak" | "verdict">("gathering");
  const [revealedCount, setRevealedCount] = useState(0);

  useEffect(() => {
    if (!result) return;

    // Stage 1: Gathering in Throne Room -> move to Voting
    if (stage === "gathering") {
      const t = setTimeout(() => {
        setStage("voting");
      }, 2000);
      return () => clearTimeout(t);
    }

    // Stage 2: Reveal each of the 6 NPC votes one by one
    if (stage === "voting") {
      if (revealedCount < result.npc_votes.length) {
        const t = setTimeout(() => {
          soundEngine.playMessageChime();
          setRevealedCount((c) => c + 1);
        }, 1250);
        return () => clearTimeout(t);
      } else {
        const t = setTimeout(() => {
          if (result.rowan_tiebreak_used) {
            soundEngine.playDoorTransition();
            setStage("tiebreak");
          } else {
            soundEngine.playRoyalFanfare();
            setStage("verdict");
          }
        }, 1100);
        return () => clearTimeout(t);
      }
    }

    // Stage 3 (if 3-3): Sir Rowan Tie-Break -> Verdict
    if (stage === "tiebreak") {
      const t = setTimeout(() => {
        soundEngine.playRoyalFanfare();
        setStage("verdict");
      }, 2600);
      return () => clearTimeout(t);
    }
  }, [stage, revealedCount, result]);

  if (!result) return null;

  const isWinner = result.winner_player_id === snapshot.player.player_id;
  const revealedVotes = result.npc_votes.slice(0, revealedCount);

  const shortCandidateName = (fullName: string) => {
    const cleaned = fullName.replace(/^Prince(ss)?\s+/i, "").trim();
    return cleaned ? cleaned.split(" ")[0] : fullName;
  };

  // Live tally from revealed votes so far
  const myRevealedVotes = revealedVotes.filter(
    (v) => v.voted_for_player_id === snapshot.player.player_id
  ).length;
  const rivalRevealedVotes = revealedVotes.length - myRevealedVotes;

  const handleSkip = () => {
    setRevealedCount(result.npc_votes.length);
    setStage("verdict");
    soundEngine.playRoyalFanfare();
  };

  return (
    <div className="relative flex min-h-screen items-center justify-center p-4 sm:p-6">
      <PixelBackdrop scene="throne_hall" />
      <div className="pointer-events-none fixed inset-0 -z-10 bg-black/50" />
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="parchment-scroll relative w-full max-w-5xl rounded-sm p-6 shadow-[0_24px_70px_rgba(0,0,0,0.9)] backdrop-blur-md sm:p-8"
      >
        <div className="pointer-events-none absolute inset-2 border border-gold/25" />

        {/* Header */}
        <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 border-b border-gold/30 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-sm border-2 border-gold/75 bg-crimson/70 text-gold-bright">
              <Crown className="h-6 w-6" />
            </div>
            <div>
              <div className="font-serif text-[10px] font-bold uppercase tracking-widest text-gold">
                The King&apos;s Throne Room • Succession Ceremony
              </div>
              <h2 className="font-serif text-2xl font-bold text-gold-bright">
                {stage === "gathering"
                  ? "The Court Gathers Before the Throne..."
                  : stage === "voting"
                    ? "The Six Pillars Cast Their Votes"
                    : stage === "tiebreak"
                      ? "Deadlock 3–3 — The King Summons Sir Rowan"
                      : isWinner
                        ? "You Inherit The Last Crown"
                        : "You Are Sent Into Exile"}
              </h2>
            </div>
          </div>

          {stage !== "verdict" && (
            <button
              onClick={handleSkip}
              className="flex items-center gap-1.5 rounded-sm border border-gold/40 bg-black/45 px-3 py-1.5 font-serif text-xs text-parchment/85 hover:border-gold hover:text-white"
            >
              <FastForward className="h-3.5 w-3.5 text-gold" />
              Skip to Verdict
            </button>
          )}
        </div>

        {/* Gathering Strip: All 6 Nobles + Sir Rowan */}
        <div className="relative z-10 mt-5 flex flex-wrap items-center justify-center gap-3 border-b border-gold/25 pb-5">
          {result.npc_votes.map((v, idx) => {
            const hasVoted = idx < revealedCount;
            const isActive = stage === "voting" && idx === revealedCount;
            return (
              <motion.div
                key={v.npc_id}
                initial={{ opacity: 0, y: -14 }}
                animate={{
                  opacity: 1,
                  y: 0,
                  scale: isActive ? 1.12 : 1,
                }}
                transition={{ delay: stage === "gathering" ? idx * 0.14 : 0 }}
                className={`flex flex-col items-center rounded-xl border p-2 text-center transition ${
                  isActive
                    ? "border-gold-bright bg-gold/20 shadow-[0_0_20px_rgba(245,215,127,0.35)]"
                    : hasVoted
                      ? "border-gold/45 bg-black/50"
                      : "border-parchment/15 bg-black/30 opacity-65"
                }`}
              >
                <NpcPortrait npcId={v.npc_id} size={42} />
                <div className="mt-1 text-[10px] font-bold text-gold-bright">
                  {v.npc_name.split(" ").slice(-1)[0]}
                </div>
                <div className="text-[9px] font-medium text-parchment/80">
                  {hasVoted ? shortCandidateName(v.voted_for_name) : "..."}
                </div>
              </motion.div>
            );
          })}

          {/* Sir Rowan standing quietly at the side */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{
              opacity: stage === "tiebreak" || result.rowan_tiebreak_used ? 1 : 0.55,
              scale: stage === "tiebreak" ? 1.15 : 1,
            }}
            transition={{ delay: 0.8 }}
            className={`flex flex-col items-center rounded-xl border p-2 text-center ${
              stage === "tiebreak" || result.rowan_tiebreak_used
                ? "border-sky-400 bg-sky-950/50 shadow-[0_0_20px_rgba(56,189,248,0.35)]"
                : "border-parchment/15 bg-black/30"
            }`}
          >
            <NpcPortrait npcId="rowan" size={42} />
            <div className="mt-1 text-[10px] font-bold text-sky-200">Rowan</div>
            <div className="text-[9px] text-sky-300/75">Guard</div>
          </motion.div>
        </div>

        {/* Live Vote Tally Bar */}
        <div className="relative z-10 mt-4 flex items-center justify-between border-b border-gold/25 pb-4">
          <div>
            <div className="font-serif text-[10px] uppercase tracking-wider text-gold">Your Votes</div>
            <div className="font-mono text-2xl font-bold text-gold-bright">{myRevealedVotes}</div>
          </div>
          <div className="text-center">
            <div className="font-serif text-[10px] uppercase tracking-widest text-parchment/70">
              {stage === "verdict" ? `Final Tally (${result.ending_tier})` : "Court Tally"}
            </div>
            <div className="mt-1 flex gap-1.5">
              {Array.from({ length: 6 }).map((_, i) => (
                <span
                  key={i}
                  className={`h-2.5 w-6 rounded-sm transition-colors ${
                    i < myRevealedVotes
                      ? "bg-gold-bright"
                      : i >= 6 - rivalRevealedVotes
                        ? "bg-sky-400"
                        : "bg-white/10"
                  }`}
                />
              ))}
            </div>
          </div>
          <div className="text-right">
            <div className="font-serif text-[10px] uppercase tracking-wider text-sky-300">
              {snapshot.opponent?.display_name || "Rival"}
            </div>
            <div className="font-mono text-2xl font-bold text-sky-300">{rivalRevealedVotes}</div>
          </div>
        </div>

        {/* One-by-One Vote Ledger */}
        {stage !== "gathering" && (
          <div className="relative z-10 mt-5 grid gap-3 sm:grid-cols-2">
            <AnimatePresence>
              {revealedVotes.map((v) => {
                const votedMe = v.voted_for_player_id === snapshot.player.player_id;
                return (
                  <motion.div
                    key={v.npc_id}
                    initial={{ opacity: 0, y: 18, scale: 0.95 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    transition={{ type: "spring", stiffness: 220, damping: 20 }}
                    className={`rounded-sm border p-3.5 ${
                      votedMe
                        ? "border-gold/55 bg-gold/10"
                        : "border-sky-400/35 bg-slate-950/45"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <NpcPortrait npcId={v.npc_id} size={36} />
                        <div>
                          <div className="font-serif text-sm font-bold text-gold-bright">
                            {v.npc_name}
                          </div>
                          <div className="text-[11px] text-parchment/65">{v.npc_title}</div>
                        </div>
                      </div>
                      <span
                        className={`rounded-sm border px-2.5 py-0.5 font-serif text-[11px] font-bold ${
                          votedMe
                            ? "border-gold-bright/70 bg-gold/20 text-gold-bright"
                            : "border-sky-400/50 bg-sky-500/15 text-sky-200"
                        }`}
                      >
                        {v.voted_for_name}
                      </span>
                    </div>
                    <p className="mt-2 text-sm italic leading-snug text-parchment/85">{v.reasoning}</p>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </div>
        )}

        {/* Sir Rowan 3-3 Tie-Break Reveal */}
        <AnimatePresence>
          {(stage === "tiebreak" || (stage === "verdict" && result.rowan_tiebreak_used)) &&
            result.rowan_tiebreak_used && (
              <motion.div
                initial={{ opacity: 0, scale: 0.94 }}
                animate={{ opacity: 1, scale: 1 }}
                className="relative z-10 mt-5 rounded-sm border-2 border-sky-400/70 bg-sky-950/45 p-4 shadow-[0_0_30px_rgba(56,189,248,0.25)]"
              >
                <div className="flex items-center gap-3">
                  <NpcPortrait npcId="rowan" size={44} />
                  <div>
                    <div className="flex items-center gap-1.5 font-serif text-xs font-bold uppercase tracking-wider text-sky-300">
                      <Shield className="h-4 w-4" /> Secret Seventh Voter: Sir Rowan
                    </div>
                    <p className="mt-1 text-sm italic text-sky-100">{result.rowan_reason}</p>
                  </div>
                </div>
              </motion.div>
            )}
        </AnimatePresence>

        {/* Final Verdict Banner (Won or Exiled) */}
        <AnimatePresence>
          {stage === "verdict" && (
            <motion.div
              initial={{ opacity: 0, y: 20, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ type: "spring", stiffness: 180, damping: 20 }}
              className={`relative z-10 mt-6 rounded-sm border-2 p-6 text-center ${
                isWinner
                  ? "border-gold-bright bg-gradient-to-b from-gold/20 to-black/55 shadow-[0_0_40px_rgba(245,215,127,0.3)]"
                  : "border-red-500/60 bg-gradient-to-b from-red-950/50 to-black/65 shadow-[0_0_40px_rgba(239,68,68,0.2)]"
              }`}
            >
              <div className="font-serif text-xs font-bold uppercase tracking-[0.25em] text-gold">
                Royal Decree • {result.ending_tier}
              </div>
              <h1 className="mt-2 font-serif text-3xl font-bold text-gold-bright sm:text-4xl">
                {isWinner ? "Long Live the New Monarch of Eldoria!" : "Exiled Beyond the Silver Gate"}
              </h1>
              <p className="mx-auto mt-3 max-w-2xl text-base italic leading-relaxed text-parchment/90">
                {result.epilogue_narrative}
              </p>

              <div className="mt-6 flex justify-center">
                <button
                  onClick={onPlayAgain}
                  className="royal-button flex items-center gap-2 rounded-sm px-7 py-3 font-serif text-sm uppercase tracking-wider"
                >
                  <RotateCcw className="h-4 w-4" />
                  Return to Royal Lobby
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </div>
  );
}
