"use client";

import React from "react";
import { motion } from "framer-motion";
import { Crown, Shield, Swords } from "lucide-react";

interface Props {
  title?: string;
  subtitle?: string;
}

export default function MedievalLoader({
  title = "Preparing the Royal Court",
  subtitle = "Summoning the Six Pillars of Eldoria...",
}: Props) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#09060d]/90 backdrop-blur-md">
      <div className="parchment-scroll relative mx-4 flex w-full max-w-md flex-col items-center rounded-sm p-8 text-center shadow-[0_24px_80px_rgba(0,0,0,0.95)]">
        <div className="pointer-events-none absolute inset-2 border border-gold/25" />
        <div className="pointer-events-none absolute left-1 top-1 h-2 w-2 bg-gold/80" />
        <div className="pointer-events-none absolute right-1 top-1 h-2 w-2 bg-gold/80" />
        <div className="pointer-events-none absolute bottom-1 left-1 h-2 w-2 bg-gold/80" />
        <div className="pointer-events-none absolute bottom-1 right-1 h-2 w-2 bg-gold/80" />

        {/* Animated Shield, Crossed Swords & Crown Crest */}
        <div className="relative mb-5 flex h-24 w-24 items-center justify-center">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
            className="absolute inset-0 rounded-full border border-dashed border-gold/45"
          />
          <motion.div
            animate={{ scale: [1, 1.07, 1], opacity: [0.85, 1, 0.85] }}
            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
            className="relative flex h-16 w-16 items-center justify-center rounded-sm border-2 border-gold/80 bg-gradient-to-b from-crimson/80 to-black/90 shadow-[0_0_28px_rgba(212,175,55,0.4)]"
          >
            <Shield className="h-9 w-9 text-gold/30" />
            <Swords className="absolute h-7 w-7 text-gold-bright" />
            <Crown className="absolute -top-3.5 h-5 w-5 text-gold-bright drop-shadow-[0_2px_6px_rgba(0,0,0,0.9)]" />
          </motion.div>
        </div>

        <h3 className="font-serif text-xl font-bold tracking-wide text-gold-bright">{title}</h3>
        <p className="mt-1.5 text-sm italic text-parchment/80">{subtitle}</p>

        {/* Animated Gilt Progress Bar */}
        <div className="mt-5 h-1.5 w-48 overflow-hidden rounded-sm border border-gold/40 bg-black/60">
          <motion.div
            animate={{ x: ["-100%", "100%"] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
            className="h-full w-1/2 bg-gradient-to-r from-transparent via-gold-bright to-transparent"
          />
        </div>
      </div>
    </div>
  );
}
