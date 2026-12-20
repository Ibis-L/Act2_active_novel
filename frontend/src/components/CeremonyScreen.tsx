"use client";

import React from "react";
import { motion } from "framer-motion";
import { Crown, RotateCcw, Shield } from "lucide-react";
import { PlayerSafeSnapshot } from "@/types/game";

interface Props {
  snapshot: PlayerSafeSnapshot;
  onPlayAgain: () => void;
}

export default function CeremonyScreen({ snapshot, onPlayAgain }: Props) {
  const result = snapshot.voting_result;
  if (!result) return null;

  const isWinner = result.winner_player_id === snapshot.player.player_id;

  return (
    <div className="mx-auto max-w-4xl p-6">
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        className="royal-panel rounded-2xl p-8"
      >
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-16 w-16 items-center justify-center rounded-full border border-gold/50 bg-gold/15 text-gold-bright">
            <Crown className="h-8 w-8" />
          </div>
          <div className="text-xs font-bold uppercase tracking-widest text-gold">
            The King&apos;s Throne Room • Final Succession Verdict ({result.ending_tier})
          </div>
          <h1 className="mt-2 font-serif text-4xl font-bold text-gold-bright">
            {isWinner ? "You Inherit The Last Crown" : "You Are Sent Into Exile"}
          </h1>
          <p className="mx-auto mt-3 max-w-2xl text-sm leading-relaxed text-parchment/85">
            {result.epilogue_narrative}
          </p>
        </div>

        {result.rowan_tiebreak_used && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="mt-6 rounded-xl border border-sky-400/50 bg-sky-950/35 p-4"
          >
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-300">
              <Shield className="h-4 w-4" /> Secret Seventh Voter Summoned: Sir Rowan
            </div>
            <p className="mt-1 text-sm text-sky-100">{result.rowan_reason}</p>
          </motion.div>
        )}

        <div className="mt-6">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-gold">
            Official Court Votes ({result.votes_p1} – {result.votes_p2})
          </h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {result.npc_votes.map((v, idx) => (
              <motion.div
                key={v.npc_id}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: idx * 0.08 }}
                className="rounded-xl border border-gold/25 bg-black/40 p-4"
              >
                <div className="flex items-center justify-between">
                  <div>
                    <div className="font-serif text-sm font-bold text-gold-bright">
                      {v.npc_name}
                    </div>
                    <div className="text-[11px] text-parchment/60">{v.npc_title}</div>
                  </div>
                  <span className="rounded-full border border-gold/40 bg-gold/15 px-2.5 py-0.5 text-xs font-semibold text-gold-bright">
                    Voted: {v.voted_for_name}
                  </span>
                </div>
                <p className="mt-2 text-xs text-parchment/75">{v.reasoning}</p>
              </motion.div>
            ))}
          </div>
        </div>

        <div className="mt-8 flex justify-center">
          <button
            onClick={onPlayAgain}
            className="royal-button flex items-center gap-2 rounded-xl px-6 py-3 text-sm"
          >
            <RotateCcw className="h-4 w-4" />
            Return to Royal Lobby
          </button>
        </div>
      </motion.div>
    </div>
  );
}
