"use client";

import React from "react";
import { NpcId } from "@/types/game";

interface Props {
  npcId: NpcId | "prince";
  size?: number;
  className?: string;
}

const PALETTES: Record<
  NpcId | "prince",
  { bg: string; cloak: string; trim: string; skin: string; hair: string; accent: string }
> = {
  aldric: {
    bg: "#1e1a2e",
    cloak: "#3b2d54",
    trim: "#d4af37",
    skin: "#e3c2a3",
    hair: "#b8b8c4",
    accent: "#7e5bef",
  },
  darius: {
    bg: "#261417",
    cloak: "#5c1d24",
    trim: "#9ca3af",
    skin: "#d4a684",
    hair: "#2d2626",
    accent: "#dc2626",
  },
  cassian: {
    bg: "#17211d",
    cloak: "#1f4d3a",
    trim: "#f5d77f",
    skin: "#e8c8ab",
    hair: "#5a3e28",
    accent: "#fbbf24",
  },
  isolde: {
    bg: "#1b1d2e",
    cloak: "#28356b",
    trim: "#e5c158",
    skin: "#f0d3bc",
    hair: "#3b2316",
    accent: "#60a5fa",
  },
  seraphina: {
    bg: "#1c1324",
    cloak: "#2d1638",
    trim: "#c084fc",
    skin: "#ebd0c2",
    hair: "#17111c",
    accent: "#a855f7",
  },
  elowen: {
    bg: "#1f2419",
    cloak: "#e5dec9",
    trim: "#d4af37",
    skin: "#f2d8c2",
    hair: "#d9b978",
    accent: "#86efac",
  },
  rowan: {
    bg: "#1a2026",
    cloak: "#475569",
    trim: "#cbd5e1",
    skin: "#d9b08c",
    hair: "#6b4c35",
    accent: "#38bdf8",
  },
  prince: {
    bg: "#241914",
    cloak: "#7a1c24",
    trim: "#f5d77f",
    skin: "#ecc7a8",
    hair: "#291d16",
    accent: "#fbbf24",
  },
};

export default function NpcPortrait({ npcId, size = 52, className = "" }: Props) {
  const p = PALETTES[npcId] || PALETTES.prince;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      shapeRendering="crispEdges"
      className={`rounded-lg border border-gold/40 ${className}`}
    >
      {/* Background */}
      <rect width="32" height="32" fill={p.bg} />
      {/* Subtle frame corner */}
      <rect x="0" y="0" width="32" height="1" fill={p.trim} opacity="0.4" />
      <rect x="0" y="31" width="32" height="1" fill={p.trim} opacity="0.4" />

      {/* Shoulders & Cloak */}
      <rect x="6" y="22" width="20" height="10" fill={p.cloak} />
      <rect x="8" y="21" width="16" height="2" fill={p.trim} />
      <rect x="14" y="23" width="4" height="9" fill={p.trim} opacity="0.7" />

      {/* Neck */}
      <rect x="13" y="18" width="6" height="4" fill={p.skin} />

      {/* Head */}
      <rect x="10" y="8" width="12" height="11" fill={p.skin} />

      {/* Hair / Hood / Helm */}
      <rect x="9" y="6" width="14" height="4" fill={p.hair} />
      <rect x="9" y="9" width="2" height="6" fill={p.hair} />
      <rect x="21" y="9" width="2" height="6" fill={p.hair} />

      {/* Character-specific headgear */}
      {npcId === "prince" && (
        <>
          <rect x="10" y="5" width="12" height="2" fill="#f5d77f" />
          <rect x="11" y="4" width="2" height="1" fill="#f5d77f" />
          <rect x="15" y="3" width="2" height="2" fill="#f5d77f" />
          <rect x="19" y="4" width="2" height="1" fill="#f5d77f" />
        </>
      )}
      {npcId === "darius" && (
        <rect x="10" y="6" width="12" height="2" fill="#9ca3af" />
      )}
      {npcId === "elowen" && (
        <rect x="11" y="5" width="10" height="2" fill="#e5dec9" />
      )}
      {npcId === "aldric" && (
        <rect x="12" y="5" width="8" height="2" fill="#d4af37" />
      )}
      {npcId === "rowan" && (
        <>
          <rect x="9" y="6" width="14" height="3" fill="#64748b" />
          <rect x="15" y="5" width="2" height="4" fill="#94a3b8" />
        </>
      )}

      {/* Eyes */}
      <rect x="12" y="13" width="2" height="2" fill="#18121e" />
      <rect x="18" y="13" width="2" height="2" fill="#18121e" />

      {/* Accent emblem on chest */}
      <rect x="15" y="25" width="2" height="2" fill={p.accent} />
    </svg>
  );
}
