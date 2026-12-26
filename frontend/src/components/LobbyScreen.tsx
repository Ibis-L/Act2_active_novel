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
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden px-4 py-6 sm:px-8 sm:py-8 lg:px-14">
      <PixelBackdrop scene="citadel" />

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-between gap-8 lg:flex-row lg:items-end lg:pb-6">
        {/* Left: Cover-Art Title & Heraldic Crest over the Citadel Skyline */}
        <motion.header
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          className="flex flex-col items-center text-center lg:mb-10 lg:max-w-lg lg:items-start lg:text-left"
        >
          <div className="mb-3 flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-sm border-2 border-gold/90 bg-gradient-to-b from-crimson/90 to-black/90 text-gold-bright shadow-[0_0_28px_rgba(212,175,55,0.5)]">
              <Crown className="h-6 w-6" />
            </div>
            <div className="font-serif text-[11px] font-bold uppercase tracking-[0.35em] text-gold-bright drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)]">
              Kingdom of Eldoria
            </div>
          </div>
          <h1 className="bg-gradient-to-b from-[#fff7d6] via-[#f5d77f] to-[#b8862d] bg-clip-text font-serif text-5xl font-extrabold tracking-wider text-transparent drop-shadow-[0_6px_18px_rgba(0,0,0,0.95)] sm:text-6xl">
            THE LAST CROWN
          </h1>
          <p className="mt-3 max-w-md rounded-sm bg-black/35 px-3 py-2 text-base italic leading-relaxed text-parchment/95 backdrop-blur-[1px] sm:text-lg lg:bg-transparent lg:px-0 lg:py-0 lg:drop-shadow-[0_2px_8px_rgba(0,0,0,0.95)]">
            Two rival princes enter the citadel. Six pillars of the court will weigh your legacy,
            honour, and wit in fifteen minutes. One inherits the throne; the other rides into exile.
          </p>
        </motion.header>

        {/* Right: Compact Parchment & Iron Royal Ledger (leaves the Citadel unobstructed!) */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="parchment-scroll relative w-full max-w-md rounded-sm p-5 backdrop-blur-[3px] sm:p-6"
        >
          <div className="pointer-events-none absolute inset-1.5 border border-gold/25" />
          <div className="pointer-events-none absolute left-1 top-1 h-2 w-2 bg-gold/80" />
          <div className="pointer-events-none absolute right-1 top-1 h-2 w-2 bg-gold/80" />
          <div className="pointer-events-none absolute bottom-1 left-1 h-2 w-2 bg-gold/80" />
          <div className="pointer-events-none absolute bottom-1 right-1 h-2 w-2 bg-gold/80" />

          <div className="relative z-10 mb-3.5">
            <label className="mb-1 block font-serif text-[10px] font-bold uppercase tracking-wider text-gold">
              Chronicle Your Royal Name
            </label>
            <input
              type="text"
              maxLength={32}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Prince Damian"
              className="w-full rounded-sm border border-gold/45 bg-black/55 px-3.5 py-2 font-serif text-base text-parchment outline-none transition focus:border-gold-bright"
            />
          </div>

          <div className="relative z-10 mb-4 border-y border-gold/20 py-3">
            <label className="mb-1 flex items-center gap-1.5 font-serif text-[10px] font-bold uppercase tracking-wider text-gold">
              <KeyRound className="h-3.5 w-3.5" />
              Optional: Personal Groq Seal (Dedicated Speed)
            </label>
            <input
              type="password"
              autoComplete="off"
              value={groqKey}
              onChange={(e) => setGroqKey(e.target.value)}
              placeholder="gsk_... (leave blank for host default)"
              className="w-full rounded-sm border border-gold/30 bg-black/50 px-3 py-1.5 font-mono text-xs text-parchment outline-none focus:border-gold"
            />
            <p className="mt-1 text-[11px] italic leading-snug text-parchment/70">
              Encrypted in memory, used solely for your counsel, and purged when the trial ends.
            </p>
          </div>

          <div className="relative z-10 grid gap-2.5 sm:grid-cols-2">
            <button
              disabled={loading || name.trim().length < 2}
              onClick={() => handleCreate(false)}
              className="royal-button flex items-center justify-center gap-2 rounded-sm px-4 py-2.5 font-serif text-xs uppercase tracking-wider"
            >
              <Users className="h-4 w-4" />
              Host 2-Player
            </button>

            <button
              disabled={loading || name.trim().length < 2}
              onClick={() => handleCreate(true)}
              className="flex items-center justify-center gap-2 rounded-sm border-2 border-gold/55 bg-black/45 px-4 py-2.5 font-serif text-xs font-bold uppercase tracking-wider text-gold-bright transition hover:border-gold-bright hover:bg-gold/15 disabled:opacity-45"
            >
              <Swords className="h-4 w-4" />
              Solo vs AI Rival
            </button>
          </div>

          <div className="relative z-10 my-4 flex items-center gap-3 font-serif text-[10px] uppercase tracking-widest text-gold/70">
            <div className="h-px flex-1 bg-gold/25" />
            Or Enter by Royal Seal
            <div className="h-px flex-1 bg-gold/25" />
          </div>

          <form onSubmit={handleJoin} className="relative z-10 flex gap-2.5">
            <input
              type="text"
              maxLength={6}
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              placeholder="6-CHAR SEAL"
              className="flex-1 rounded-sm border border-gold/45 bg-black/55 px-3.5 py-2 font-mono text-sm tracking-widest text-gold-bright uppercase outline-none focus:border-gold-bright"
            />
            <button
              type="submit"
              disabled={loading || roomCode.trim().length !== 6 || name.trim().length < 2}
              className="rounded-sm border-2 border-gold/60 bg-gradient-to-b from-crimson to-[#521016] px-5 py-2 font-serif text-xs font-bold uppercase tracking-wider text-parchment transition hover:brightness-110 disabled:opacity-45"
            >
              Enter Court
            </button>
          </form>

          {error && (
            <p className="relative z-10 mt-3 rounded-sm border border-red-500/40 bg-red-950/65 px-3 py-2 text-xs text-red-200">
              {error}
            </p>
          )}
        </motion.div>
      </div>

      <footer className="relative z-10 mx-auto mt-4 flex flex-wrap items-center justify-center gap-3 rounded-sm bg-black/55 px-4 py-1.5 text-xs italic text-parchment/85 backdrop-blur-[1px]">
        <span className="flex items-center gap-1.5">
          <Shield className="h-3.5 w-3.5 text-gold" /> Royal Decree Enforced
        </span>
        <span>•</span>
        <span>6 Court Voters &amp; Hidden Tie-Break</span>
        <span>•</span>
        <span>15-Minute Succession</span>
      </footer>
    </div>
  );
}
