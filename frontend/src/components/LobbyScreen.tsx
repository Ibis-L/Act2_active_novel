"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Crown, KeyRound, Shield, Swords, Users } from "lucide-react";
import PixelBackdrop from "@/components/PixelBackdrop";
import { api, AuthMatchResponse } from "@/lib/api";

interface Props {
  onJoined: (auth: AuthMatchResponse) => void;
}

export default function LobbyScreen({ onJoined }: Props) {
  const [name, setName] = useState("Prince Damian");
  const [roomCode, setRoomCode] = useState("");
  const [groqKey, setGroqKey] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleCreate = async (soloAi: boolean) => {
    if (!name.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.createMatch(name.trim(), soloAi, groqKey.trim() || undefined);
      onJoined(res);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to create match");
    } finally {
      setLoading(false);
    }
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || roomCode.trim().length !== 6) return;
    setLoading(true);
    setError(null);
    try {
      const res = await api.joinMatch(
        roomCode.trim().toUpperCase(),
        name.trim(),
        groqKey.trim() || undefined
      );
      onJoined(res);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to join match");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden p-4 sm:p-6">
      <PixelBackdrop scene="citadel" />

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        className="royal-panel relative w-full max-w-xl rounded-md p-6 backdrop-blur-[2px] sm:p-8"
      >
        {/* Pixel-stepped brass corner studs */}
        <div className="pointer-events-none absolute inset-2 border border-gold/25" />
        <div className="pointer-events-none absolute left-1 top-1 h-2.5 w-2.5 bg-gold/75" />
        <div className="pointer-events-none absolute right-1 top-1 h-2.5 w-2.5 bg-gold/75" />
        <div className="pointer-events-none absolute bottom-1 left-1 h-2.5 w-2.5 bg-gold/75" />
        <div className="pointer-events-none absolute bottom-1 right-1 h-2.5 w-2.5 bg-gold/75" />

        <div className="relative z-10 mb-5 flex flex-col items-center border-b border-gold/25 pb-4 text-center">
          <div className="mb-2.5 flex h-14 w-14 items-center justify-center rounded-sm border-2 border-gold/80 bg-gradient-to-b from-crimson/80 to-black/85 text-gold-bright shadow-[0_0_20px_rgba(212,175,55,0.3)]">
            <Crown className="h-7 w-7" />
          </div>
          <div className="font-serif text-[10px] font-bold uppercase tracking-[0.28em] text-gold/90">
            Kingdom of Eldoria • Royal Succession
          </div>
          <h1 className="mt-1 font-serif text-3xl font-extrabold tracking-wider text-gold-bright sm:text-4xl">
            THE LAST CROWN
          </h1>
          <p className="mt-2 max-w-md text-base italic leading-snug text-parchment/85">
            Two rival princes enter the citadel. Six pillars of the court will weigh your legacy,
            honour, and wit in fifteen minutes. One inherits the throne; the other rides into exile.
          </p>
        </div>

        <div className="relative z-10 mb-4">
          <label className="mb-1 block font-serif text-[11px] font-bold uppercase tracking-wider text-gold">
            Chronicle Your Royal Name
          </label>
          <input
            type="text"
            maxLength={32}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Prince Damian"
            className="w-full rounded-sm border border-gold/40 bg-[#110b12]/90 px-4 py-2 font-serif text-base text-parchment outline-none transition focus:border-gold-bright"
          />
        </div>

        <div className="relative z-10 mb-5 rounded-sm border border-gold/25 bg-[#120b14]/80 p-3">
          <label className="mb-1 flex items-center gap-1.5 font-serif text-[10px] font-bold uppercase tracking-wider text-gold">
            <KeyRound className="h-3.5 w-3.5" />
            Optional: Personal Groq Seal (Dedicated Speed &amp; Quota)
          </label>
          <input
            type="password"
            autoComplete="off"
            value={groqKey}
            onChange={(e) => setGroqKey(e.target.value)}
            placeholder="gsk_... (leave blank to use host's default)"
            className="w-full rounded-sm border border-gold/25 bg-black/55 px-3 py-1.5 font-mono text-xs text-parchment outline-none focus:border-gold"
          />
          <p className="mt-1 text-xs italic leading-snug text-parchment/70">
            Supplying your own Groq key lets both princes converse at full speed without sharing
            rate limits. Encrypted in memory and purged when the trial concludes.
          </p>
        </div>

        <div className="relative z-10 grid gap-3 sm:grid-cols-2">
          <button
            disabled={loading || name.trim().length < 2}
            onClick={() => handleCreate(false)}
            className="royal-button flex items-center justify-center gap-2 rounded-sm px-4 py-2.5 font-serif text-xs uppercase tracking-wider"
          >
            <Users className="h-4 w-4" />
            Host Dual-Prince Trial
          </button>

          <button
            disabled={loading || name.trim().length < 2}
            onClick={() => handleCreate(true)}
            className="flex items-center justify-center gap-2 rounded-sm border-2 border-gold/50 bg-gradient-to-b from-gold/20 to-gold/5 px-4 py-2.5 font-serif text-xs font-bold uppercase tracking-wider text-gold-bright transition hover:border-gold-bright hover:bg-gold/25 disabled:opacity-45"
          >
            <Swords className="h-4 w-4" />
            Solo Trial vs AI Rival
          </button>
        </div>

        <div className="relative z-10 my-5 flex items-center gap-3 font-serif text-[10px] uppercase tracking-widest text-gold/65">
          <div className="h-px flex-1 bg-gold/25" />
          Or Enter by Royal Seal
          <div className="h-px flex-1 bg-gold/25" />
        </div>

        <form onSubmit={handleJoin} className="relative z-10 flex gap-3">
          <input
            type="text"
            maxLength={6}
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
            placeholder="6-CHAR SEAL"
            className="flex-1 rounded-sm border border-gold/40 bg-[#110b12]/90 px-4 py-2 font-mono text-sm tracking-widest text-gold-bright uppercase outline-none focus:border-gold-bright"
          />
          <button
            type="submit"
            disabled={loading || roomCode.trim().length !== 6 || name.trim().length < 2}
            className="rounded-sm border-2 border-gold/55 bg-gradient-to-b from-crimson to-[#521016] px-5 py-2 font-serif text-xs font-bold uppercase tracking-wider text-parchment transition hover:brightness-110 disabled:opacity-45"
          >
            Enter Court
          </button>
        </form>

        {error && (
          <p className="relative z-10 mt-4 rounded-sm border border-red-500/40 bg-red-950/60 px-3 py-2 text-xs text-red-200">
            {error}
          </p>
        )}

        <div className="relative z-10 mt-5 flex flex-wrap items-center justify-center gap-3 border-t border-gold/20 pt-3 text-xs italic text-parchment/70">
          <span className="flex items-center gap-1.5">
            <Shield className="h-3.5 w-3.5 text-gold" /> Royal Decree Enforced
          </span>
          <span>•</span>
          <span>6 Court Voters &amp; Hidden Tie-Break</span>
          <span>•</span>
          <span>15-Minute Succession</span>
        </div>
      </motion.div>
    </div>
  );
}
