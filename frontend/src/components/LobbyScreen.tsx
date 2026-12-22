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
    <div className="flex min-h-screen flex-col items-center justify-center p-6">
      <motion.div
        initial={{ opacity: 0, y: 18 }}
        animate={{ opacity: 1, y: 0 }}
        className="royal-panel w-full max-w-2xl rounded-2xl p-8"
      >
        <div className="mb-6 flex flex-col items-center text-center">
          <div className="mb-3 flex h-14 w-14 items-center justify-center rounded-full border border-gold/50 bg-gold/10 text-gold-bright">
            <Crown className="h-7 w-7" />
          </div>
          <h1 className="font-serif text-4xl font-bold tracking-wide text-gold-bright">
            THE LAST CROWN
          </h1>
          <p className="mt-2 max-w-lg text-sm text-parchment/75">
            Eldoria&apos;s ageing King has summoned two rival princes. Six pillars of the court
            will judge your legacy, honour, and wit in fifteen minutes. One inherits the throne;
            the other rides into exile.
          </p>
        </div>

        <div className="mb-4">
          <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-gold">
            Your Royal Name
          </label>
          <input
            type="text"
            maxLength={32}
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Prince Damian"
            className="w-full rounded-lg border border-gold/30 bg-black/40 px-4 py-2.5 text-parchment outline-none focus:border-gold"
          />
        </div>

        <div className="mb-6 rounded-xl border border-gold/20 bg-black/30 p-3.5">
          <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-gold">
            <KeyRound className="h-3.5 w-3.5" />
            Optional: Your Groq API Key (Better Speed &amp; Dedicated Quota)
          </label>
          <input
            type="password"
            autoComplete="off"
            value={groqKey}
            onChange={(e) => setGroqKey(e.target.value)}
            placeholder="gsk_... (leave blank to use host's default key)"
            className="w-full rounded-lg border border-gold/25 bg-black/45 px-3.5 py-2 font-mono text-xs text-parchment outline-none focus:border-gold"
          />
          <p className="mt-1.5 text-[11px] leading-relaxed text-parchment/60">
            Providing your own key keeps AI responses fast and avoids shared rate limits. It is
            encrypted in memory, used <strong>only</strong> for your turns, never shared with your
            rival, and <strong>automatically deleted</strong> when the match ends.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <button
            disabled={loading || name.trim().length < 2}
            onClick={() => handleCreate(false)}
            className="royal-button flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm"
          >
            <Users className="h-4 w-4" />
            Host 2-Player Match
          </button>

          <button
            disabled={loading || name.trim().length < 2}
            onClick={() => handleCreate(true)}
            className="flex items-center justify-center gap-2 rounded-xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm font-semibold text-gold-bright transition hover:bg-gold/20 disabled:opacity-45"
          >
            <Swords className="h-4 w-4" />
            Solo vs AI Rival
          </button>
        </div>

        <div className="my-6 flex items-center gap-3 text-xs uppercase tracking-widest text-parchment/40">
          <div className="h-px flex-1 bg-gold/20" />
          Or Join Rival&apos;s Room
          <div className="h-px flex-1 bg-gold/20" />
        </div>

        <form onSubmit={handleJoin} className="flex gap-3">
          <input
            type="text"
            maxLength={6}
            value={roomCode}
            onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
            placeholder="6-CHAR CODE"
            className="flex-1 rounded-lg border border-gold/30 bg-black/40 px-4 py-2.5 font-mono text-sm tracking-widest text-gold-bright uppercase outline-none focus:border-gold"
          />
          <button
            type="submit"
            disabled={loading || roomCode.trim().length !== 6 || name.trim().length < 2}
            className="rounded-lg border border-gold/50 bg-crimson/80 px-5 py-2.5 text-sm font-semibold text-parchment transition hover:bg-crimson disabled:opacity-45"
          >
            Join Court
          </button>
        </form>

        {error && (
          <p className="mt-4 rounded-lg border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs text-red-200">
            {error}
          </p>
        )}

        <div className="mt-6 flex items-center justify-center gap-6 border-t border-gold/15 pt-4 text-xs text-parchment/55">
          <span className="flex items-center gap-1.5">
            <Shield className="h-3.5 w-3.5 text-gold" /> Server-Authoritative
          </span>
          <span>•</span>
          <span>6 Official Voters + Hidden Tie-Break</span>
          <span>•</span>
          <span>15-Minute Session</span>
        </div>
      </motion.div>
    </div>
  );
}
