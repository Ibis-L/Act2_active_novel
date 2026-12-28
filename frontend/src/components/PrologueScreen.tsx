"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { AlertTriangle, Crown, Sparkles } from "lucide-react";
import NpcPortrait from "@/components/NpcPortrait";
import MedievalLoader from "@/components/MedievalLoader";
import PixelBackdrop from "@/components/PixelBackdrop";
import { api } from "@/lib/api";
import { soundEngine } from "@/lib/sound";
import { NpcId, PlayerSafeSnapshot } from "@/types/game";

interface Props {
  snapshot: PlayerSafeSnapshot;
  token: string;
  onStarted: (snap: PlayerSafeSnapshot) => void;
}

const COURT_PILLARS: Array<{ id: NpcId; name: string; role: string; room: string }> = [
  { id: "aldric", name: "Lord Aldric", role: "Grand Chancellor", room: "War Council" },
  { id: "darius", name: "Gen. Darius", role: "Lord Commander", room: "War Council" },
  { id: "cassian", name: "Lord Cassian", role: "Royal Treasurer", room: "Royal Archives" },
  { id: "isolde", name: "Lady Isolde", role: "Royal Diplomat", room: "Royal Archives" },
  { id: "seraphina", name: "Lady Seraphina", role: "Royal Spymaster", room: "Royal Gardens" },
  { id: "elowen", name: "Elowen", role: "High Priestess", room: "Royal Gardens" },
];

const DECREE_LINES = [
  "\"One of you will inherit the crown. But blood alone does not make a king.\"",
  "\"Six influential members of my court will decide who is worthy of ruling Eldoria. You have fifteen minutes to convince them.\"",
  "\"Your victories, failures, promises and decisions will follow you into every conversation. The one who wins the court will inherit the kingdom. The other will be exiled.\"",
];

export default function PrologueScreen({ snapshot, token, onStarted }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const profile = snapshot.player.profile;

  const handleBegin = async () => {
    setLoading(true);
    setError(null);
    soundEngine.playRoyalFanfare();
    try {
      const updated = await api.startMatch(snapshot.match_id, token);
      onStarted(updated);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to begin court session");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative mx-auto flex min-h-screen max-w-5xl items-center justify-center p-3 sm:p-5">
      {loading && (
        <MedievalLoader
          title="Opening the Throne Room"
          subtitle="The Six Pillars are taking their places..."
        />
      )}
      <PixelBackdrop scene="throne_hall" />
      <div className="pointer-events-none fixed inset-0 -z-10 bg-black/50" />
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        className="parchment-scroll relative w-full overflow-hidden rounded-sm p-6 shadow-[0_24px_70px_rgba(0,0,0,0.9)] backdrop-blur-md sm:p-8"
      >
        <div className="pointer-events-none absolute inset-2 border border-gold/25" />

        {/* Grand Throne Room Header */}
        <div className="relative z-10 mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-gold/30 pb-4">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-sm border-2 border-gold/75 bg-crimson/70 text-gold-bright shadow-[0_0_20px_rgba(212,175,55,0.25)]">
              <Crown className="h-6 w-6" />
            </div>
            <div>
              <div className="font-serif text-[10px] font-bold uppercase tracking-widest text-gold">
                The King&apos;s Throne Room • Royal Decree
              </div>
              <h1 className="font-serif text-2xl font-bold text-gold-bright sm:text-3xl">
                The Trial of Succession
              </h1>
            </div>
          </div>
          <span className="rounded-sm border border-gold/35 bg-black/45 px-3 py-1.5 font-serif text-xs text-parchment/85">
            Rival Claimant: <strong className="text-gold-bright">{snapshot.opponent?.display_name || "Rival Prince"}</strong>
          </span>
        </div>

        {/* Sequential Staggered King's Decree — Open Parchment Prose */}
        <div className="relative z-10 space-y-3 border-b border-gold/25 pb-5 pl-4 text-base italic leading-relaxed text-parchment sm:text-lg" style={{ borderLeft: "3px solid rgba(212, 175, 55, 0.55)" }}>
          {DECREE_LINES.map((line, i) => (
            <motion.p
              key={i}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.15 + i * 0.45, duration: 0.5 }}
            >
              {line}
            </motion.p>
          ))}
        </div>

        {/* The Six Pillars of the Court */}
        <div className="relative z-10 mt-5 border-b border-gold/25 pb-5">
          <div className="mb-3 font-serif text-xs font-bold uppercase tracking-wider text-gold">
            The Six Official Voters of Eldoria
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {COURT_PILLARS.map((npc, idx) => (
              <motion.div
                key={npc.id}
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: 0.35 + idx * 0.08 }}
                className="flex flex-col items-center rounded-sm border border-gold/25 bg-black/35 p-2.5 text-center"
              >
                <NpcPortrait npcId={npc.id} size={46} />
                <div className="mt-2 font-serif text-xs font-bold text-gold-bright">
                  {npc.name}
                </div>
                <div className="text-[11px] text-parchment/75">{npc.role}</div>
                <div className="mt-1 font-serif text-[9px] uppercase tracking-wider text-gold/85">
                  {npc.room}
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Candidate's Sealed Dossier Summary — Clean Ledger Columns */}
        <div className="relative z-10 mt-5 grid gap-6 md:grid-cols-2">
          <div>
            <h3 className="mb-2 flex items-center gap-1.5 font-serif text-xs font-bold uppercase tracking-wider text-gold">
              <Sparkles className="h-3.5 w-3.5" /> Your Sealed Legacy
            </h3>
            <ul className="space-y-1 text-sm text-parchment/90">
              {profile.legacy_cards.map((c) => (
                <li key={c.id}>✦ {c.name}</li>
              ))}
            </ul>
          </div>

          <div className="md:border-l md:border-gold/20 md:pl-6">
            <h3 className="mb-2 flex items-center gap-1.5 font-serif text-xs font-bold uppercase tracking-wider text-red-300">
              <AlertTriangle className="h-3.5 w-3.5" /> Your Known Scandals
            </h3>
            <ul className="space-y-1.5 text-sm text-red-200/90">
              {profile.scandal_cards.map((s) => (
                <li key={s.id}>
                  ✦ <span className="font-semibold">{s.name}</span>{" "}
                  <span className="text-xs text-red-300/75">(Severity {s.severity}/10)</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        {error && (
          <p className="relative z-10 mt-4 rounded-sm border border-red-500/40 bg-red-950/50 px-3 py-2 text-xs text-red-200">
            {error}
          </p>
        )}

        <div className="relative z-10 mt-6 flex justify-end">
          <button
            disabled={loading}
            onClick={handleBegin}
            className="royal-button rounded-sm px-7 py-3 font-serif text-sm uppercase tracking-wider"
          >
            {loading ? "Opening the Court..." : "Enter the Grand Palace"}
          </button>
        </div>
      </motion.div>
    </div>
  );
}
