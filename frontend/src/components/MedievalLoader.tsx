"use client";

import React, { useEffect, useRef } from "react";
import { motion } from "framer-motion";

interface Props {
  title?: string;
  subtitle?: string;
}

export default function MedievalLoader({
  title = "Preparing the Royal Court",
  subtitle = "Summoning the Six Pillars of Eldoria...",
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    let raf = 0;
    let tick = 0;

    const embers = Array.from({ length: 34 }, (_, i) => ({
      x: (i * 43 + 19) % 480,
      y: (i * 29 + 11) % 270,
      vy: 0.25 + (i % 4) * 0.1,
      vx: ((i % 3) - 1) * 0.12,
    }));

    const render = () => {
      tick += 1;
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const W = 480;
      const H = 270;
      ctx.imageSmoothingEnabled = false;

      // Deep chamber stone backdrop
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, "#09060f");
      bg.addColorStop(0.55, "#191024");
      bg.addColorStop(1, "#0d0812");
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Stone masonry wall & arched gothic alcove
      ctx.strokeStyle = "rgba(255,255,255,0.03)";
      for (let y = 0; y < 196; y += 16) {
        for (let x = (y % 32 === 0 ? 0 : 16); x < W; x += 32) {
          ctx.strokeRect(x, y, 32, 16);
        }
      }

      // Central volumetric torchlight halo
      const halo = ctx.createRadialGradient(240, 126, 12, 240, 126, 160);
      halo.addColorStop(0, "rgba(245, 215, 127, 0.26)");
      halo.addColorStop(0.5, "rgba(180, 83, 9, 0.10)");
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, W, H);

      // Twin wall braziers
      for (const bx of [118, 362]) {
        ctx.fillStyle = "#52525b";
        ctx.fillRect(bx - 6, 148, 12, 4);
        ctx.fillRect(bx - 3, 152, 6, 36);
        const flick = Math.sin(tick * 0.22 + bx) * 1.5;
        ctx.fillStyle = "#ea580c";
        ctx.fillRect(bx - 4, 138, 8, 10);
        ctx.fillStyle = "#fde047";
        ctx.fillRect(bx - 2, 135 + Math.round(flick), 4, 8);
      }

      // Crossed Royal Longswords behind the Shield
      ctx.strokeStyle = "#cbd5e1";
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(192, 166);
      ctx.lineTo(288, 70);
      ctx.moveTo(288, 166);
      ctx.lineTo(192, 70);
      ctx.stroke();
      // Gold hilts & pommels
      ctx.strokeStyle = "#d4af37";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(188, 152);
      ctx.lineTo(206, 170);
      ctx.moveTo(292, 152);
      ctx.lineTo(274, 170);
      ctx.stroke();

      // Embossed Heraldic Royal Shield
      ctx.fillStyle = "#7f1d1d";
      ctx.beginPath();
      ctx.moveTo(212, 86);
      ctx.lineTo(268, 86);
      ctx.lineTo(266, 136);
      ctx.lineTo(240, 162);
      ctx.lineTo(214, 136);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#f5d77f";
      ctx.lineWidth = 3;
      ctx.stroke();
      // Gold cross & emblem on shield
      ctx.fillStyle = "#d4af37";
      ctx.fillRect(238, 92, 4, 62);
      ctx.fillRect(218, 114, 44, 4);

      // Stone Pedestal & Crimson Velvet Cushion
      ctx.fillStyle = "#2b2136";
      ctx.fillRect(184, 178, 112, 34);
      ctx.fillStyle = "#d4af37";
      ctx.fillRect(182, 176, 116, 3);
      ctx.fillStyle = "#881337";
      ctx.fillRect(212, 166, 56, 10);

      // Gleaming Golden Crown resting above the crest
      const bob = Math.round(Math.sin(tick * 0.06) * 1.5);
      ctx.fillStyle = "#fde047";
      ctx.beginPath();
      ctx.moveTo(222, 76 + bob);
      ctx.lineTo(218, 56 + bob);
      ctx.lineTo(230, 66 + bob);
      ctx.lineTo(240, 48 + bob);
      ctx.lineTo(250, 66 + bob);
      ctx.lineTo(262, 56 + bob);
      ctx.lineTo(258, 76 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = "#f43f5e";
      ctx.fillRect(238, 66 + bob, 4, 4);

      // Floating embers
      for (const p of embers) {
        p.x = (p.x + p.vx + W) % W;
        p.y = (p.y - p.vy + H) % H;
        ctx.fillStyle = "rgba(253, 224, 71, 0.55)";
        ctx.fillRect(Math.round(p.x), Math.round(p.y), 2, 2);
      }

      raf = requestAnimationFrame(render);
    };

    raf = requestAnimationFrame(render);
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-end bg-[#08050c] pb-12 sm:pb-16">
      <canvas
        ref={canvasRef}
        width={480}
        height={270}
        style={{ imageRendering: "pixelated" }}
        className="pointer-events-none absolute inset-0 h-full w-full object-cover"
      />
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/40" />

      <div className="relative z-10 flex flex-col items-center px-6 text-center">
        <h3 className="font-serif text-2xl font-bold tracking-wider text-gold-bright drop-shadow-[0_4px_12px_rgba(0,0,0,0.95)] sm:text-3xl">
          {title}
        </h3>
        <p className="mt-1.5 text-sm italic text-parchment/90 drop-shadow-[0_2px_6px_rgba(0,0,0,0.95)] sm:text-base">
          {subtitle}
        </p>

        <div className="mt-4 h-2 w-64 overflow-hidden rounded-sm border border-gold/55 bg-black/75 shadow-lg">
          <motion.div
            animate={{ x: ["-100%", "100%"] }}
            transition={{ duration: 1.3, repeat: Infinity, ease: "easeInOut" }}
            className="h-full w-1/2 bg-gradient-to-r from-transparent via-gold-bright to-transparent"
          />
        </div>
      </div>
    </div>
  );
}
