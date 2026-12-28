"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Crown, KeyRound, Shield, Swords, Users } from "lucide-react";
import MedievalLoader from "@/components/MedievalLoader";
import PixelBackdrop from "@/components/PixelBackdrop";
import { api, AuthMatchResponse } from "@/lib/api";

interface Props {
  onJoined: (auth: AuthMatchResponse) => void;
}

export default function LobbyScreen({ onJoined }: Props) {
  const [name, setName] = useState("Prince Damian");
  const [roomCode, setRoomCode] = useState("");
  const [groqKey, setGroqKey] = useState("");
  const [showKeyInput, setShowKeyInput] = useState(false);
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
    <div className="relative flex min-h-screen flex-col justify-between overflow-hidden px-4 py-4 sm:px-8 sm:py-6 lg:px-14">
      {loading && (
        <MedievalLoader
          title="Entering the Citadel"
          subtitle="Preparing your sealed dossier and summoning the court..."
        />
      )}
      <PixelBackdrop scene="citadel" />
      {/* Directional contrast scrim so typography is crisp without hiding the Citadel */}
      <div className="pointer-events-none fixed inset-0 -z-10 bg-gradient-to-r from-[#07050c]/85 via-[#07050c]/35 to-[#07050c]/75" />
      <div className="pointer-events-none fixed inset-0 -z-10 bg-gradient-to-t from-[#07050c]/85 via-transparent to-[#07050c]/45" />

      <div className="relative z-10 mx-auto flex w-full max-w-6xl flex-1 flex-col items-center justify-center gap-8 lg:flex-row lg:items-center lg:justify-between">
        {/* Left: High-Contrast Cover-Art Title & Crest */}
        <motion.header
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          className="flex flex-col items-center text-center lg:max-w-lg lg:items-start lg:text-left"
        >
          <div className="mb-3 inline-flex items-center gap-2.5 rounded-sm border border-gold/50 bg-black/75 px-3.5 py-1.5 backdrop-blur-sm">
            <Crown className="h-4 w-4 text-gold-bright" />
            <span className="font-serif text-[11px] font-bold uppercase tracking-[0.28em] text-gold-bright">
              Kingdom of Eldoria • Royal Succession
            </span>
          </div>

          <h1 className="font-serif text-5xl font-extrabold tracking-wider text-[#fde68a] [text-shadow:0_2px_0_#3b2308,0_6px_26px_rgba(0,0,0,0.98)] sm:text-6xl lg:text-[64px] lg:leading-[1.04]">
            THE LAST CROWN
          </h1>

          <div className="my-3 h-0.5 w-28 bg-gradient-to-r from-gold-bright via-gold/60 to-transparent" />

          <p className="max-w-md rounded-sm border-l-2 border-gold/75 bg-black/65 px-4 py-3 text-base italic leading-relaxed text-[#f5ecd8] shadow-lg backdrop-blur-sm sm:text-lg">
            Two rival princes enter the citadel. Six pillars of the court will weigh your legacy,
            honour, and wit in fifteen minutes. One inherits the throne; the other rides into exile.
          </p>
        </motion.header>

        {/* Right: Clean, Balanced Royal Ledger */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1 }}
          className="parchment-scroll relative w-full max-w-md rounded-sm p-6 shadow-[0_24px_70px_rgba(0,0,0,0.9)] backdrop-blur-md sm:p-7"
        >
          <div className="pointer-events-none absolute inset-1.5 border border-gold/25" />
          <div className="pointer-events-none absolute left-1 top-1 h-2 w-2 bg-gold/80" />
          <div className="pointer-events-none absolute right-1 top-1 h-2 w-2 bg-gold/80" />
          <div className="pointer-events-none absolute bottom-1 left-1 h-2 w-2 bg-gold/80" />
          <div className="pointer-events-none absolute bottom-1 right-1 h-2 w-2 bg-gold/80" />

          <div className="relative z-10 mb-4">
            <label className="mb-1.5 block font-serif text-[11px] font-bold uppercase tracking-wider text-gold-bright">
              Chronicle Your Royal Name
            </label>
            <input
              type="text"
              maxLength={32}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Prince Damian"
              className="w-full rounded-sm border border-gold/50 bg-black/65 px-3.5 py-2.5 font-serif text-base text-[#faf3e3] outline-none transition focus:border-gold-bright"
            />
          </div>

          <div className="relative z-10 grid gap-3 sm:grid-cols-2">
            <button
              disabled={loading || name.trim().length < 2}
              onClick={() => handleCreate(false)}
              className="royal-button flex items-center justify-center gap-2 rounded-sm px-4 py-3 font-serif text-xs uppercase tracking-wider"
            >
              <Users className="h-4 w-4" />
              Host 2-Player
            </button>

            <button
              disabled={loading || name.trim().length < 2}
              onClick={() => handleCreate(true)}
              className="flex items-center justify-center gap-2 rounded-sm border-2 border-gold/60 bg-black/55 px-4 py-3 font-serif text-xs font-bold uppercase tracking-wider text-gold-bright transition hover:border-gold-bright hover:bg-gold/15 disabled:opacity-45"
            >
              <Swords className="h-4 w-4" />
              Solo vs AI Rival
            </button>
          </div>

          <div className="relative z-10 my-5 flex items-center gap-3 font-serif text-[10px] font-bold uppercase tracking-widest text-gold/80">
            <div className="h-px flex-1 bg-gold/30" />
            Or Enter by Royal Seal
            <div className="h-px flex-1 bg-gold/30" />
          </div>

          <form onSubmit={handleJoin} className="relative z-10 flex gap-2.5">
            <input
              type="text"
              maxLength={6}
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
              placeholder="6-CHAR SEAL"
              className="flex-1 rounded-sm border border-gold/50 bg-black/65 px-3.5 py-2.5 font-mono text-sm tracking-widest text-gold-bright uppercase outline-none focus:border-gold-bright"
            />
            <button
              type="submit"
              disabled={loading || roomCode.trim().length !== 6 || name.trim().length < 2}
              className="rounded-sm border-2 border-gold/65 bg-gradient-to-b from-crimson to-[#521016] px-5 py-2.5 font-serif text-xs font-bold uppercase tracking-wider text-[#faf3e3] transition hover:brightness-110 disabled:opacity-45"
            >
              Enter Court
            </button>
          </form>

          {/* Clean Collapsible Optional Groq Key */}
          <div className="relative z-10 mt-4 border-t border-gold/20 pt-3">
            <button
              type="button"
              onClick={() => setShowKeyInput((v) => !v)}
              className="flex w-full items-center justify-between font-serif text-[10px] font-bold uppercase tracking-wider text-gold/85 hover:text-gold-bright"
            >
              <span className="flex items-center gap-1.5">
                <KeyRound className="h-3.5 w-3.5" />
                {groqKey.trim() ? "Personal Groq Seal Attached ✓" : "Optional: Use Your Own Groq API Key"}
              </span>
              <span>{showKeyInput ? "Hide" : "Configure"}</span>
            </button>
            {showKeyInput && (
              <div className="mt-2.5 space-y-1.5">
                <input
                  type="password"
                  autoComplete="off"
                  value={groqKey}
                  onChange={(e) => setGroqKey(e.target.value)}
                  placeholder="gsk_... (leave blank for host default)"
                  className="w-full rounded-sm border border-gold/35 bg-black/60 px-3 py-1.5 font-mono text-xs text-parchment outline-none focus:border-gold"
                />
                <p className="text-[11px] italic leading-snug text-parchment/75">
                  Encrypted in memory, used solely for your counsel, and purged when the trial ends.
                </p>
              </div>
            )}
          </div>

          {error && (
            <p className="relative z-10 mt-3 rounded-sm border border-red-500/45 bg-red-950/75 px-3 py-2 text-xs text-red-100">
              {error}
            </p>
          )}
        </motion.div>
      </div>

      <footer className="relative z-10 mx-auto mt-4 flex flex-wrap items-center justify-center gap-3 rounded-sm border border-gold/25 bg-black/70 px-5 py-1.5 text-xs italic text-parchment/90 backdrop-blur-sm">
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
