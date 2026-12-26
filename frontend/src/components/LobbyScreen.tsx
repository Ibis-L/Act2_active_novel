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
    <div className="relative flex min-h-screen flex-col items-center justify-between overflow-hidden px-4 py-6 sm:py-8">
      <PixelBackdrop scene="citadel" />

      {/* Top Heraldic Title Crest floating over the night sky */}
      <motion.header
        initial={{ opacity: 0, y: -14 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative z-10 flex flex-col items-center text-center"
      >
        <div className="mb-2 flex items-center gap-3">
          <div className="h-px w-10 bg-gradient-to-r from-transparent to-gold/80" />
          <div className="flex h-11 w-11 items-center justify-center rounded-sm border-2 border-gold/85 bg-gradient-to-b from-crimson/90 to-black/90 text-gold-bright shadow-[0_0_24px_rgba(212,175,55,0.45)]">
            <Crown className="h-6 w-6" />
          </div>
          <div className="h-px w-10 bg-gradient-to-l from-transparent to-gold/80" />
        </div>
        <div className="font-serif text-[11px] font-bold uppercase tracking-[0.35em] text-gold-bright/90 drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]">
          Kingdom of Eldoria • Royal Succession
        </div>
        <h1 className="mt-1 bg-gradient-to-b from-[#fff5cc] via-[#f5d77f] to-[#b8862d] bg-clip-text font-serif text-4xl font-extrabold tracking-wider text-transparent drop-shadow-[0_4px_12px_rgba(0,0,0,0.95)] sm:text-5xl">
          THE LAST CROWN
        </h1>
        <p className="mt-1.5 max-w-lg text-sm italic text-parchment/90 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] sm:text-base">
          Six pillars of the court will weigh your legacy, honour, and wit in fifteen minutes.
        </p>
      </motion.header>

      {/* Compact Parchment & Iron Crest Ledger */}
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
        className="parchment-scroll relative z-10 my-4 w-full max-w-lg rounded-sm p-5 backdrop-blur-[2px] sm:p-6"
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
            Host 2-Player Trial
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

      <footer className="relative z-10 flex flex-wrap items-center justify-center gap-3 rounded-sm bg-black/50 px-4 py-1.5 text-xs italic text-parchment/80 backdrop-blur-[1px]">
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
