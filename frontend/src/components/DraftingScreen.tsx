"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Anchor,
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  Coins,
  Compass,
  Crown,
  Flame,
  HeartHandshake,
  Scale,
  Shield,
  ShieldAlert,
  Sparkles,
  Swords,
} from "lucide-react";
import { api } from "@/lib/api";
import MedievalLoader from "@/components/MedievalLoader";
import PixelBackdrop from "@/components/PixelBackdrop";
import { LegacyCard, PlayerSafeSnapshot } from "@/types/game";

interface Props {
  snapshot: PlayerSafeSnapshot;
  token: string;
  onUpdated: (snap: PlayerSafeSnapshot) => void;
}

function CardEmblem({ id }: { id: string }) {
  const cls = "h-9 w-9 drop-shadow-[0_2px_8px_rgba(245,215,127,0.45)]";
  switch (id) {
    case "conqueror":
      return <Swords className={cls} />;
    case "scholar":
      return <BookOpen className={cls} />;
    case "dragon_slayer":
      return <Flame className={cls} />;
    case "diplomat":
      return <HeartHandshake className={cls} />;
    case "peoples_champion":
      return <Shield className={cls} />;
    case "master_strategist":
      return <Compass className={cls} />;
    case "royal_treasurer":
      return <Coins className={cls} />;
    case "architect":
      return <Building2 className={cls} />;
    case "liberator":
      return <Scale className={cls} />;
    case "naval_commander":
      return <Anchor className={cls} />;
    case "kings_confidant":
      return <Crown className={cls} />;
    default:
      return <Award className={cls} />;
  }
}

