"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Crown, KeyRound, Shield, Swords, Users } from "lucide-react";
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
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[radial-gradient(ellipse_at_top,_#2b1622_0%,_#120b12_55%,_#09060a_100%)] p-6">
      {/* Torchlight Halos */}
      <div className="pointer-events-none absolute left-10 top-16 h-64 w-64 rounded-full bg-amber-500/10 blur-3xl" />
      <div className="pointer-events-none absolute right-10 top-16 h-64 w-64 rounded-full bg-amber-500/10 blur-3xl" />

      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        className="relative w-full max-w-2xl rounded-2xl border-2 border-gold/45 bg-[linear-gradient(180deg,rgba(32,20,28,0.96),rgba(15,10,16,0.98))] p-8 shadow-[0_24px_80px_rgba(0,0,0,0.85)]"
      >
        {/* Inner Filigree Border */}
        <div className="pointer-events-none absolute inset-2.5 rounded-xl border border-gold/20" />
        <div className="pointer-events-none absolute left-4 top-4 h-2 w-2 rotate-45 bg-gold/60" />
        <div className="pointer-events-none absolute right-4 top-4 h-2 w-2 rotate-45 bg-gold/60" />
        <div className="pointer-events-none absolute bottom-4 left-4 h-2 w-2 rotate-45 bg-gold/60" />
        <div className="pointer-events-none absolute bottom-4 right-4 h-2 w-2 rotate-45 bg-gold/60" />

        <div className="relative z-10 mb-6 flex flex-col items-center border-b border-gold/20 pb-5 text-center">
          <div className="mb-3 flex h-16 w-16 items-center justify-center rounded-full border-2 border-gold/70 bg-gradient-to-b from-crimson/70 to-black/80 text-gold-bright shadow-[0_0_25px_rgba(212,175,55,0.3)]">
            <Crown className="h-8 w-8" />
          </div>
          <div className="text-[10px] font-bold uppercase tracking-[0.3em] text-gold/85">
            Kingdom of Eldoria • Royal Succession
          </div>
          <h1 className="mt-1 font-serif text-4xl font-bold tracking-wide text-gold-bright">
            THE LAST CROWN
          </h1>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-parchment/80">
            Two rival princes enter the palace. Six pillars of the court will weigh your legacy,
            honour, and wit in fifteen minutes. One inherits the throne; the other rides into exile.
          </p>
        </div>

        <div className="relative z-10 mb-4">
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gold">
            Your Royal Name &amp; Title
          </label>
          <input
            type="text"
            maxLength={32}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Prince Damian"
            className="w-full rounded-xl border border-gold/35 bg-[#110b12]/90 px-4 py-2.5 font-serif text-base text-parchment outline-none transition focus:border-gold-bright"
          />
        </div>

        <div className="relative z-10 mb-6 rounded-xl border border-gold/25 bg-[#140d15]/85 p-3.5">
          <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-gold">
            <KeyRound className="h-3.5 w-3.5" />
            Optional: Your Own Groq API Key (Dedicated Speed &amp; Quota)
          </label>
          <input
            type="password"
            autoComplete="off"
            value={groqKey}
            onChange={(e) => setGroqKey(e.target.value)}
            placeholder="gsk_... (leave blank to use host's default key)"
            className="w-full rounded-lg border border-gold/25 bg-black/55 px-3.5 py-2 font-mono text-xs text-parchment outline-none focus:border-gold"
          />
          <p className="mt-1.5 text-[11px] leading-relaxed text-parchment/65">
            Each player may supply their own Groq key so both candidates run independently with no
            shared rate-limit slowdown. Encrypted with Fernet, used <strong>only</strong> for your
            turns, and <strong>automatically deleted</strong> when the match ends.
          </p>
        </div>

        <div className="relative z-10 grid gap-4 sm:grid-cols-2">
          <button
            disabled={loading || name.trim().length < 2}
            onClick={() => handleCreate(false)}
            className="royal-button flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm"
          >
            <Users className="h-4 w-4" />
            Host 2-Player Court
          </button>

          <button
            disabled={loading || name.trim().length < 2}
            onClick={() => handleCreate(true)}
            className="flex items-center justify-center gap-2 rounded-xl border border-gold/45 bg-gradient-to-b from-gold/20 to-gold/5 px-4 py-3 text-sm font-semibold text-gold-bright transition hover:border-gold-bright hover:bg-gold/25 disabled:opacity-45"
          >
            <Swords className="h-4 w-4" />
            Solo Trial vs AI Rival
          </button>
        </div>

        <div className="relative z-10 my-6 flex items-center gap-3 text-xs uppercase tracking-widest text-gold/55">
          <div className="h-px flex-1 bg-gold/25" />
          Or Enter a Rival&apos;s Chamber
          <div className="h-px flex-1 bg-gold/25" />
        </div>

        <form onSubmit={handleJoin} className="relative z-10 flex gap-3">
          <input
            type="text"
            maxLength={6}
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
            placeholder="6-CHAR CODE"
            className="flex-1 rounded-xl border border-gold/35 bg-[#110b12]/90 px-4 py-2.5 font-mono text-sm tracking-widest text-gold-bright uppercase outline-none focus:border-gold-bright"
          />
          <button
            type="submit"
            disabled={loading || roomCode.trim().length !== 6 || name.trim().length < 2}
            className="rounded-xl border border-gold/55 bg-gradient-to-b from-crimson to-[#521016] px-5 py-2.5 text-sm font-semibold text-parchment transition hover:brightness-110 disabled:opacity-45"
          >
            Join Court
          </button>
        </form>

        {error && (
          <p className="relative z-10 mt-4 rounded-lg border border-red-500/40 bg-red-950/50 px-3 py-2 text-xs text-red-200">
            {error}
          </p>
        )}

        <div className="relative z-10 mt-6 flex flex-wrap items-center justify-center gap-4 border-t border-gold/20 pt-4 text-xs text-parchment/60">
          <span className="flex items-center gap-1.5">
            <Shield className="h-3.5 w-3.5 text-gold" /> Server-Authoritative
          </span>
          <span>•</span>
          <span>6 Court Voters + Hidden Tie-Break</span>
          <span>•</span>
          <span>15-Minute Succession Trial</span>
        </div>
      </motion.div>
    </div>
  );
}