export default function DraftingScreen({ snapshot, token, onUpdated }: Props) {
  const profile = snapshot.player.profile;
  const [round, setRound] = useState<1 | 2>(profile.draft_round_1_locked ? 2 : 1);
  const [selectedIds, setSelectedIds] = useState<string[]>(
    profile.draft_round_1_locked ? profile.draft_round_1_picks || [] : []
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (profile.draft_round_1_locked) {
      setRound(2);
      const locked = profile.draft_round_1_picks || [];
      setSelectedIds((prev) => {
        const r2Ids = new Set(profile.draft_round_2.map((c) => c.id));
        const keptR2 = prev.filter((id) => r2Ids.has(id));
        return Array.from(new Set([...locked, ...keptR2]));
      });
    }
  }, [profile.draft_round_1_locked, profile.draft_round_1_picks, profile.draft_round_2]);

  const allPresented = [...profile.draft_round_1, ...profile.draft_round_2];
  const selectedCards = allPresented.filter((c) => selectedIds.includes(c.id));
  const avgRisk =
    selectedCards.length > 0
      ? (selectedCards.reduce((acc, c) => acc + c.risk_level, 0) / selectedCards.length).toFixed(1)
      : "0.0";

  const activeRoundCards = round === 1 ? profile.draft_round_1 : profile.draft_round_2;

  const toggleCard = (card: LegacyCard) => {
    if (profile.draft_completed) return;
    if (round === 2 && (profile.draft_round_1_picks || []).includes(card.id)) return;
    setSelectedIds((prev) => {
      if (prev.includes(card.id)) return prev.filter((id) => id !== card.id);
      if (prev.length >= 5) return prev;
      return [...prev, card.id];
    });
  };

  const handleLockRound1 = async () => {
    setLoading(true);
    setError(null);
    try {
      const updated = await api.lockDraftRound1(snapshot.match_id, token, selectedIds);
      onUpdated(updated);
      setRound(2);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to lock Round 1");
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (selectedIds.length !== 5) return;
    setLoading(true);
    setError(null);
    try {
      const updated = await api.submitDraft(snapshot.match_id, token, selectedIds);
      onUpdated(updated);
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Failed to submit draft");
    } finally {
      setLoading(false);
    }
  };

  const renderPlayingCard = (card: LegacyCard, idx: number) => {
    const isSelected = selectedIds.includes(card.id);
    const offsetFromCenter = (2 - idx) * 155;

    const frameTheme =
      card.rarity === "legendary"
        ? {
            border: "border-amber-300/80",
            glow: "from-[#352315] via-[#1d1424] to-[#120c18]",
            ribbon: "bg-gradient-to-r from-amber-600/30 via-amber-400/35 to-amber-600/30 text-amber-200 border-amber-300/60",
            medallion: "border-amber-300/60 bg-amber-500/15 text-amber-200",
          }
        : card.rarity === "rare"
          ? {
              border: "border-sky-300/60",
              glow: "from-[#142238] via-[#171426] to-[#0f0c18]",
              ribbon: "bg-gradient-to-r from-sky-700/30 via-sky-500/30 to-sky-700/30 text-sky-200 border-sky-300/50",
              medallion: "border-sky-300/50 bg-sky-500/15 text-sky-200",
            }
          : {
              border: "border-gold/40",
              glow: "from-[#221b2b] via-[#171320] to-[#0f0c16]",
              ribbon: "bg-white/10 text-parchment/85 border-parchment/30",
              medallion: "border-gold/40 bg-gold/10 text-gold-bright",
            };

    return (
      <motion.div
        key={card.id}
        initial={{
          opacity: 0,
          x: offsetFromCenter,
          y: -175,
          rotateY: 180,
          rotateZ: (idx - 2) * 9,
          scale: 0.42,
        }}
        animate={{
          opacity: 1,
          x: 0,
          y: isSelected ? -10 : 0,
          rotateY: 0,
          rotateZ: 0,
          scale: isSelected ? 1.03 : 1,
        }}
        exit={{ opacity: 0, y: -60, rotateY: -120, scale: 0.55 }}
        transition={{
          delay: idx * 0.14,
          type: "spring",
          stiffness: 160,
          damping: 18,
        }}
        whileHover={{ y: isSelected ? -12 : -7, scale: 1.035 }}
        style={{ transformStyle: "preserve-3d" }}
        className="relative"
      >
        <button
          type="button"
          onClick={() => toggleCard(card)}
          style={{ backfaceVisibility: "hidden" }}
          className={`group relative flex min-h-[250px] w-full flex-col justify-between overflow-hidden rounded-xl border-2 bg-gradient-to-b p-3 text-left transition-shadow ${
            isSelected
              ? "border-gold-bright shadow-[0_0_35px_rgba(245,215,127,0.45)] ring-2 ring-gold/40"
              : `${frameTheme.border} shadow-[0_14px_30px_rgba(0,0,0,0.65)] hover:border-gold-bright/80`
          } ${frameTheme.glow}`}
        >
          {/* Inner Filigree Card Frame */}
          <div className="pointer-events-none absolute inset-2 rounded-xl border border-gold/25" />
          {/* Corner Diamonds */}
          <div className="pointer-events-none absolute left-3 top-3 h-1.5 w-1.5 rotate-45 bg-gold/60" />
          <div className="pointer-events-none absolute right-3 top-3 h-1.5 w-1.5 rotate-45 bg-gold/60" />
          <div className="pointer-events-none absolute bottom-3 left-3 h-1.5 w-1.5 rotate-45 bg-gold/60" />
          <div className="pointer-events-none absolute bottom-3 right-3 h-1.5 w-1.5 rotate-45 bg-gold/60" />

          {/* Wax Seal when Selected */}
          {isSelected && (
            <motion.div
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: 0 }}
              className="absolute right-3 top-3 z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 border-amber-200 bg-crimson text-gold-bright shadow-lg"
            >
              <Crown className="h-4 w-4" />
            </motion.div>
          )}

          {/* Top Rarity Ribbon & Title */}
          <div className="relative z-10 px-1 pt-1 text-center">
            <span
              className={`inline-block rounded-full border px-2.5 py-0.5 text-[9px] font-bold uppercase tracking-[0.2em] ${frameTheme.ribbon}`}
            >
              {card.rarity}
            </span>
            <h4 className="mt-2 font-serif text-base font-bold tracking-wide text-gold-bright group-hover:text-white">
              {card.name}
            </h4>
          </div>

          {/* Central Engraved Artwork Medallion */}
          <div className="relative z-10 my-1.5 flex justify-center">
            <div
              className={`flex h-14 w-14 items-center justify-center rounded-full border-2 shadow-inner ${frameTheme.medallion}`}
            >
              <CardEmblem id={card.id} />
            </div>
          </div>

          {/* Lore & Consequence */}
          <div className="relative z-10 px-1 text-center">
            <p className="text-[11px] leading-relaxed text-parchment/90">{card.description}</p>
            <p className="mt-1.5 line-clamp-2 text-[10px] italic text-parchment/55">
              {card.historical_consequences}
            </p>
          </div>

          {/* Bottom Stat Pips */}
          <div className="relative z-10 mt-3 border-t border-gold/20 px-1 pt-2.5">
            <div className="flex items-center justify-between text-[10px] font-semibold">
              <span className="text-emerald-300">GLORY {card.achievement_value}/10</span>
              <span className="text-amber-300">RISK {card.risk_level}/10</span>
            </div>
            <div className="mt-1.5 truncate text-center text-[9px] uppercase tracking-wider text-parchment/55">
              Favoured by {card.admired_by.map((n) => n.toUpperCase()).join(" • ")}
            </div>
          </div>
        </button>
      </motion.div>
    );
  };

  if (profile.draft_completed) {
    return (
      <div className="flex min-h-screen items-center justify-center p-4 sm:p-8">
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          className="royal-panel w-full max-w-5xl rounded-2xl p-6 sm:p-8"
        >
          <div className="border-b border-gold/20 pb-4">
            <div className="text-xs font-bold uppercase tracking-widest text-gold">
              Royal Chancellery • Dossier Sealed
            </div>
            <h2 className="mt-1 font-serif text-3xl font-bold text-gold-bright">
              Your Legacy &amp; Assigned Scandals
            </h2>
            <p className="mt-1 text-sm text-parchment/75">
              All six court members have reviewed your deeds—and the shadows attached to them.
            </p>
          </div>

          <div className="mt-6 grid gap-6 md:grid-cols-2">
            <div>
              <h3 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-gold">
                <Sparkles className="h-4 w-4" /> Your 5 Legacy Cards
              </h3>
              <div className="space-y-2.5">
                {profile.legacy_cards.map((c, i) => (
                  <motion.div
                    key={c.id}
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.08 }}
                    className="flex items-center gap-3 rounded-xl border border-gold/25 bg-black/40 p-3.5"
                  >
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-gold/40 bg-gold/10 text-gold-bright">
                      <CardEmblem id={c.id} />
                    </div>
                    <div>
                      <div className="font-serif text-sm font-bold text-gold-bright">{c.name}</div>
                      <div className="mt-0.5 text-xs text-parchment/80">{c.description}</div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>

            <div>
              <h3 className="mb-3 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-red-300">
                <ShieldAlert className="h-4 w-4" /> Your 3 Historical Scandals
              </h3>
              <div className="space-y-2.5">
                {profile.scandal_cards.map((s, i) => (
                  <motion.div
                    key={s.id}
                    initial={{ opacity: 0, x: 24, rotateY: 45 }}
                    animate={{ opacity: 1, x: 0, rotateY: 0 }}
                    transition={{ delay: 0.25 + i * 0.16, type: "spring" }}
                    className={`rounded-xl border p-3.5 ${
                      s.is_combination
                        ? "border-red-400/75 bg-gradient-to-br from-red-950/70 to-amber-950/40 shadow-[0_0_24px_rgba(239,68,68,0.25)]"
                        : "border-red-500/35 bg-red-950/30"
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="flex items-center gap-1.5 font-serif text-sm font-bold text-red-200">
                        <AlertTriangle className="h-3.5 w-3.5 text-red-400" />
                        {s.name}
                      </span>
                      <span className="text-[11px] font-semibold text-red-300">
                        {s.is_combination ? "COMBO SCANDAL • " : ""}Severity {s.severity}/10
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-parchment/85">{s.historical_explanation}</p>
                    <p className="mt-1 text-[11px] italic text-parchment/60">
                      Evidence: {s.witnesses_or_evidence}
                    </p>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>

          <div className="mt-6 rounded-xl border border-gold/25 bg-black/45 p-4 text-center text-sm text-parchment/85">
            Waiting for rival candidate{" "}
            <span className="font-semibold text-gold-bright">
              {snapshot.opponent?.display_name || "Prince"}
            </span>{" "}
            to finish drafting...
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-x-hidden p-3 sm:p-4">
      {loading && (
        <MedievalLoader
          title="Sealing Your Royal Dossier"
          subtitle="Weighing your legacy and unearthing past scandals..."
        />
      )}
      <PixelBackdrop scene="war_table" />
      <div className="pointer-events-none fixed inset-0 -z-10 bg-black/45" />
      <div className="royal-panel relative w-full max-w-6xl rounded-sm p-4 shadow-[0_24px_70px_rgba(0,0,0,0.9)] backdrop-blur-md sm:p-5">
        <div className="pointer-events-none absolute inset-2 border border-gold/25" />
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gold/25 pb-4">
          <div>
            <div className="flex items-center gap-2 font-serif text-[11px] font-bold uppercase tracking-widest text-gold">
              <span>Seal {snapshot.room_code}</span>
              <span>•</span>
              <span className="rounded-sm bg-gold/20 px-2 py-0.5 text-gold-bright">
                Deal {round} of 2
              </span>
            </div>
            <h2 className="mt-1 font-serif text-2xl font-bold text-gold-bright sm:text-3xl">
              {round === 1 ? "Round I — Draw Your Early Deeds" : "Round II — Claim Your Defining Triumphs"}
            </h2>
            <p className="mt-1 text-sm italic text-parchment/80">
              {round === 1
                ? "Select cards from Deal I. Once you advance to Deal II, Round I is permanently sealed."
                : "Round I is sealed. Complete your hand of 5 deeds from Deal II."}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="rounded-sm border border-gold/35 bg-black/55 px-3 py-1.5 font-serif text-xs font-bold text-gold-bright">
              {round === 1 ? "Deal I • Active" : "Deal I Locked • Deal II"}
            </div>

            <div className="flex items-center gap-4 rounded-sm border border-gold/35 bg-black/55 px-4 py-2">
            <div>
              <div className="text-[10px] uppercase text-parchment/60">Hand</div>
              <div className="font-mono text-lg font-bold text-gold-bright">
                {selectedIds.length} / 5
              </div>
            </div>
            <div className="h-8 w-px bg-gold/20" />
            <div>
              <div className="flex items-center gap-1 text-[10px] uppercase text-amber-300">
                <Flame className="h-3 w-3" /> Scandal Risk
              </div>
              <div className="font-mono text-lg font-bold text-amber-300">{avgRisk}</div>
            </div>
          </div>
          </div>
        </div>

        {/* 3D Dealt Playing Cards */}
        <div className="mt-4 min-h-[265px]" style={{ perspective: "1400px" }}>
          <AnimatePresence mode="wait">
            <motion.div
              key={round}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
            >
              {activeRoundCards.map((card, idx) => renderPlayingCard(card, idx))}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-sm border border-gold/20 bg-black/45 px-3.5 py-2 text-xs">
          <span className="font-semibold text-gold">Selected Cards:</span>
          {selectedCards.length === 0 ? (
            <span className="italic text-parchment/50">Click cards above to place them in your hand...</span>
          ) : (
            selectedCards.map((c) => (
              <span
                key={c.id}
                className="rounded-full border border-gold/45 bg-gold/15 px-3 py-0.5 text-[11px] font-medium text-gold-bright"
              >
                {c.name}
              </span>
            ))
          )}
        </div>

        {error && (
          <p className="mt-4 rounded-lg border border-red-500/40 bg-red-950/40 px-3 py-2 text-xs text-red-200">
            {error}
          </p>
        )}

        <div className="mt-5 flex items-center justify-end">
          {round === 1 ? (
            <button
              disabled={loading}
              onClick={handleLockRound1}
              className="royal-button flex items-center gap-2 rounded-sm px-6 py-3 font-serif text-sm uppercase tracking-wider"
            >
              Lock Deal I &amp; Proceed to Deal II <ArrowRight className="h-4 w-4" />
            </button>
          ) : (
            <button
              disabled={loading || selectedIds.length !== 5}
              onClick={handleConfirm}
              className="royal-button rounded-xl px-6 py-3 text-sm"
            >
              {loading ? "Sealing Dossier..." : "Seal 5 Legacy Cards & Reveal Scandals"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
